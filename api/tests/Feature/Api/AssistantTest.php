<?php

namespace Tests\Feature\Api;

use App\Models\AssociationUser;
use App\Models\Event;
use App\Services\Assistant\AssistantTools;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class AssistantTest extends TestCase
{
    use RefreshDatabase;

    private const URL = 'https://ai.test/v1/chat/completions';

    protected function setUp(): void
    {
        parent::setUp();

        config(['assistant.base_url' => 'https://ai.test/v1', 'assistant.enabled' => true]);
    }

    private function toolCall(string $name, array $args): array
    {
        return ['choices' => [['message' => [
            'role'       => 'assistant',
            'content'    => '',
            'tool_calls' => [['id' => 'call_1', 'type' => 'function', 'function' => ['name' => $name, 'arguments' => json_encode($args)]]],
        ]]]];
    }

    private function answer(string $text): array
    {
        return ['choices' => [['message' => ['role' => 'assistant', 'content' => $text]]]];
    }

    private function ask(string $slug, string $question)
    {
        return $this->postJson("/api/associations/{$slug}/assistant/chat", [
            'messages' => [['role' => 'user', 'content' => $question]],
        ]);
    }

    /** Contenido JSON del resultado de la primera herramienta que recibió el modelo. */
    private function toolResult(): array
    {
        $request = collect(Http::recorded())->map(fn ($pair) => $pair[0])->last();
        $toolMessage = collect($request['messages'])->firstWhere('role', 'tool');

        return json_decode($toolMessage['content'], true);
    }

    public function test_answers_using_only_events_of_the_users_association(): void
    {
        $association = $this->createAssociation();
        $member = $this->userOf($this->createMember($association));
        $association->events()->create(['nombre' => 'Concierto de Navidad', 'fecha_hora' => now()->addWeek(), 'tipo' => Event::TIPO_CONCIERTO]);
        $this->createAssociation()->events()->create(['nombre' => 'Acto ajeno', 'fecha_hora' => now()->addWeek(), 'tipo' => Event::TIPO_CONCIERTO]);

        Http::fake([self::URL => Http::sequence()
            ->push($this->toolCall('buscar_eventos', []))
            ->push($this->answer('El próximo acto es el Concierto de Navidad.'))]);

        $this->actingAs($member);
        $this->ask($association->slug, '¿Qué actos tenemos?')
            ->assertOk()
            ->assertJsonPath('reply', 'El próximo acto es el Concierto de Navidad.')
            ->assertJsonPath('drafts', []);

        $result = $this->toolResult();
        $this->assertSame(1, $result['total']);
        $this->assertSame('Concierto de Navidad', $result['eventos'][0]['nombre']);
        $this->assertArrayNotHasKey('importe_cobrado', $result['eventos'][0]);
    }

    public function test_regular_member_is_not_offered_management_or_treasury_tools(): void
    {
        $association = $this->createAssociation();
        $member = $this->userOf($this->createMember($association));

        Http::fake([self::URL => Http::sequence()
            ->push($this->toolCall('preparar_evento', ['nombre' => 'X', 'fecha_hora' => '2030-01-01T10:00', 'tipo' => 'ensayo']))
            ->push($this->answer('No puedo.'))]);

        $this->actingAs($member);
        $this->ask($association->slug, 'Crea un ensayo')->assertOk()->assertJsonPath('drafts', []);

        $offered = collect(Http::recorded()[0][0]['tools'])->pluck('function.name');
        $this->assertNotContains('preparar_evento', $offered);
        $this->assertNotContains('resumen_finanzas', $offered);
        $this->assertStringContainsString('no tiene permiso', $this->toolResult()['error']);
    }

    public function test_admin_gets_event_draft_without_saving_it(): void
    {
        $association = $this->createAssociation();
        $admin = $this->userOf($this->createMember($association, AssociationUser::ROLE_ADMIN));

        Http::fake([self::URL => Http::sequence()
            ->push($this->toolCall('preparar_evento', [
                'nombre' => 'Procesión de Semana Santa', 'fecha_hora' => '2030-04-12T18:30', 'tipo' => 'calle',
                'lugar' => 'Elche', 'uniforme' => 'completo', 'tags' => ['sopar'],
            ]))
            ->push($this->answer('He preparado el borrador.'))]);

        $this->actingAs($admin);
        $this->ask($association->slug, 'Crea la procesión del 12 de abril a las 18:30 en Elche')
            ->assertOk()
            ->assertJsonCount(1, 'drafts')
            ->assertJsonPath('drafts.0.nombre', 'Procesión de Semana Santa')
            ->assertJsonPath('drafts.0.fecha_hora', '2030-04-12T18:30:00')
            ->assertJsonPath('drafts.0.tags', ['sopar']);

        $this->assertSame(0, Event::count());
    }

    public function test_guided_question_is_returned_without_another_model_call(): void
    {
        $association = $this->createAssociation();
        $admin = $this->userOf($this->createMember($association, AssociationUser::ROLE_ADMIN));

        Http::fake([self::URL => Http::sequence()
            ->push($this->toolCall('preguntar', [
                'pregunta' => '¿Qué tipo de evento es?', 'tipo' => 'opciones',
                'opciones' => ['Ensayo', 'Concierto', 'Pasacalle / procesión', 'Otro', 'Ensayo'],
            ]))]);

        $this->actingAs($admin);
        $this->ask($association->slug, 'Quiero crear un evento')
            ->assertOk()
            ->assertJsonPath('reply', '¿Qué tipo de evento es?')
            ->assertJsonPath('ask.tipo', 'opciones')
            ->assertJsonPath('ask.opciones', ['Ensayo', 'Concierto', 'Pasacalle / procesión', 'Otro'])
            ->assertJsonPath('ask.multiple', false);

        Http::assertSentCount(1);
    }

    public function test_guided_question_is_not_repeated_after_an_intro(): void
    {
        $association = $this->createAssociation();
        $admin = $this->userOf($this->createMember($association, AssociationUser::ROLE_ADMIN));
        $call = fn (string $intro) => ['choices' => [['message' => [
            'role' => 'assistant', 'content' => $intro,
            'tool_calls' => [['id' => 'c', 'type' => 'function', 'function' => ['name' => 'preguntar', 'arguments' => json_encode(['pregunta' => '¿Dónde será?', 'tipo' => 'texto'])]]],
        ]]]];

        Http::fake([self::URL => Http::sequence()->push($call('¡Perfecto! ¿En qué lugar será?'))->push($call('¡Perfecto!'))]);
        $this->actingAs($admin);

        $this->ask($association->slug, 'Concierto')->assertJsonPath('reply', '¡Perfecto! ¿En qué lugar será?');
        $this->ask($association->slug, 'Concierto')->assertJsonPath('reply', "¡Perfecto!\n\n¿Dónde será?");
    }

    public function test_frequent_places_are_suggested_to_managers(): void
    {
        $association = $this->createAssociation();
        $admin = $this->userOf($this->createMember($association, AssociationUser::ROLE_ADMIN));
        foreach (['Elche', 'Elche', 'Alicante'] as $place) {
            $association->events()->create(['nombre' => 'X', 'fecha_hora' => now(), 'tipo' => Event::TIPO_CALLE, 'lugar' => $place]);
        }

        Http::fake([self::URL => Http::response($this->answer('Hola'))]);

        $this->actingAs($admin);
        $this->ask($association->slug, 'Hola')->assertOk()->assertJsonPath('ask', null);

        $system = Http::recorded()[0][0]['messages'][0]['content'];
        $this->assertStringContainsString('Lugares habituales de la asociación: Elche; Alicante.', $system);
    }

    public function test_invalid_draft_returns_errors_to_the_model(): void
    {
        $association = $this->createAssociation();
        $admin = $this->userOf($this->createMember($association, AssociationUser::ROLE_ADMIN));

        Http::fake([self::URL => Http::sequence()
            ->push($this->toolCall('preparar_evento', ['nombre' => 'Algo', 'fecha_hora' => '2030-04-12T18:30', 'tipo' => 'personalizado']))
            ->push($this->answer('¿Qué tipo de acto es?'))]);

        $this->actingAs($admin);
        $this->ask($association->slug, 'Crea algo')->assertOk()->assertJsonPath('drafts', []);

        $this->assertNotEmpty($this->toolResult()['errores']);
    }

    public function test_model_unavailable_returns_503(): void
    {
        $association = $this->createAssociation();
        $member = $this->userOf($this->createMember($association));

        Http::fake([self::URL => Http::response(['error' => 'model not found'], 404)]);

        $this->actingAs($member);
        $this->ask($association->slug, 'Hola')->assertStatus(503)->assertJsonPath('success', false);
    }

    public function test_invalid_api_key_gives_a_clear_message(): void
    {
        $association = $this->createAssociation();
        $member = $this->userOf($this->createMember($association));

        Http::fake([self::URL => Http::response(['error' => ['message' => 'invalid x-api-key']], 401)]);

        $this->actingAs($member);
        $this->ask($association->slug, 'Hola')->assertStatus(503)
            ->assertJsonPath('message', 'La clave de la API de IA falta o no es válida. Revisa AI_API_KEY en el .env de la raíz.');
    }

    public function test_cannot_use_assistant_of_another_association(): void
    {
        $member = $this->userOf($this->createMember($this->createAssociation()));
        $other = $this->createAssociation();

        Http::fake();

        $this->actingAs($member);
        $this->ask($other->slug, 'Hola')->assertNotFound();
        Http::assertNothingSent();
    }

    public function test_tool_rounds_are_limited(): void
    {
        config(['assistant.max_tool_rounds' => 2]);
        $association = $this->createAssociation();
        $member = $this->userOf($this->createMember($association));

        Http::fake([self::URL => Http::sequence()
            ->push($this->toolCall('buscar_eventos', []))
            ->push($this->toolCall('buscar_eventos', []))
            ->push($this->answer('Fin.'))]);

        $this->actingAs($member);
        $this->ask($association->slug, 'Bucle')->assertOk()->assertJsonPath('reply', 'Fin.');

        Http::assertSentCount(3);
        $this->assertArrayNotHasKey('tools', Http::recorded()[2][0]->data());
    }

    public function test_every_tool_runs_without_errors_for_an_owner(): void
    {
        $association = $this->createAssociation();
        $ownerMember = $this->createMember($association, AssociationUser::ROLE_OWNER);
        $musician = $this->createMember($association, userAttributes: ['first_name' => 'Laura', 'last_name' => 'Pérez']);
        $event = $association->events()->create(['nombre' => 'Ensayo', 'fecha_hora' => now()->addDay(), 'tipo' => Event::TIPO_ENSAYO]);
        $event->members()->attach($musician->id, ['estado' => Event::ESTADO_CONFIRMADO]);

        $tools = new AssistantTools($association, $this->userOf($ownerMember));
        $calls = [
            'buscar_eventos'    => ['desde' => now()->toDateString(), 'tipo' => 'ensayo', 'texto' => 'Ens'],
            'detalle_evento'    => ['id' => $event->id],
            'buscar_miembros'   => ['texto' => 'laura pér', 'estado' => 'active'],
            'buscar_inventario' => ['texto' => 'trompeta'],
            'resumen_finanzas'  => ['anio' => (int) now()->format('Y')],
            'avisos_pendientes' => [],
        ];

        foreach ($calls as $name => $args) {
            $this->assertArrayNotHasKey('error', $tools->run($name, $args), $name);
        }

        $this->assertSame(1, $tools->run('buscar_eventos', [])['eventos'][0]['confirmados']);
        $this->assertSame('Laura Pérez', $tools->run('buscar_miembros', ['texto' => 'laura'])['miembros'][0]['nombre']);
        $this->assertSame('confirmado', $tools->run('detalle_evento', ['id' => $event->id])['musicos'][0]['respuesta']);
    }
}
