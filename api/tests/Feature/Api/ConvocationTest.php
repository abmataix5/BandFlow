<?php

namespace Tests\Feature\Api;

use App\Models\Association;
use App\Models\AssociationUser;
use App\Models\Event;
use App\Models\Instrument;
use App\Models\Member;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ConvocationTest extends TestCase
{
    use RefreshDatabase;

    private Association $association;

    private Event $event;

    protected function setUp(): void
    {
        parent::setUp();

        $this->association = $this->createAssociation();
        $this->event = $this->association->events()->create([
            'nombre' => 'Pasacalle', 'fecha_hora' => now()->addWeek()->setTime(18, 0), 'tipo' => Event::TIPO_CALLE,
        ]);
    }

    private function musician(string $name, string $instrument, ?string $level, string $family = 'viento_metal', array $attrs = []): Member
    {
        $member = $this->createMember($this->association, userAttributes: ['first_name' => $name, 'last_name' => 'X']);
        $member->update(['level' => $level] + $attrs);
        $member->instruments()->attach(Instrument::firstOrCreate(['name' => $instrument], ['family' => $family])->id, ['is_primary' => true]);

        return $member;
    }

    /** Acto de calle pasado al que asistió el músico. */
    private function pastStreetGig(Member $member, bool $attended = true): void
    {
        $this->association->events()->create(['nombre' => 'Antiguo', 'fecha_hora' => now()->subMonths(2), 'tipo' => Event::TIPO_CALLE])
            ->members()->attach($member->id, ['estado' => Event::ESTADO_CONFIRMADO, 'asistio' => $attended]);
    }

    private function propose(array $template, string $criterio = 'equilibrado')
    {
        $admin = $this->userOf($this->createMember($this->association, AssociationUser::ROLE_ADMIN));

        return $this->actingAs($admin)->postJson(
            "/api/associations/{$this->association->slug}/events/{$this->event->id}/proposal",
            ['plantilla' => $template, 'criterio' => $criterio],
        );
    }

    private function names($response, int $slot = 0): array
    {
        return array_column($response->json("propuesta.plazas.{$slot}.seleccionados"), 'nombre');
    }

    public function test_level_criterion_picks_the_best_and_saves_the_template(): void
    {
        $this->musician('Ana', 'Trompeta', 'amateur');
        $this->musician('Bea', 'Trompeta', 'profesional');
        $this->musician('Carla', 'Trompeta', 'amateur_plus');

        $response = $this->propose([['instrumento' => 'trompetas', 'cantidad' => 2]], 'nivel')->assertOk();

        $this->assertSame(['Bea X', 'Carla X'], $this->names($response));
        $response->assertJsonPath('propuesta.pedidos', 2)->assertJsonPath('propuesta.cubiertos', 2);
        $this->assertSame([['instrumento' => 'trompetas', 'cantidad' => 2]], $this->event->fresh()->plantilla);
    }

    public function test_fair_criterion_prefers_who_played_less(): void
    {
        $bea = $this->musician('Bea', 'Trompeta', 'profesional');
        $this->musician('Ana', 'Trompeta', 'amateur');
        $this->pastStreetGig($bea);
        $this->pastStreetGig($bea);

        $response = $this->propose([['instrumento' => 'Trompeta', 'cantidad' => 1]], 'reparto')->assertOk();

        $this->assertSame(['Ana X'], $this->names($response));
        $this->assertSame(2, $this->propose([['instrumento' => 'Trompeta', 'cantidad' => 2]])->json('propuesta.plazas.0.seleccionados.0.actos_calle'));
    }

    public function test_excludes_unavailable_declined_and_busy_members(): void
    {
        $this->musician('Activo', 'Trompeta', 'amateur');
        $this->musician('Baja', 'Trompeta', 'profesional', attrs: ['status' => Member::STATUS_ON_LEAVE, 'leave_until' => now()->addMonth()]);
        $this->musician('Inactivo', 'Trompeta', 'profesional', attrs: ['status' => Member::STATUS_INACTIVE]);
        $declined = $this->musician('NoPuede', 'Trompeta', 'profesional');
        $this->event->members()->attach($declined->id, ['estado' => Event::ESTADO_RECHAZADO]);
        $busy = $this->musician('Ocupado', 'Trompeta', 'profesional');
        $this->association->events()->create(['nombre' => 'Otro', 'fecha_hora' => $this->event->fecha_hora->copy()->setTime(10, 0), 'tipo' => Event::TIPO_CALLE])
            ->members()->attach($busy->id, ['estado' => Event::ESTADO_PENDIENTE]);

        $response = $this->propose([['instrumento' => 'Trompeta', 'cantidad' => 5]])->assertOk();

        $this->assertSame(['Activo X'], $this->names($response));
        $response->assertJsonPath('propuesta.plazas.0.faltan', 4);
    }

    public function test_matches_families_and_plurals_without_repeating_people(): void
    {
        $this->musician('Caja', 'Caja', 'amateur', 'percusion');
        $this->musician('Bombo', 'Bombo', 'amateur', 'percusion');
        $this->musician('Saxo', 'Saxofón alto', 'amateur', 'viento_madera');
        $this->musician('Trombon', 'Trombón tenor', 'amateur');

        $response = $this->propose([
            ['instrumento' => 'Percusión', 'cantidad' => 3],
            ['instrumento' => 'saxos altos', 'cantidad' => 1],
            ['instrumento' => 'trombones', 'cantidad' => 1],
        ])->assertOk();

        $this->assertEqualsCanonicalizing(['Caja X', 'Bombo X'], $this->names($response, 0));
        $this->assertSame(['Saxo X'], $this->names($response, 1));
        $this->assertSame(['Trombon X'], $this->names($response, 2));
        $response->assertJsonPath('propuesta.cubiertos', 4);
    }

    public function test_already_convened_members_keep_their_place(): void
    {
        $ana = $this->musician('Ana', 'Trompeta', 'amateur');
        $this->musician('Bea', 'Trompeta', 'profesional');
        $this->event->members()->attach($ana->id, ['estado' => Event::ESTADO_PENDIENTE]);

        $response = $this->propose([['instrumento' => 'Trompeta', 'cantidad' => 1]], 'nivel')->assertOk();

        $this->assertSame(['Ana X'], $this->names($response));
        $response->assertJsonPath('propuesta.plazas.0.seleccionados.0.ya_convocado', true);
    }

    public function test_only_managers_can_ask_for_a_proposal(): void
    {
        $member = $this->userOf($this->createMember($this->association));

        $this->actingAs($member)->postJson(
            "/api/associations/{$this->association->slug}/events/{$this->event->id}/proposal",
            ['plantilla' => [['instrumento' => 'Trompeta', 'cantidad' => 1]]],
        )->assertForbidden();
    }
}
