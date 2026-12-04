<?php

namespace Tests\Feature\Api;

use App\Models\Association;
use App\Models\AssociationUser;
use App\Models\Event;
use App\Models\Quote;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ContractingTest extends TestCase
{
    use RefreshDatabase;

    private Association $association;

    protected function setUp(): void
    {
        parent::setUp();

        $this->association = $this->createAssociation();
        $this->actingAs($this->userOf($this->createMember($this->association, AssociationUser::ROLE_ADMIN)));
    }

    private function url(string $path): string
    {
        return "/api/associations/{$this->association->slug}/contracting{$path}";
    }

    private function createQuote(array $data = []): array
    {
        $clientId = $this->postJson($this->url('/clients'), ['nombre' => 'Comisión de Fiestas de Elche', 'tipo' => 'comision_fiestas'])->json('client.id');

        return $this->postJson($this->url('/quotes'), $data + [
            'titulo'       => 'Pasacalle fiestas patronales',
            'client_id'    => $clientId,
            'fecha_evento' => now()->addMonth()->setTime(11, 0)->toIso8601String(),
            'lugar'        => 'Plaza Mayor',
            'tipo_evento'  => 'calle',
            'num_musicos'  => 35,
            'lineas'       => [
                ['concepto' => 'Pasacalle (35 músicos)', 'cantidad' => 1, 'precio' => 1500],
                ['concepto' => 'Desplazamiento en autobús', 'cantidad' => 2, 'precio' => 150.5],
            ],
        ])->assertCreated()->json('quote');
    }

    public function test_quote_is_numbered_and_totals_are_computed_by_the_server(): void
    {
        $first = $this->createQuote(['iva_pct' => 21]);
        $second = $this->createQuote();

        $year = now()->format('Y');
        $this->assertSame("{$year}-001", $first['numero']);
        $this->assertSame("{$year}-002", $second['numero']);
        $this->assertEquals(1801, $first['subtotal']);
        $this->assertEquals(2179.21, $first['total']);
        $this->assertEquals(301, $first['lineas'][1]['importe']);
        $this->assertSame('borrador', $first['estado']);
        $this->assertNotEmpty($first['condiciones']);
    }

    public function test_accepted_quote_becomes_an_event_with_its_amount(): void
    {
        $quote = $this->createQuote();

        $this->postJson($this->url("/quotes/{$quote['id']}/status"), ['estado' => 'enviado'])->assertJsonPath('quote.estado', 'enviado');

        $response = $this->postJson($this->url("/quotes/{$quote['id']}/convert"))->assertOk()
            ->assertJsonPath('quote.estado', 'aceptado')
            ->assertJsonPath('event.nombre', 'Pasacalle fiestas patronales')
            ->assertJsonPath('event.tipo', 'calle')
            ->assertJsonPath('event.importe_cobrado', 1801);

        $this->assertSame($response->json('event.id'), Quote::find($quote['id'])->event_id);
        $this->postJson($this->url("/quotes/{$quote['id']}/convert"))->assertUnprocessable();

        // Ya convertido, los importes no se pueden cambiar.
        $this->patchJson($this->url("/quotes/{$quote['id']}"), ['lineas' => [['concepto' => 'X', 'cantidad' => 1, 'precio' => 1]]])->assertUnprocessable();
    }

    public function test_quote_without_date_cannot_become_an_event(): void
    {
        $quote = $this->createQuote(['fecha_evento' => null]);

        $this->postJson($this->url("/quotes/{$quote['id']}/convert"))->assertUnprocessable()->assertJsonValidationErrors('fecha_evento');
        $this->assertSame(0, Event::count());
    }

    public function test_summary_and_client_history(): void
    {
        $a = $this->createQuote();
        $b = $this->createQuote();
        $this->createQuote();
        $this->postJson($this->url("/quotes/{$a['id']}/convert"));
        $this->postJson($this->url("/quotes/{$b['id']}/status"), ['estado' => 'rechazado']);

        $this->getJson($this->url('/quotes'))->assertOk()
            ->assertJsonPath('resumen.aceptados', 1)
            ->assertJsonPath('resumen.importe_aceptado', 1801)
            ->assertJsonPath('resumen.tasa_aceptacion', 50)
            ->assertJsonCount(3, 'quotes');
        $this->getJson($this->url('/quotes?estado=rechazado'))->assertJsonCount(1, 'quotes');

        $this->getJson($this->url("/clients/{$a['client_id']}"))->assertOk()
            ->assertJsonPath('client.num_aceptados', 1)
            ->assertJsonPath('client.ultimo_importe', 1801);
    }

    public function test_pdf_in_both_modes(): void
    {
        $quote = $this->createQuote();

        foreach (['presupuesto', 'contrato'] as $mode) {
            $response = $this->get($this->url("/quotes/{$quote['id']}/pdf?modo={$mode}"))->assertOk();
            $this->assertSame('application/pdf', $response->headers->get('content-type'));
            $this->assertStringContainsString($mode, $response->headers->get('content-disposition'));
        }
    }

    public function test_clients_of_other_associations_cannot_be_used_and_musicians_have_no_access(): void
    {
        $foreign = $this->createAssociation()->clients()->create(['nombre' => 'Ajeno']);

        $this->postJson($this->url('/quotes'), [
            'titulo' => 'X', 'client_id' => $foreign->id, 'lineas' => [['concepto' => 'X', 'cantidad' => 1, 'precio' => 1]],
        ])->assertUnprocessable()->assertJsonValidationErrors('client_id');

        $this->actingAs($this->userOf($this->createMember($this->association)))
            ->getJson($this->url('/quotes'))->assertForbidden();
    }
}
