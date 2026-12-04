<?php

namespace Tests\Feature\Api;

use App\Models\Association;
use App\Models\AssociationUser;
use App\Models\Event;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class EventTest extends TestCase
{
    use RefreshDatabase;

    private function createEvent(Association $association, array $attributes = []): Event
    {
        return $association->events()->create($attributes + [
            'nombre'     => 'Concierto',
            'fecha_hora' => now()->addWeek(),
            'tipo'       => Event::TIPO_CONCIERTO,
        ]);
    }

    public function test_admin_creates_event_with_convened_members(): void
    {
        $association = $this->createAssociation();
        $admin = $this->createMember($association, AssociationUser::ROLE_ADMIN);
        $member = $this->createMember($association);
        $foreign = $this->createMember($this->createAssociation());

        $this->actingAs($this->userOf($admin))->postJson("/api/associations/{$association->slug}/events", [
            'nombre'     => 'Pasacalle de fiestas',
            'fecha_hora' => now()->addDays(3)->toIso8601String(),
            'tipo'       => 'calle',
            'tags'       => ['entrada'],
            'members'    => [
                ['id' => $member->id, 'estado' => 'confirmado'],
                ['id' => $foreign->id], // de otra asociación: se descarta
            ],
        ])->assertCreated()
            ->assertJsonPath('event.nombre', 'Pasacalle de fiestas')
            ->assertJsonPath('event.tags', ['entrada'])
            ->assertJsonCount(1, 'event.members')
            ->assertJsonPath('event.members.0.estado', 'confirmado');
    }

    public function test_validation_requires_custom_type_text(): void
    {
        $association = $this->createAssociation();
        $admin = $this->userOf($this->createMember($association, AssociationUser::ROLE_ADMIN));

        $this->actingAs($admin)->postJson("/api/associations/{$association->slug}/events", [
            'nombre' => 'X', 'fecha_hora' => now()->toIso8601String(), 'tipo' => 'personalizado',
        ])->assertUnprocessable()->assertJsonValidationErrors('tipo_personalizado');
    }

    public function test_list_filters_by_period_and_type(): void
    {
        $association = $this->createAssociation();
        $member = $this->userOf($this->createMember($association));

        $this->createEvent($association, ['nombre' => 'Futuro', 'tipo' => 'concierto']);
        $this->createEvent($association, ['nombre' => 'Pasado', 'tipo' => 'ensayo', 'fecha_hora' => now()->subWeek()]);
        $this->createEvent($association, ['nombre' => 'Calle', 'tipo' => 'calle']);
        $this->createEvent($this->createAssociation(), ['nombre' => 'Ajeno']);

        $url = "/api/associations/{$association->slug}/events";

        $this->actingAs($member)->getJson($url)->assertOk()->assertJsonPath('pagination.total', 3);

        $this->actingAs($member)->getJson("$url?filter=activos&tipos=concierto,ensayo")
            ->assertJsonCount(1, 'events')->assertJsonPath('events.0.nombre', 'Futuro');

        $this->actingAs($member)->getJson("$url?filter=pasados&sort=desc")
            ->assertJsonCount(1, 'events')->assertJsonPath('events.0.nombre', 'Pasado');

        $this->actingAs($member)->getJson("$url?tipo=calle")
            ->assertJsonCount(1, 'events')->assertJsonPath('events.0.nombre', 'Calle');

        $this->actingAs($member)->getJson("$url?from=no-es-fecha")->assertUnprocessable();
    }

    public function test_payment_update_validates_collector_and_transport_cost(): void
    {
        $association = $this->createAssociation();
        $admin = $this->createMember($association, AssociationUser::ROLE_ADMIN);
        $foreign = $this->createMember($this->createAssociation());
        $event = $this->createEvent($association, ['tipo' => 'calle']);
        $url = "/api/associations/{$association->slug}/events/{$event->id}";

        $this->actingAs($this->userOf($admin))->patchJson($url, ['cobrado_por_id' => $foreign->id])
            ->assertUnprocessable()->assertJsonValidationErrors('cobrado_por_id');

        $this->actingAs($this->userOf($admin))->patchJson($url, ['importe_cobrado' => 100, 'coste_transporte' => 150])
            ->assertUnprocessable()->assertJsonValidationErrors('coste_transporte');

        $this->actingAs($this->userOf($admin))->patchJson($url, [
            'importe_cobrado' => 1200.5,
            'coste_transporte' => 200,
            'porcentaje_banda' => 20,
            'forma_pago' => 'efectivo',
            'pagado' => true,
            'cobrado_por_id' => $admin->id,
        ])->assertOk()
            ->assertJsonPath('event.importe_cobrado', 1200.5)
            ->assertJsonPath('event.pagado', true)
            ->assertJsonPath('event.cobrado_por.id', $admin->id);
    }

    public function test_resyncing_members_keeps_recorded_attendance(): void
    {
        $association = $this->createAssociation();
        $admin = $this->userOf($this->createMember($association, AssociationUser::ROLE_ADMIN));
        $first = $this->createMember($association);
        $second = $this->createMember($association);
        $event = $this->createEvent($association);
        $event->members()->attach([$first->id => ['estado' => 'confirmado']]);
        $url = "/api/associations/{$association->slug}/events/{$event->id}";

        $this->actingAs($admin)->patchJson("$url/attendance", [
            'members' => [
                ['id' => $first->id, 'asistio' => true, 'notas' => '  llegó tarde  '],
                ['id' => $second->id, 'asistio' => true], // no convocado: se ignora
            ],
        ])->assertOk()
            ->assertJsonCount(1, 'event.members')
            ->assertJsonPath('event.members.0.asistio', true)
            ->assertJsonPath('event.members.0.notas', 'llegó tarde');

        $this->actingAs($admin)->patchJson($url, [
            'members' => [['id' => $first->id, 'estado' => 'confirmado'], ['id' => $second->id]],
        ])->assertOk()->assertJsonCount(2, 'event.members');

        $this->assertDatabaseHas('event_member', ['member_id' => $first->id, 'asistio' => true]);
        $this->assertDatabaseHas('event_member', ['member_id' => $second->id, 'estado' => 'pendiente', 'asistio' => null]);
    }

    public function test_roll_call_can_be_undone_and_keeps_convocation_notes(): void
    {
        $association = $this->createAssociation();
        $admin = $this->userOf($this->createMember($association, AssociationUser::ROLE_ADMIN));
        $drummer = $this->createMember($association, userAttributes: ['first_name' => 'Toni', 'last_name' => 'Puerto']);
        $bombo = \App\Models\Instrument::create(['name' => 'Percusión', 'family' => 'percusion']);
        $drummer->instruments()->attach($bombo, ['is_primary' => true]);
        $event = $this->createEvent($association);
        $event->members()->attach([$drummer->id => ['estado' => 'confirmado', 'notas' => 'BOMBO']]);
        $url = "/api/associations/{$association->slug}/events/{$event->id}/attendance";

        // Marcar sin enviar notas no borra la nota de la convocatoria.
        $this->actingAs($admin)->patchJson($url, ['members' => [['id' => $drummer->id, 'asistio' => true]]])
            ->assertOk()
            ->assertJsonPath('event.members.0.asistio', true)
            ->assertJsonPath('event.members.0.notas', 'BOMBO')
            ->assertJsonPath('event.members.0.last_name', 'Puerto')
            ->assertJsonPath('event.members.0.instrument.name', 'Percusión');

        // null deja al músico otra vez sin marcar.
        $this->actingAs($admin)->patchJson($url, ['members' => [['id' => $drummer->id, 'asistio' => null]]])
            ->assertOk()->assertJsonPath('event.members.0.asistio', null);

        $this->actingAs($admin)->patchJson($url, ['members' => [['id' => $drummer->id]]])->assertUnprocessable();
    }

    public function test_reassigning_musicians_keeps_their_answers_and_notes(): void
    {
        $association = $this->createAssociation();
        $admin = $this->userOf($this->createMember($association, AssociationUser::ROLE_ADMIN));
        $declined = $this->createMember($association);
        $newcomer = $this->createMember($association);
        $event = $this->createEvent($association);
        $event->members()->attach($declined->id, ['estado' => 'rechazado', 'notas' => 'BOMBO', 'motivo' => 'Enfermo']);

        // La página de asignar envía solo los ids.
        $this->actingAs($admin)->patchJson("/api/associations/{$association->slug}/events/{$event->id}", [
            'members' => [['id' => $declined->id], ['id' => $newcomer->id]],
        ])->assertOk();

        $this->assertDatabaseHas('event_member', ['member_id' => $declined->id, 'estado' => 'rechazado', 'notas' => 'BOMBO', 'motivo' => 'Enfermo']);
        $this->assertDatabaseHas('event_member', ['member_id' => $newcomer->id, 'estado' => 'pendiente']);
    }

    public function test_events_are_scoped_to_their_association(): void
    {
        $association = $this->createAssociation();
        $admin = $this->userOf($this->createMember($association, AssociationUser::ROLE_ADMIN));
        $foreignEvent = $this->createEvent($this->createAssociation());
        $url = "/api/associations/{$association->slug}/events/{$foreignEvent->id}";

        $this->actingAs($admin)->getJson($url)->assertNotFound();
        $this->actingAs($admin)->patchJson($url, ['nombre' => 'Hack'])->assertNotFound();
        $this->actingAs($admin)->deleteJson($url)->assertNotFound();

        $this->assertDatabaseHas('events', ['id' => $foreignEvent->id, 'nombre' => 'Concierto']);
    }

    public function test_members_can_read_but_not_write_events(): void
    {
        $association = $this->createAssociation();
        $member = $this->userOf($this->createMember($association));
        $event = $this->createEvent($association);
        $url = "/api/associations/{$association->slug}/events";

        $this->actingAs($member)->getJson("$url/{$event->id}")->assertOk();
        $this->actingAs($member)->postJson($url, [])->assertForbidden();
        $this->actingAs($member)->deleteJson("$url/{$event->id}")->assertForbidden();
        $this->actingAs($member)->patchJson("$url/{$event->id}/attendance", [])->assertForbidden();
    }

    public function test_admin_deletes_event(): void
    {
        $association = $this->createAssociation();
        $admin = $this->userOf($this->createMember($association, AssociationUser::ROLE_ADMIN));
        $event = $this->createEvent($association);

        $this->actingAs($admin)->deleteJson("/api/associations/{$association->slug}/events/{$event->id}")->assertOk();

        $this->assertDatabaseMissing('events', ['id' => $event->id]);
    }
}
