<?php

namespace Tests\Feature\Api;

use App\Models\Association;
use App\Models\AssociationUser;
use App\Models\Event;
use App\Models\Member;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class MyBandTest extends TestCase
{
    use RefreshDatabase;

    private Association $association;

    private Member $me;

    private User $user;

    protected function setUp(): void
    {
        parent::setUp();
        $this->association = $this->createAssociation();
        $this->me = $this->createMember($this->association);
        $this->user = $this->userOf($this->me);
    }

    private function url(string $path = ''): string
    {
        return "/api/associations/{$this->association->slug}/me{$path}";
    }

    private function event(array $attributes = [], array $pivot = [], array $others = []): Event
    {
        $event = $this->association->events()->create($attributes + [
            'nombre' => 'Pasacalle', 'fecha_hora' => now()->addWeek(), 'tipo' => Event::TIPO_CALLE,
        ]);
        $event->members()->attach($this->me->id, $pivot + ['estado' => Event::ESTADO_PENDIENTE]);
        foreach ($others as $other) {
            $event->members()->attach($other->id, ['estado' => Event::ESTADO_CONFIRMADO]);
        }

        return $event;
    }

    public function test_home_shows_next_event_and_pending_answers(): void
    {
        // A más de 48 h: aún no se autoconfirma.
        $this->event(['nombre' => 'Ensayo', 'tipo' => Event::TIPO_ENSAYO, 'fecha_hora' => now()->addDays(3)]);
        $this->event(['nombre' => 'Concierto', 'tipo' => Event::TIPO_CONCIERTO, 'fecha_hora' => now()->addDays(5)], ['estado' => 'confirmado']);
        // Un acto al que no está convocado no aparece.
        $this->association->events()->create(['nombre' => 'Otro', 'fecha_hora' => now()->addDay(), 'tipo' => Event::TIPO_ENSAYO]);

        $this->actingAs($this->user)->getJson($this->url())
            ->assertOk()
            ->assertJsonPath('member.id', $this->me->id)
            ->assertJsonPath('home.proximo.nombre', 'Ensayo')
            ->assertJsonPath('home.sin_responder', 1)
            ->assertJsonCount(2, 'home.proximos');
    }

    public function test_member_answers_invitation_but_not_after_the_event(): void
    {
        $other = $this->createMember($this->association);
        $upcoming = $this->event([], [], [$other]);
        $past = $this->event(['fecha_hora' => now()->subDay()]);

        $this->actingAs($this->user)->putJson($this->url("/events/{$upcoming->id}/response"), ['estado' => 'confirmado', 'motivo' => 'Llego 10 min tarde'])
            ->assertOk()
            ->assertJsonPath('event.mi_estado', 'confirmado')
            ->assertJsonPath('event.mi_motivo', 'Llego 10 min tarde')
            ->assertJsonPath('event.auto_confirmado', false)
            ->assertJsonPath('event.confirmados', 2);
        $this->assertNotNull($upcoming->members()->whereKey($this->me->id)->first()->pivot->respondido_at);

        $this->putJson($this->url("/events/{$past->id}/response"), ['estado' => 'rechazado'])->assertUnprocessable();

        // Solo puede responder a sus convocatorias.
        $foreign = $this->association->events()->create(['nombre' => 'X', 'fecha_hora' => now()->addDay(), 'tipo' => Event::TIPO_ENSAYO]);
        $this->putJson($this->url("/events/{$foreign->id}/response"), ['estado' => 'confirmado'])->assertNotFound();
    }

    public function test_declining_notifies_managers_and_keeps_direction_note(): void
    {
        \Illuminate\Support\Facades\Mail::fake();
        $admin = $this->createMember($this->association, AssociationUser::ROLE_ADMIN);
        $event = $this->event([], ['estado' => 'confirmado', 'notas' => 'BOMBO']);

        $this->actingAs($this->user)->putJson($this->url("/events/{$event->id}/response"), ['estado' => 'rechazado', 'motivo' => 'Estoy enfermo'])
            ->assertOk()
            ->assertJsonPath('event.mi_estado', 'rechazado')
            ->assertJsonPath('event.indicacion', 'BOMBO')
            ->assertJsonPath('event.mi_motivo', 'Estoy enfermo');

        \Illuminate\Support\Facades\Mail::assertSent(\App\Mail\EventDeclinedMail::class, fn ($mail) => $mail->hasTo($this->userOf($admin)->email));
        \Illuminate\Support\Facades\Mail::assertNotSent(\App\Mail\EventDeclinedMail::class, fn ($mail) => $mail->hasTo($this->user->email));

        // La dirección lo ve en sus avisos…
        $notices = "/api/associations/{$this->association->slug}/notices";
        $this->actingAs($this->userOf($admin))->getJson($notices)
            ->assertOk()
            ->assertJsonCount(1, 'notices')
            ->assertJsonPath('notices.0.message', 'Estoy enfermo')
            ->assertJsonPath('notices.0.event.id', $event->id);
        // …y un músico no puede verlos.
        $this->actingAs($this->user)->getJson($notices)->assertForbidden();

        // Si vuelve a poder ir, el aviso se cierra solo y no se envía otro correo.
        $this->actingAs($this->user)->putJson($this->url("/events/{$event->id}/response"), ['estado' => 'confirmado'])->assertOk();
        $this->actingAs($this->userOf($admin))->getJson($notices)->assertJsonCount(0, 'notices');
        \Illuminate\Support\Facades\Mail::assertSentCount(1);
    }

    public function test_manager_resolves_notice(): void
    {
        $admin = $this->createMember($this->association, AssociationUser::ROLE_ADMIN);
        $event = $this->event();
        $this->actingAs($this->user)->putJson($this->url("/events/{$event->id}/response"), ['estado' => 'rechazado'])->assertOk();
        $notices = "/api/associations/{$this->association->slug}/notices";
        $id = $this->actingAs($this->userOf($admin))->getJson($notices)->json('notices.0.id');

        $this->postJson("$notices/$id/resolve")->assertOk()->assertJsonPath('notice.id', $id);
        $this->getJson($notices)->assertJsonCount(0, 'notices');
        $this->getJson("$notices?all=1")->assertJsonCount(1, 'notices');
    }

    public function test_unanswered_invitations_confirm_themselves_48_hours_before(): void
    {
        $soon = $this->event(['fecha_hora' => now()->addHours(30)]);
        $later = $this->event(['fecha_hora' => now()->addDays(4)]);
        $past = $this->event(['fecha_hora' => now()->subDay()]);

        $this->artisan('events:auto-confirm')->assertSuccessful();

        $pivot = fn (Event $e) => $e->members()->whereKey($this->me->id)->first()->pivot;
        $this->assertSame('confirmado', $pivot($soon)->estado);
        $this->assertTrue((bool) $pivot($soon)->auto_confirmado);
        $this->assertSame('pendiente', $pivot($later)->estado);
        // Los actos ya celebrados no se tocan (afectaría a las pagas).
        $this->assertSame('pendiente', $pivot($past)->estado);

        // Dentro de las 48 h ya no se puede dejar sin responder.
        $this->actingAs($this->user)->putJson($this->url("/events/{$soon->id}/response"), ['estado' => 'pendiente'])->assertUnprocessable();
        $this->putJson($this->url("/events/{$soon->id}/response"), ['estado' => 'rechazado'])->assertOk();
    }

    public function test_public_agenda_shows_events_and_lineups_without_money(): void
    {
        $other = $this->createMember($this->association, userAttributes: ['first_name' => 'Ana', 'last_name' => 'Pérez']);
        $event = $this->event(['nombre' => 'Procesión', 'importe_cobrado' => 900, 'pagado' => true], ['estado' => 'rechazado'], [$other]);
        $event->members()->updateExistingPivot($other->id, ['notas' => 'BOMBO']);

        // Desactivada: no existe.
        $this->getJson('/api/public/mi-banda')->assertNotFound();

        $this->association->update(['public_slug' => 'mi-banda', 'public_events' => true]);
        $response = $this->getJson('/api/public/mi-banda')
            ->assertOk()
            ->assertJsonPath('association.name', $this->association->name)
            ->assertJsonPath('events.0.nombre', 'Procesión')
            // Quien no puede ir no aparece en el listado.
            ->assertJsonCount(1, 'events.0.musicos')
            ->assertJsonPath('events.0.musicos.0.last_name', 'Pérez')
            ->assertJsonPath('events.0.musicos.0.nota', 'BOMBO');

        $json = json_encode($response->json());
        foreach (['importe_cobrado', 'pagado', 'email', 'phone', 'payment_percentage', 'cobrado_por'] as $private) {
            $this->assertStringNotContainsString($private, $json);
        }
    }

    public function test_manager_enables_public_page_with_valid_slug(): void
    {
        $admin = $this->userOf($this->createMember($this->association, AssociationUser::ROLE_ADMIN));
        $url = "/api/associations/{$this->association->slug}";

        $this->actingAs($admin)->postJson($url, ['_method' => 'PUT', 'public_events' => '1'])
            ->assertOk()
            ->assertJsonPath('association.public_events', true)
            ->assertJsonPath('association.public_slug', $this->association->slug);

        $this->postJson($url, ['_method' => 'PUT', 'public_slug' => 'Mal Slug!'])->assertUnprocessable();
        $this->postJson($url, ['_method' => 'PUT', 'public_slug' => 'banda-bocairent'])->assertOk()->assertJsonPath('association.public_slug', 'banda-bocairent');
        $this->actingAs($this->user)->postJson($url, ['_method' => 'PUT', 'public_events' => '0'])->assertForbidden();
    }

    public function test_event_detail_lists_who_is_going(): void
    {
        $other = $this->createMember($this->association);
        $event = $this->event(['descripcion' => 'Traed atril'], [], [$other]);

        $this->actingAs($this->user)->getJson($this->url("/events/{$event->id}"))
            ->assertOk()
            ->assertJsonPath('event.descripcion', 'Traed atril')
            ->assertJsonCount(2, 'event.musicos');
    }

    public function test_attendance_and_money_from_payouts(): void
    {
        $admin = $this->userOf($this->createMember($this->association, AssociationUser::ROLE_ADMIN));
        $this->me->update(['payment_percentage' => 50]);

        // Acto cobrado, asistido: 1000 € − 10 % = 900 → cuota 900 (único músico) × 50 % = 450 €.
        $paid = $this->event(['fecha_hora' => now()->subDays(3), 'importe_cobrado' => 1000, 'porcentaje_banda' => 10, 'pagado' => true], ['estado' => 'confirmado', 'asistio' => true]);
        // Otro acto tocado y aún sin paga: 200 € al 0 % de banda → 100 € estimados.
        $this->event(['nombre' => 'Boda', 'fecha_hora' => now()->subDays(2), 'importe_cobrado' => 200, 'porcentaje_banda' => 0, 'pagado' => true], ['estado' => 'confirmado', 'asistio' => true]);
        // Un ensayo al que faltó.
        $this->event(['nombre' => 'Ensayo', 'tipo' => Event::TIPO_ENSAYO, 'fecha_hora' => now()->subDay()], ['estado' => 'confirmado', 'asistio' => false]);

        $payoutId = $this->actingAs($admin)->postJson("/api/associations/{$this->association->slug}/payouts", ['nombre' => 'Paga Verano', 'event_ids' => [$paid->id]])->json('payout.id');

        $this->actingAs($this->user)->getJson($this->url('/payouts'))
            ->assertOk()
            ->assertJsonPath('payouts.pagas.0.nombre', 'Paga Verano')
            ->assertJsonPath('payouts.pagas.0.total', 450)
            ->assertJsonPath('payouts.pagas.0.recibido', false)
            ->assertJsonPath('payouts.pendiente_liquidar.0.nombre', 'Boda')
            ->assertJsonPath('payouts.pendiente_liquidar.0.estimado', 100)
            ->assertJsonPath('payouts.totales.por_recibir', 450);

        $this->actingAs($admin)->patchJson("/api/associations/{$this->association->slug}/payouts/{$payoutId}/members/{$this->me->id}", ['pagado' => true]);

        $this->actingAs($this->user)->getJson($this->url())
            ->assertJsonPath('home.dinero.recibido', 450)
            ->assertJsonPath('home.asistencia.asistidos', 2)
            ->assertJsonPath('home.asistencia.faltas', 1)
            ->assertJsonPath('home.asistencia.porcentaje', 67);

        $pdf = $this->get($this->url("/payouts/{$payoutId}/pdf"))->assertOk();
        $this->assertStringStartsWith('%PDF', $pdf->getContent());
    }

    public function test_profile_shows_loaned_instruments(): void
    {
        $this->association->inventoryInstruments()->create(['name' => 'Trompeta 3', 'brand' => 'Yamaha', 'number' => '003', 'assigned_member_id' => $this->me->id]);

        $this->actingAs($this->user)->getJson($this->url('/profile'))
            ->assertOk()
            ->assertJsonPath('profile.prestados.0.nombre', 'Trompeta 3');
    }

    public function test_user_edits_own_profile_and_password(): void
    {
        $this->user->update(['password' => Hash::make('antigua-123')]);

        $this->actingAs($this->user)->patchJson('/api/user', ['first_name' => 'Abel', 'phone' => '600111222'])
            ->assertOk()
            ->assertJsonPath('user.first_name', 'Abel')
            ->assertJsonPath('user.phone', '600111222');

        $this->putJson('/api/user/password', ['current_password' => 'mala', 'password' => 'Nueva-clave-1', 'password_confirmation' => 'Nueva-clave-1'])
            ->assertUnprocessable()->assertJsonValidationErrors('current_password');

        $this->putJson('/api/user/password', ['current_password' => 'antigua-123', 'password' => 'Nueva-clave-1', 'password_confirmation' => 'Nueva-clave-1'])
            ->assertOk();
        $this->assertTrue(Hash::check('Nueva-clave-1', $this->user->fresh()->password));
    }

    public function test_non_members_get_nothing(): void
    {
        $stranger = User::factory()->create();

        $this->actingAs($stranger)->getJson($this->url())->assertNotFound();
    }
}
