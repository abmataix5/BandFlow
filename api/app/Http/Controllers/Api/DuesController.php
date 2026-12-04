<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Dues\SaveSocioRequest;
use App\Models\Association;
use App\Models\Socio;
use App\Services\DuesService;
use App\Services\Sepa\DirectDebitXml;
use App\Services\Sepa\Sepa;
use Closure;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\Response;

/** Tesorería · Socios, cuotas y remesas SEPA. */
class DuesController extends Controller
{
    public function __construct(private DuesService $dues) {}

    // ─── Socios ────────────────────────────────────────────────────────────

    public function socios(Request $request, Association $association): JsonResponse
    {
        $filters = $request->validate([
            'estado' => ['nullable', Rule::in([...Socio::ESTADOS, 'todos'])],
            'q'      => ['nullable', 'string', 'max:100'],
        ]);

        return $this->success([
            'socios'  => $this->dues->socios($association, $filters)->map(fn ($s) => $this->dues->socioToApi($s))->values(),
            'resumen' => $this->dues->summary($association),
            'sepa'    => $this->sepaSettings($association),
        ]);
    }

    public function storeSocio(SaveSocioRequest $request, Association $association): JsonResponse
    {
        return $this->created(['socio' => $this->dues->socioToApi($this->dues->saveSocio($association, $request->validated()))]);
    }

    public function updateSocio(SaveSocioRequest $request, Association $association, int $socioId): JsonResponse
    {
        $socio = $this->dues->saveSocio($association, $request->validated(), $association->socios()->findOrFail($socioId));

        return $this->success(['socio' => $this->dues->socioToApi($socio)]);
    }

    public function destroySocio(Association $association, int $socioId): JsonResponse
    {
        $association->socios()->findOrFail($socioId)->delete();

        return $this->success(message: 'Socio deleted.');
    }

    // ─── Datos SEPA de la asociación ───────────────────────────────────────

    public function updateSepa(Request $request, Association $association): JsonResponse
    {
        $data = $request->validate([
            'sepa_creditor_id' => ['required', 'string', 'max:35', fn (string $a, mixed $v, Closure $fail) => Sepa::isValidCreditorId($v) ? null : $fail(__('El identificador de acreedor no es válido (p. ej. ES12000G12345678).'))],
            'sepa_iban'        => ['required', 'string', 'max:42', fn (string $a, mixed $v, Closure $fail) => Sepa::isValidIban($v) ? null : $fail(__('El IBAN no es válido. Revisa los dígitos.'))],
            'sepa_bic'         => ['nullable', 'string', 'max:11', fn (string $a, mixed $v, Closure $fail) => $v && ! Sepa::isValidBic($v) ? $fail(__('El BIC no es válido.')) : null],
        ]);

        $association->forceFill([
            'sepa_creditor_id' => Sepa::normalizeIban($data['sepa_creditor_id']),
            'sepa_iban'        => Sepa::normalizeIban($data['sepa_iban']),
            'sepa_bic'         => $data['sepa_bic'] ? strtoupper($data['sepa_bic']) : null,
        ])->save();

        return $this->success(['sepa' => $this->sepaSettings($association)]);
    }

    private function sepaSettings(Association $association): array
    {
        return [
            'creditor_id' => $association->sepa_creditor_id,
            'iban'        => $association->sepa_iban,
            'bic'         => $association->sepa_bic,
            'configurado' => $this->dues->sepaConfigured($association),
        ];
    }

    // ─── Remesas ───────────────────────────────────────────────────────────

    public function remesas(Association $association): JsonResponse
    {
        $remesas = $association->remesas()->with('recibos')->orderByDesc('fecha_cobro')->orderByDesc('id')->get();

        return $this->success([
            'remesas'        => $remesas->map(fn ($r) => $this->dues->remesaToApi($r))->values(),
            'fecha_minima'   => DuesService::earliestCollectionDate()->toDateString(),
            'sepa'           => $this->sepaSettings($association),
        ]);
    }

    public function preview(Request $request, Association $association): JsonResponse
    {
        $data = $this->validateRemesa($request, preview: true);

        return $this->success(['preview' => $this->dues->preview($association, $data['periodicidades'], $data['socio_ids'] ?? null)]);
    }

    public function storeRemesa(Request $request, Association $association): JsonResponse
    {
        $remesa = $this->dues->createRemesa($association, $request->user(), $this->validateRemesa($request));

        return $this->created(['remesa' => $this->dues->remesaToApi($remesa, true)]);
    }

    public function showRemesa(Association $association, int $remesaId): JsonResponse
    {
        return $this->success(['remesa' => $this->dues->remesaToApi($association->remesas()->with('recibos')->findOrFail($remesaId), true)]);
    }

    public function xml(Association $association, int $remesaId, DirectDebitXml $builder): Response
    {
        $remesa = $association->remesas()->with('recibos')->findOrFail($remesaId);
        $filename = 'remesa-'.$remesa->fecha_cobro->format('Y-m-d').'-'.Str::slug($remesa->concepto).'.xml';

        return response($builder->build($association, $remesa), 200, [
            'Content-Type'        => 'application/xml; charset=UTF-8',
            'Content-Disposition' => "attachment; filename=\"{$filename}\"",
        ]);
    }

    public function collect(Request $request, Association $association, int $remesaId): JsonResponse
    {
        $remesa = $this->dues->collect($association->remesas()->findOrFail($remesaId), $request->user());

        return $this->success(['remesa' => $this->dues->remesaToApi($remesa, true)]);
    }

    public function updateReceipt(Request $request, Association $association, int $remesaId, int $receiptId): JsonResponse
    {
        $data = $request->validate([
            'estado' => ['required', Rule::in(['cobrado', 'devuelto'])],
            'motivo' => ['nullable', 'string', 'max:255'],
        ]);
        $remesa = $association->remesas()->findOrFail($remesaId);
        $receipt = $remesa->recibos()->findOrFail($receiptId);

        $remesa = $this->dues->setReceiptStatus($remesa, $receipt, $data['estado'], $data['motivo'] ?? null, $request->user());

        return $this->success(['remesa' => $this->dues->remesaToApi($remesa, true)]);
    }

    public function destroyRemesa(Association $association, int $remesaId): JsonResponse
    {
        $this->dues->delete($association->remesas()->findOrFail($remesaId));

        return $this->success(message: 'Remesa deleted.');
    }

    private function validateRemesa(Request $request, bool $preview = false): array
    {
        return $request->validate([
            'concepto'         => [$preview ? 'nullable' : 'required', 'string', 'max:140'],
            'fecha_cobro'      => [$preview ? 'nullable' : 'required', 'date', 'after_or_equal:'.DuesService::earliestCollectionDate()->toDateString()],
            'periodicidades'   => ['required', 'array', 'min:1'],
            'periodicidades.*' => [Rule::in(array_keys(Socio::PERIODICIDADES))],
            'socio_ids'        => ['nullable', 'array'],
            'socio_ids.*'      => ['integer'],
        ], [
            'fecha_cobro.after_or_equal' => __('El banco necesita al menos 2 días hábiles: elige una fecha a partir del :date.', ['date' => DuesService::earliestCollectionDate()->format('d/m/Y')]),
        ]);
    }
}
