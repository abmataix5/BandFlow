<?php

namespace Tests\Feature\Api;

use App\Models\AssociationUser;
use App\Models\Event;
use App\Models\Instrument;
use Illuminate\Foundation\Testing\RefreshDatabase;
use PHPUnit\Framework\Attributes\Group;
use Tests\TestCase;

/**
 * Prueba contra el modelo de IA real (Claude), con datos inventados en
 * SQLite en memoria. No se ejecuta por defecto; para lanzarla:
 *
 *   docker exec -e AI_LIVE_TEST=1 flowband-api php artisan test --group=ai-live
 */
#[Group('ai-live')]
class AssistantLiveTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        if (! getenv('AI_LIVE_TEST')) {
            $this->markTestSkipped('Solo con AI_LIVE_TEST=1 (llama a la API de Claude y consume saldo).');
        }
    }

    public function test_real_model_answers_and_drafts_events(): void
    {
        $association = $this->createAssociation(['name' => 'Banda Unión Musical']);
        $admin = $this->userOf($this->createMember($association, AssociationUser::ROLE_OWNER, ['first_name' => 'Abel', 'last_name' => 'Mataix']));

        $trumpet = Instrument::firstOrCreate(['name' => 'Trompeta'], ['family' => 'viento-metal']);
        foreach ([['Laura', 'Pérez'], ['Joan', 'Ferrer'], ['Marta', 'Soler']] as [$first, $last]) {
            $member = $this->createMember($association, userAttributes: ['first_name' => $first, 'last_name' => $last]);
            $member->instruments()->attach($trumpet->id, ['is_primary' => true]);
        }

        $association->events()->create(['nombre' => 'Concierto de Santa Cecilia', 'fecha_hora' => now()->addDays(10)->setTime(19, 0), 'lugar' => 'Auditorio municipal', 'tipo' => Event::TIPO_CONCIERTO]);
        $association->events()->create(['nombre' => 'Ensayo general', 'fecha_hora' => now()->addDays(3)->setTime(20, 30), 'lugar' => 'Local de la banda', 'tipo' => Event::TIPO_ENSAYO]);

        $this->actingAs($admin);
        $url = "/api/associations/{$association->slug}/assistant/chat";

        $ask = function (string $question) use ($url) {
            $start = microtime(true);
            $response = $this->postJson($url, ['messages' => [['role' => 'user', 'content' => $question]]]);
            fwrite(STDERR, sprintf("\n\n❓ %s\n⏱  %.1f s\n💬 %s\n📝 borradores: %s\n",
                $question, microtime(true) - $start, $response->json('reply') ?? $response->json('message'),
                json_encode($response->json('drafts'), JSON_UNESCAPED_UNICODE)));

            return $response->assertOk();
        };

        $ask('¿Cuál es nuestro próximo acto y dónde es?')->assertJsonPath('drafts', []);
        $ask('¿Cuántos trompetistas tenemos? Dime sus nombres.');
        $ask('Crea un pasacalle para el sábado 13 de marzo de 2027 a las 11:00 en la plaza del Ayuntamiento de Elche, necesitamos 30 músicos y vamos con uniforme completo.')
            ->assertJsonCount(1, 'drafts')
            ->assertJsonPath('drafts.0.tipo', 'calle')
            ->assertJsonPath('drafts.0.fecha_hora', '2027-03-13T11:00:00');

        $this->assertSame(2, Event::count(), 'El asistente no debe guardar eventos por su cuenta.');
    }

    public function test_real_model_guides_event_creation_step_by_step(): void
    {
        $association = $this->createAssociation(['name' => 'Banda Unión Musical']);
        $admin = $this->userOf($this->createMember($association, AssociationUser::ROLE_OWNER, ['first_name' => 'Abel']));
        $association->events()->create(['nombre' => 'Concierto', 'fecha_hora' => now()->subMonth(), 'lugar' => 'Auditorio municipal', 'tipo' => Event::TIPO_CONCIERTO]);

        $this->actingAs($admin);
        $url = "/api/associations/{$association->slug}/assistant/chat";
        $messages = [['role' => 'user', 'content' => 'Quiero crear un evento nuevo']];

        for ($turn = 1; $turn <= 12; $turn++) {
            $start = microtime(true);
            $response = $this->postJson($url, ['messages' => $messages])->assertOk();
            $ask = $response->json('ask');
            fwrite(STDERR, sprintf("\n[%d] %.1fs 💬 %s\n    ask: %s\n", $turn, microtime(true) - $start,
                str_replace("\n", ' ', $response->json('reply')), json_encode($ask, JSON_UNESCAPED_UNICODE)));

            if ($response->json('drafts')) {
                fwrite(STDERR, '📝 '.json_encode($response->json('drafts'), JSON_UNESCAPED_UNICODE)."\n");
                $this->assertSame('concierto', $response->json('drafts.0.tipo'));
                $this->assertSame('2027-03-13T19:00:00', $response->json('drafts.0.fecha_hora'));

                return;
            }

            $this->assertNotNull($ask, 'En el flujo guiado cada paso debe traer una pregunta con opciones o campo.');

            $answer = match ($ask['tipo']) {
                'fecha_hora' => 'sábado, 13 de marzo de 2027, 19:00',
                'fecha'      => 'sábado, 13 de marzo de 2027',
                'hora'       => '19:00',
                'numero'     => '30',
                default      => $ask['multiple'] ? 'Sopar' : (collect($ask['opciones'])->first(fn ($o) => str_contains($o, 'Concierto')) ?? $ask['opciones'][0] ?? 'Auditorio municipal'),
            };
            fwrite(STDERR, "    👆 {$answer}\n");

            $messages[] = ['role' => 'assistant', 'content' => $response->json('reply')];
            $messages[] = ['role' => 'user', 'content' => $answer];
        }

        $this->fail('El flujo guiado no llegó a preparar el borrador.');
    }
}
