<?php

namespace Tests\Feature\Api;

use App\Models\AssociationUser;
use App\Models\Event;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AttendanceTest extends TestCase
{
    use RefreshDatabase;

    public function test_manager_gets_a_stable_code_and_can_regenerate_it(): void
    {
        $association = $this->createAssociation();
        $admin = $this->userOf($this->createMember($association, AssociationUser::ROLE_ADMIN));
        $event = $association->events()->create(['nombre' => 'Ensayo', 'fecha_hora' => now(), 'tipo' => Event::TIPO_ENSAYO]);
        $url = "/api/associations/{$association->slug}/events/{$event->id}/checkin-code";

        $first = $this->actingAs($admin)->getJson($url)->assertOk()->json('checkin.token');
        $this->assertSame($first, $this->getJson($url)->json('checkin.token'));
        $this->assertNotSame($first, $this->postJson($url)->json('checkin.token'));

        $this->actingAs($this->userOf($this->createMember($association)))->getJson($url)->assertForbidden();
    }

    public function test_convened_member_checks_in_and_non_convened_is_added(): void
    {
        $association = $this->createAssociation();
        $convened = $this->createMember($association);
        $walkIn = $this->createMember($association);
        $event = $association->events()->create(['nombre' => 'Ensayo general', 'fecha_hora' => now()->addHour(), 'tipo' => Event::TIPO_ENSAYO, 'checkin_token' => 'tok']);
        $event->members()->attach($convened->id, ['estado' => Event::ESTADO_PENDIENTE]);

        $this->actingAs($this->userOf($convened))->postJson('/api/checkin/tok')
            ->assertOk()->assertJsonPath('evento.nombre', 'Ensayo general')
            ->assertJsonPath('convocado', true)->assertJsonPath('ya_fichado', false);
        $this->postJson('/api/checkin/tok')->assertJsonPath('ya_fichado', true);

        $this->actingAs($this->userOf($walkIn))->postJson('/api/checkin/tok')->assertOk()->assertJsonPath('convocado', false);

        $members = $event->members()->get()->keyBy('id');
        $this->assertTrue((bool) $members[$convened->id]->pivot->asistio);
        $this->assertTrue((bool) $members[$walkIn->id]->pivot->asistio);
        $this->assertSame(Event::ESTADO_CONFIRMADO, $members[$walkIn->id]->pivot->estado);
    }

    public function test_check_in_rejects_outsiders_bad_codes_and_wrong_times(): void
    {
        $association = $this->createAssociation();
        $member = $this->userOf($this->createMember($association));
        $association->events()->create(['nombre' => 'Lejano', 'fecha_hora' => now()->addDay(), 'tipo' => Event::TIPO_ENSAYO, 'checkin_token' => 'future']);
        $association->events()->create(['nombre' => 'Hoy', 'fecha_hora' => now(), 'tipo' => Event::TIPO_ENSAYO, 'checkin_token' => 'today']);

        $this->actingAs($member)->postJson('/api/checkin/future')->assertUnprocessable();
        $this->postJson('/api/checkin/nope')->assertUnprocessable();

        $outsider = $this->userOf($this->createMember($this->createAssociation()));
        $this->actingAs($outsider)->postJson('/api/checkin/today')->assertUnprocessable();
    }

    public function test_stats_by_member_and_section(): void
    {
        $association = $this->createAssociation();
        $admin = $this->userOf($this->createMember($association, AssociationUser::ROLE_ADMIN));
        $ana = $this->createMember($association, userAttributes: ['first_name' => 'Ana', 'last_name' => 'X']);
        $bea = $this->createMember($association, userAttributes: ['first_name' => 'Bea', 'last_name' => 'X']);

        foreach ([[true, true], [true, false], [false, true], [true, null]] as $i => [$anaAttended, $beaAttended]) {
            $event = $association->events()->create(['nombre' => "Ensayo {$i}", 'fecha_hora' => now()->subWeeks($i + 1), 'tipo' => Event::TIPO_ENSAYO]);
            $event->members()->attach($ana->id, ['estado' => 'confirmado', 'asistio' => $anaAttended]);
            $event->members()->attach($bea->id, ['estado' => 'confirmado', 'asistio' => $beaAttended]);
        }

        $stats = $this->actingAs($admin)->getJson("/api/associations/{$association->slug}/attendance/stats?tipo=ensayo")
            ->assertOk()->json('stats');

        $byName = collect($stats['musicos'])->keyBy('nombre');
        $this->assertSame(75, $byName['Ana X']['porcentaje']);
        $this->assertSame(['controlados' => 3, 'asistidos' => 2], ['controlados' => $byName['Bea X']['controlados'], 'asistidos' => $byName['Bea X']['asistidos']]);
        $this->assertSame(4, $stats['actos']);
        $this->assertSame(71, $stats['media']); // 5 de 7
        $this->assertSame('Bea X', $stats['musicos'][0]['nombre'], 'Los de menos asistencia primero.');

        $this->getJson("/api/associations/{$association->slug}/attendance/stats?tipo=calle")->assertJsonPath('stats.actos', 0);
    }
}
