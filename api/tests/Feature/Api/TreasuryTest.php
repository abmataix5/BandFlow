<?php

namespace Tests\Feature\Api;

use App\Models\Association;
use App\Models\AssociationUser;
use App\Models\Event;
use App\Models\Member;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class TreasuryTest extends TestCase
{
    use RefreshDatabase;

    private Association $association;

    protected function setUp(): void
    {
        parent::setUp();
        $this->association = $this->createAssociation();
    }

    private function url(string $path): string
    {
        return "/api/associations/{$this->association->slug}{$path}";
    }

    private function streetEvent(array $members = [], array $attributes = []): Event
    {
        $event = $this->association->events()->create($attributes + [
            'nombre' => 'Pasacalle', 'fecha_hora' => now()->subWeek(), 'tipo' => Event::TIPO_CALLE,
            'importe_cobrado' => 1000, 'porcentaje_banda' => 10, 'pagado' => true,
        ]);
        foreach ($members as $member) {
            $event->members()->attach($member->id, ['estado' => Event::ESTADO_CONFIRMADO, 'asistio' => true]);
        }

        return $event;
    }

    public function test_treasurer_handles_treasury_but_not_management(): void
    {
        $treasurer = $this->userOf($this->createMember($this->association, AssociationUser::ROLE_TREASURER));
        $event = $this->streetEvent();

        $this->actingAs($treasurer)->getJson($this->url('/finances/overview'))->assertOk();
        $this->getJson($this->url('/payouts'))->assertOk();
        $this->patchJson($this->url("/events/{$event->id}/payment"), ['importe_cobrado' => 500, 'pagado' => false])
            ->assertOk()
            ->assertJsonPath('event.importe_cobrado', 500)
            ->assertJsonPath('event.pagado', false);

        // El resto de la gestión sigue reservado.
        $this->patchJson($this->url("/events/{$event->id}"), ['nombre' => 'Otro'])->assertForbidden();
        $this->postJson($this->url('/members'), ['first_name' => 'X', 'email' => 'x@example.com'])->assertForbidden();
        $this->assertTrue($treasurer->fresh()->isAdmin(), 'El tesorero entra al panel');
    }

    public function test_payment_endpoint_ignores_event_details(): void
    {
        $admin = $this->userOf($this->createMember($this->association, AssociationUser::ROLE_ADMIN));
        $event = $this->streetEvent();

        $this->actingAs($admin)->patchJson($this->url("/events/{$event->id}/payment"), [
            'nombre' => 'Cambiado', 'importe_cobrado' => 750,
        ])->assertOk();

        $this->assertSame('Pasacalle', $event->fresh()->nombre);
        $this->assertEquals(750, $event->fresh()->importe_cobrado);
    }

    public function test_admin_can_assign_treasurer_role(): void
    {
        $owner = $this->userOf($this->createMember($this->association, AssociationUser::ROLE_OWNER));
        $member = $this->createMember($this->association);

        $this->actingAs($owner)->patchJson($this->url("/members/{$member->id}"), ['role' => 'treasurer'])->assertOk();

        $this->assertSame('treasurer', $member->associationUser->fresh()->role);
    }

    public function test_movements_crud_and_totals(): void
    {
        $treasurer = $this->userOf($this->createMember($this->association, AssociationUser::ROLE_TREASURER));
        $year = now()->year;

        $id = $this->actingAs($treasurer)->postJson($this->url('/finances/movements'), [
            'tipo' => 'ingreso', 'categoria' => 'cuotas_socios', 'concepto' => 'Cuotas enero',
            'importe' => 300, 'fecha' => "{$year}-01-15", 'metodo' => 'transferencia',
        ])->assertCreated()->assertJsonPath('movement.creado_por', $treasurer->name)->json('movement.id');

        $this->postJson($this->url('/finances/movements'), [
            'tipo' => 'gasto', 'categoria' => 'reparaciones', 'concepto' => 'Pistones trompeta',
            'importe' => 80.5, 'fecha' => "{$year}-02-01",
        ])->assertCreated();

        // Una categoría de gasto no vale para un ingreso.
        $this->postJson($this->url('/finances/movements'), [
            'tipo' => 'ingreso', 'categoria' => 'reparaciones', 'concepto' => 'X', 'importe' => 1, 'fecha' => "{$year}-01-01",
        ])->assertUnprocessable()->assertJsonValidationErrors('categoria');

        $this->getJson($this->url("/finances/movements?year={$year}"))
            ->assertOk()
            ->assertJsonCount(2, 'movements')
            ->assertJsonPath('totales.ingresos', 300)
            ->assertJsonPath('totales.gastos', 80.5)
            ->assertJsonPath('totales.saldo', 219.5);

        $this->patchJson($this->url("/finances/movements/{$id}"), ['importe' => 350])->assertOk()->assertJsonPath('movement.importe', 350);
        $this->patchJson($this->url("/finances/movements/{$id}"), ['categoria' => 'material'])->assertUnprocessable();
        $this->deleteJson($this->url("/finances/movements/{$id}"))->assertOk();
        $this->getJson($this->url('/finances/movements'))->assertJsonCount(1, 'movements');
    }

    public function test_overview_combines_acts_income_and_expenses(): void
    {
        $admin = $this->userOf($this->createMember($this->association, AssociationUser::ROLE_ADMIN));
        $musician = $this->createMember($this->association);
        $year = now()->year;

        // Acto cobrado: 1000 €, banda 10 % → beneficio 100 €. Otro pendiente de cobro.
        $this->streetEvent([$musician], ['fecha_hora' => now()->startOfYear()->addDays(10)]);
        $this->streetEvent([$musician], ['fecha_hora' => now()->startOfYear()->addDays(20), 'pagado' => false, 'importe_cobrado' => 400]);
        $this->association->financeMovements()->create(['tipo' => 'ingreso', 'categoria' => 'subvencion', 'concepto' => 'Ayuntamiento', 'importe' => 500, 'fecha' => "{$year}-03-01"]);
        $this->association->financeMovements()->create(['tipo' => 'gasto', 'categoria' => 'material', 'concepto' => 'Atriles', 'importe' => 150, 'fecha' => "{$year}-03-10"]);

        $this->actingAs($admin)->getJson($this->url("/finances/overview?year={$year}"))
            ->assertOk()
            ->assertJsonPath('overview.resultado.beneficio_actos', 100)
            ->assertJsonPath('overview.resultado.otros_ingresos', 500)
            ->assertJsonPath('overview.resultado.gastos', 150)
            ->assertJsonPath('overview.resultado.total', 450)
            ->assertJsonPath('overview.pendiente.cobro', 400)
            ->assertJsonPath('overview.pendiente.actos_por_cobrar', 1)
            ->assertJsonPath('overview.gastos_por_categoria.0.categoria', 'material');
    }

    public function test_mark_all_musicians_paid_and_single_member_pdf(): void
    {
        $admin = $this->userOf($this->createMember($this->association, AssociationUser::ROLE_ADMIN));
        /** @var list<Member> $musicians */
        $musicians = [$this->createMember($this->association), $this->createMember($this->association)];
        $event = $this->streetEvent($musicians);

        $payoutId = $this->actingAs($admin)
            ->postJson($this->url('/payouts'), ['nombre' => 'Paga', 'event_ids' => [$event->id]])
            ->json('payout.id');

        $this->patchJson($this->url("/payouts/{$payoutId}/members"), ['pagado' => true])
            ->assertOk()
            ->assertJsonPath('payout.totales.pendiente_musicos', 0)
            ->assertJsonPath('payout.musicos.0.pagado', true)
            ->assertJsonPath('payout.musicos.1.pagado', true);

        // El resumen descuenta lo ya entregado aunque la paga siga en borrador.
        $this->getJson($this->url('/finances/overview'))->assertJsonPath('overview.pendiente.pagar_musicos', 0);

        $this->patchJson($this->url("/payouts/{$payoutId}/members"), ['pagado' => false])
            ->assertOk()
            ->assertJsonPath('payout.totales.pagado_musicos', 0);

        $response = $this->get($this->url("/payouts/{$payoutId}/pdf?member={$musicians[0]->id}"))->assertOk();
        $this->assertStringStartsWith('%PDF', $response->getContent());

        $outsider = $this->createMember($this->association);
        $this->get($this->url("/payouts/{$payoutId}/pdf?member={$outsider->id}"))->assertNotFound();
    }
}
