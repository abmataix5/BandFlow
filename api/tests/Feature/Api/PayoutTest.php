<?php

namespace Tests\Feature\Api;

use App\Models\Association;
use App\Models\AssociationUser;
use App\Models\Event;
use App\Models\Member;
use App\Services\PayoutCalculator;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PayoutTest extends TestCase
{
    use RefreshDatabase;

    private Association $association;

    private Member $admin;

    protected function setUp(): void
    {
        parent::setUp();

        $this->association = $this->createAssociation();
        $this->admin = $this->createMember($this->association, AssociationUser::ROLE_ADMIN);
    }

    /** @return list<Member> */
    private function musicians(int $count, int $percentage = 100): array
    {
        return array_map(function () use ($percentage) {
            $member = $this->createMember($this->association);
            $member->update(['payment_percentage' => $percentage]);

            return $member;
        }, range(1, $count));
    }

    /** Acto de calle con los músicos indicados como asistentes. */
    private function streetEvent(array $members, array $attributes = [], array $pivot = []): Event
    {
        $event = $this->association->events()->create($attributes + [
            'nombre'           => 'Pasacalle',
            'fecha_hora'       => now()->subWeek(),
            'tipo'             => Event::TIPO_CALLE,
            'transporte'       => Event::TRANSPORTE_SIN,
            'importe_cobrado'  => 1000,
            'porcentaje_banda' => 10,
            'pagado'           => true,
        ]);

        foreach ($members as $member) {
            $event->members()->attach($member->id, $pivot + ['estado' => Event::ESTADO_CONFIRMADO, 'asistio' => true]);
        }

        return $event->fresh();
    }

    private function url(string $path = ''): string
    {
        return "/api/associations/{$this->association->slug}{$path}";
    }

    public function test_split_follows_band_share_and_member_percentages(): void
    {
        // 1000 €, 10 músicos, banda 10 % → 900 € de bote → 90 € de cuota.
        $full = $this->musicians(9);
        [$half] = $this->musicians(1, 50);

        $calc = app(PayoutCalculator::class)->forEvent($this->streetEvent([...$full, $half]));

        $this->assertSame(100.0, $calc['banda']);
        $this->assertSame(900.0, $calc['bote']);
        $this->assertSame(90.0, $calc['cuota']);
        $this->assertSame(855.0, $calc['repartido']); // 9 × 90 + 45
        $this->assertSame(45.0, $calc['sobrante']);
        $this->assertSame(145.0, $calc['beneficio_banda']);

        $byMember = collect($calc['lineas'])->keyBy('member_id');
        $this->assertSame(90.0, $byMember[$full[0]->id]['total']);
        $this->assertSame(45.0, $byMember[$half->id]['total']);
    }

    public function test_car_money_goes_entirely_to_drivers(): void
    {
        [$driver, $other] = $this->musicians(2);
        $event = $this->streetEvent([$driver, $other], [
            'transporte'   => Event::TRANSPORTE_COCHE,
            'num_coches'   => 2,
            'precio_coche' => 30,
        ]);
        $event->members()->updateExistingPivot($driver->id, ['conductor' => true]);

        $calc = app(PayoutCalculator::class)->forEvent($event->fresh());
        $byMember = collect($calc['lineas'])->keyBy('member_id');

        // 1000 − 60 coches = 940; banda 94; bote 846 → 423 cada uno.
        $this->assertSame(60.0, $calc['transporte']);
        $this->assertSame(846.0, $calc['bote']);
        $this->assertSame(453.0, $byMember[$driver->id]['total']); // 423 + 30 de su coche
        $this->assertSame(423.0, $byMember[$other->id]['total']);
        // El segundo coche no tiene conductor: queda para la banda y se avisa.
        $this->assertContains(PayoutCalculator::AVISO_COCHES_SIN_CONDUCTOR, $calc['avisos']);
        $this->assertSame(124.0, $calc['beneficio_banda']); // 94 + 30
    }

    public function test_without_roll_call_confirmed_members_are_paid_and_flagged(): void
    {
        [$confirmed, $pending] = $this->musicians(2);
        $event = $this->association->events()->create([
            'nombre' => 'Boda', 'fecha_hora' => now()->subDay(), 'tipo' => Event::TIPO_CALLE,
            'importe_cobrado' => 200, 'porcentaje_banda' => 0, 'pagado' => true,
        ]);
        $event->members()->attach($confirmed->id, ['estado' => Event::ESTADO_CONFIRMADO]);
        $event->members()->attach($pending->id, ['estado' => Event::ESTADO_PENDIENTE]);

        $calc = app(PayoutCalculator::class)->forEvent($event->fresh());

        $this->assertSame(1, $calc['participantes']);
        $this->assertSame(200.0, $calc['repartido']);
        $this->assertContains(PayoutCalculator::AVISO_SIN_LISTA, $calc['avisos']);
    }

    public function test_rounding_never_hands_out_more_than_the_pot(): void
    {
        $members = $this->musicians(3);
        $calc = app(PayoutCalculator::class)->forEvent($this->streetEvent($members, ['importe_cobrado' => 100, 'porcentaje_banda' => 0]));

        $this->assertSame(99.99, $calc['repartido']); // 33,33 × 3
        $this->assertSame(33.33, $calc['cuota']); // al 100 % se cobra justo la cuota
        $this->assertSame(0.01, $calc['sobrante']);
    }

    public function test_admin_creates_payout_with_report_per_musician(): void
    {
        [$ana, $pau] = $this->musicians(2);
        $pau->update(['payment_percentage' => 50]);
        $summer = $this->streetEvent([$ana, $pau], ['nombre' => 'Fiestas']);
        $wedding = $this->streetEvent([$ana], ['nombre' => 'Boda', 'importe_cobrado' => 500, 'porcentaje_banda' => 20]);

        $response = $this->actingAs($this->userOf($this->admin))->postJson($this->url('/payouts'), [
            'nombre'    => 'Paga Verano',
            'event_ids' => [$summer->id, $wedding->id],
        ])->assertCreated()
            ->assertJsonPath('payout.nombre', 'Paga Verano')
            ->assertJsonPath('payout.estado', 'borrador')
            ->assertJsonPath('payout.totales.actos', 2)
            ->assertJsonPath('payout.totales.musicos', 2);

        $musicians = collect($response->json('payout.musicos'))->keyBy('member_id');
        // Ana: 450 (fiestas) + 400 (boda) ; Pau: 225 (fiestas, al 50 %)
        $this->assertEquals(850, $musicians[$ana->id]['total']);
        $this->assertSame(2, $musicians[$ana->id]['num_actos']);
        $this->assertEquals(225, $musicians[$pau->id]['total']);

        // Un acto solo puede estar en una paga.
        $this->postJson($this->url('/payouts'), ['nombre' => 'Otra', 'event_ids' => [$summer->id]])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('event_ids');

        // Y deja de aparecer entre los disponibles.
        $this->getJson($this->url('/payouts/available-events'))->assertOk()->assertJsonCount(0, 'events');
    }

    public function test_payout_keeps_snapshot_until_recalculated(): void
    {
        [$ana] = $this->musicians(1);
        $event = $this->streetEvent([$ana], ['porcentaje_banda' => 0]);
        $admin = $this->userOf($this->admin);

        $payoutId = $this->actingAs($admin)
            ->postJson($this->url('/payouts'), ['nombre' => 'Paga', 'event_ids' => [$event->id]])
            ->json('payout.id');

        $ana->update(['payment_percentage' => 50]);

        $this->getJson($this->url("/payouts/{$payoutId}"))->assertJsonPath('payout.musicos.0.total', 1000);
        $this->postJson($this->url("/payouts/{$payoutId}/recalculate"))->assertOk()->assertJsonPath('payout.musicos.0.total', 500);

        // Pagada: ya no se puede recalcular hasta reabrirla.
        $this->postJson($this->url("/payouts/{$payoutId}/mark-paid"))->assertOk()->assertJsonPath('payout.estado', 'pagada');
        $this->postJson($this->url("/payouts/{$payoutId}/recalculate"))->assertUnprocessable();
        $this->postJson($this->url("/payouts/{$payoutId}/reopen"))->assertOk()->assertJsonPath('payout.estado', 'borrador');
    }

    public function test_marks_each_musician_as_paid(): void
    {
        [$ana, $pau] = $this->musicians(2);
        $event = $this->streetEvent([$ana, $pau], ['porcentaje_banda' => 0]);

        $payoutId = $this->actingAs($this->userOf($this->admin))
            ->postJson($this->url('/payouts'), ['nombre' => 'Paga', 'event_ids' => [$event->id]])
            ->json('payout.id');

        $this->patchJson($this->url("/payouts/{$payoutId}/members/{$ana->id}"), ['pagado' => true])
            ->assertOk()
            ->assertJsonPath('payout.totales.pagado_musicos', 500)
            ->assertJsonPath('payout.totales.pendiente_musicos', 500);

        // Alguien que no cobra en la paga no se puede marcar.
        $outsider = $this->createMember($this->association);
        $this->patchJson($this->url("/payouts/{$payoutId}/members/{$outsider->id}"), ['pagado' => true])
            ->assertUnprocessable();
    }

    public function test_pdf_is_generated(): void
    {
        [$ana] = $this->musicians(1);
        $event = $this->streetEvent([$ana]);

        $payoutId = $this->actingAs($this->userOf($this->admin))
            ->postJson($this->url('/payouts'), ['nombre' => 'Paga Verano', 'event_ids' => [$event->id]])
            ->json('payout.id');

        $response = $this->get($this->url("/payouts/{$payoutId}/pdf"))->assertOk();

        $this->assertSame('application/pdf', $response->headers->get('content-type'));
        $this->assertStringStartsWith('%PDF', $response->getContent());
    }

    public function test_finance_summary_totals(): void
    {
        [$ana] = $this->musicians(1);
        $this->streetEvent([$ana], ['importe_cobrado' => 1000, 'pagado' => true]);
        $this->streetEvent([$ana], ['importe_cobrado' => 400, 'pagado' => false, 'porcentaje_banda' => 0]);
        $this->association->events()->create(['nombre' => 'Sin importe', 'fecha_hora' => now()->subDay(), 'tipo' => Event::TIPO_CALLE]);
        $this->association->events()->create(['nombre' => 'Concierto', 'fecha_hora' => now()->subDay(), 'tipo' => Event::TIPO_CONCIERTO, 'importe_cobrado' => 999]);

        $this->actingAs($this->userOf($this->admin))->getJson($this->url('/finances/summary'))
            ->assertOk()
            ->assertJsonPath('summary.totales.actos', 3)
            ->assertJsonPath('summary.totales.facturado', 1400)
            ->assertJsonPath('summary.totales.cobrado', 1000)
            ->assertJsonPath('summary.totales.pendiente', 400)
            ->assertJsonPath('summary.totales.actos_sin_importe', 1)
            ->assertJsonPath('summary.totales.beneficio_banda', 100)
            ->assertJsonPath('summary.totales.musicos', 1300);
    }

    public function test_drivers_are_saved_on_the_event(): void
    {
        [$driver, $other] = $this->musicians(2);
        $event = $this->streetEvent([$driver, $other]);

        $this->actingAs($this->userOf($this->admin))->patchJson($this->url("/events/{$event->id}"), [
            'transporte'   => 'coche',
            'num_coches'   => 1,
            'precio_coche' => 25,
            'conductores'  => [$driver->id],
        ])->assertOk()
            ->assertJsonPath('event.coste_transporte', 25)
            ->assertJsonPath('event.num_coches', 1);

        $this->assertTrue((bool) $event->members()->find($driver->id)->pivot->conductor);

        // No puede haber más conductores que coches.
        $this->patchJson($this->url("/events/{$event->id}"), [
            'num_coches' => 1, 'conductores' => [$driver->id, $other->id],
        ])->assertUnprocessable()->assertJsonValidationErrors('conductores');
    }

    public function test_regular_members_cannot_see_finances(): void
    {
        $member = $this->userOf($this->createMember($this->association));

        $this->actingAs($member)->getJson($this->url('/finances/summary'))->assertForbidden();
        $this->actingAs($member)->getJson($this->url('/payouts'))->assertForbidden();
    }
}
