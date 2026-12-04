<?php

namespace Tests\Feature\Api;

use App\Models\Association;
use App\Models\AssociationUser;
use App\Models\FinanceMovement;
use App\Services\DuesService;
use App\Services\Sepa\Sepa;
use DOMDocument;
use DOMXPath;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DuesTest extends TestCase
{
    use RefreshDatabase;

    private const CREDITOR = 'ES26000G12345678';

    private const IBAN_A = 'ES91 2100 0418 4502 0005 1332';

    private const IBAN_B = 'ES7921000813610123456789';

    private Association $association;

    protected function setUp(): void
    {
        parent::setUp();

        $this->association = $this->createAssociation(['name' => 'Unió Musical d\'Elx']);
        $this->actingAs($this->userOf($this->createMember($this->association, AssociationUser::ROLE_TREASURER)));
    }

    private function url(string $path): string
    {
        return "/api/associations/{$this->association->slug}{$path}";
    }

    private function socio(array $data = []): array
    {
        return $this->postJson($this->url('/socios'), $data + [
            'nombre' => 'José', 'apellidos' => 'Martínez Ibáñez', 'iban' => self::IBAN_A, 'cuota' => 40, 'periodicidad' => 'anual',
        ])->assertCreated()->json('socio');
    }

    private function configureSepa(): void
    {
        $this->putJson($this->url('/sepa'), ['sepa_creditor_id' => self::CREDITOR, 'sepa_iban' => self::IBAN_B, 'sepa_bic' => 'CAIXESBBXXX'])
            ->assertOk()->assertJsonPath('sepa.configurado', true);
    }

    private function createRemesa(): array
    {
        return $this->postJson($this->url('/remesas'), [
            'concepto' => 'Cuota anual 2027', 'fecha_cobro' => DuesService::earliestCollectionDate()->toDateString(), 'periodicidades' => ['anual'],
        ])->assertCreated()->json('remesa');
    }

    public function test_sepa_validators(): void
    {
        $this->assertTrue(Sepa::isValidIban(self::IBAN_A));
        $this->assertFalse(Sepa::isValidIban('ES9121000418450200051333'));
        $this->assertFalse(Sepa::isValidIban('ES12'));
        $this->assertTrue(Sepa::isValidCreditorId(self::CREDITOR));
        $this->assertFalse(Sepa::isValidCreditorId('ES27000G12345678'));
        $this->assertTrue(Sepa::isValidBic('CAIXESBBXXX'));
        $this->assertSame('ES91 •••• 1332', Sepa::maskIban(self::IBAN_A));
        $this->assertSame('Unio Musical d\'Elx - Cuota no 1', Sepa::text('Unió Musical d\'Elx – Cuota nº 1', 70));
    }

    public function test_socio_gets_number_mandate_and_normalized_iban(): void
    {
        $socio = $this->socio();

        $this->assertSame(1, $socio['numero_socio']);
        $this->assertSame('ES9121000418450200051332', $socio['iban']);
        $this->assertMatchesRegularExpression('/^FB\d{4}-\d{6}$/', $socio['mandato_ref']);
        $this->assertSame(2, $this->socio(['nombre' => 'Ana'])['numero_socio']);

        $this->postJson($this->url('/socios'), ['nombre' => 'X', 'cuota' => 10, 'iban' => 'ES9121000418450200051333'])
            ->assertUnprocessable()->assertJsonValidationErrors('iban');
    }

    public function test_summary_annualizes_dues(): void
    {
        $this->socio(['cuota' => 40]);
        $this->socio(['cuota' => 5, 'periodicidad' => 'mensual']);
        $this->socio(['cuota' => 10, 'forma_pago' => 'efectivo', 'iban' => null]);
        $this->socio(['cuota' => 10, 'estado' => 'baja']);

        $this->getJson($this->url('/socios'))->assertOk()
            ->assertJsonPath('resumen.activos', 3)
            ->assertJsonPath('resumen.bajas', 1)
            ->assertJsonPath('resumen.cuota_anual', 110)
            ->assertJsonCount(3, 'socios');
    }

    public function test_remesa_requires_sepa_settings_and_a_bank_lead_time(): void
    {
        $this->socio();

        $this->postJson($this->url('/remesas'), ['concepto' => 'X', 'fecha_cobro' => DuesService::earliestCollectionDate()->toDateString(), 'periodicidades' => ['anual']])
            ->assertUnprocessable()->assertJsonValidationErrors('sepa');

        $this->configureSepa();
        $this->postJson($this->url('/remesas'), ['concepto' => 'X', 'fecha_cobro' => now()->toDateString(), 'periodicidades' => ['anual']])
            ->assertUnprocessable()->assertJsonValidationErrors('fecha_cobro');
    }

    public function test_preview_excludes_socios_without_valid_bank_data(): void
    {
        $this->socio();
        $this->socio(['nombre' => 'Sin IBAN', 'iban' => null]);
        $this->socio(['nombre' => 'Mensual', 'periodicidad' => 'mensual']);
        $this->socio(['nombre' => 'Efectivo', 'forma_pago' => 'efectivo']);

        $preview = $this->postJson($this->url('/remesas/preview'), ['periodicidades' => ['anual']])->assertOk()->json('preview');

        $this->assertSame(1, $preview['num']);
        $this->assertEquals(40, $preview['total']);
        $this->assertSame([['socio_id' => $preview['excluidos'][0]['socio_id'], 'nombre' => 'Sin IBAN Martínez Ibáñez', 'motivo' => 'sin_iban']], $preview['excluidos']);
    }

    public function test_xml_is_a_well_formed_pain_008_with_first_and_recurring_sequences(): void
    {
        $this->configureSepa();
        $first = $this->socio();
        $this->createRemesa();
        $this->socio(['nombre' => 'Nueva', 'iban' => self::IBAN_B, 'cuota' => 25.5]);
        $second = $this->createRemesa();

        $xml = $this->get($this->url("/remesas/{$second['id']}/xml"))->assertOk()->getContent();

        $doc = new DOMDocument;
        $this->assertTrue($doc->loadXML($xml));
        $x = new DOMXPath($doc);
        $x->registerNamespace('p', 'urn:iso:std:iso:20022:tech:xsd:pain.008.001.02');

        $this->assertSame('2', $x->evaluate('string(//p:GrpHdr/p:NbOfTxs)'));
        $this->assertSame('65.50', $x->evaluate('string(//p:GrpHdr/p:CtrlSum)'));
        $this->assertSame(self::CREDITOR, $x->evaluate('string(//p:CdtrSchmeId//p:Othr/p:Id)'));
        $this->assertSame('ES7921000813610123456789', $x->evaluate('string(//p:PmtInf/p:CdtrAcct/p:Id/p:IBAN)'));
        $this->assertSame('CAIXESBBXXX', $x->evaluate('string(//p:CdtrAgt//p:BIC)'));
        // José ya se cobró en la primera remesa (RCUR); la socia nueva es su primer cobro (FRST).
        $this->assertSame('RCUR', $x->evaluate('string(//p:PmtInf[.//p:MndtId="'.$first['mandato_ref'].'"]/p:PmtTpInf/p:SeqTp)'));
        $this->assertEquals(2, $x->evaluate('count(//p:PmtInf)'));
        $this->assertSame('Jose Martinez Ibanez', $x->evaluate('string(//p:DrctDbtTxInf[.//p:MndtId="'.$first['mandato_ref'].'"]/p:Dbtr/p:Nm)'));
        $this->assertSame('NOTPROVIDED', $x->evaluate('string(//p:DrctDbtTxInf[1]/p:DbtrAgt//p:Othr/p:Id)'));
    }

    public function test_collect_creates_income_and_returns_adjust_it(): void
    {
        $this->configureSepa();
        $this->socio(['cuota' => 40]);
        $this->socio(['nombre' => 'Ana', 'cuota' => 30, 'iban' => self::IBAN_B]);
        $remesa = $this->createRemesa();

        $collected = $this->postJson($this->url("/remesas/{$remesa['id']}/collect"))->assertOk()->json('remesa');
        $this->assertSame('cobrada', $collected['estado']);
        $this->assertEquals(70, FinanceMovement::sole()->importe);
        $this->assertSame('cuotas_socios', FinanceMovement::sole()->categoria);

        $receipt = collect($collected['recibos'])->firstWhere('nombre', 'Ana Martínez Ibáñez');
        $this->patchJson($this->url("/remesas/{$remesa['id']}/recibos/{$receipt['id']}"), ['estado' => 'devuelto', 'motivo' => 'MD06'])
            ->assertOk()->assertJsonPath('remesa.devueltos', 1)->assertJsonPath('remesa.cobrado', 40);
        $this->assertEquals(40, FinanceMovement::sole()->importe);

        $this->deleteJson($this->url("/remesas/{$remesa['id']}"))->assertUnprocessable();
    }

    public function test_only_treasury_roles_can_access(): void
    {
        $this->actingAs($this->userOf($this->createMember($this->association)))
            ->getJson($this->url('/socios'))->assertForbidden();
    }
}
