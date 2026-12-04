<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Contracting\SaveClientRequest;
use App\Http\Requests\Contracting\SaveQuoteRequest;
use App\Http\Resources\EventResource;
use App\Models\Association;
use App\Models\Client;
use App\Models\Quote;
use App\Services\QuoteService;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\Response;

/** Contratación de actuaciones: clientes y presupuestos/contratos. */
class ContractingController extends Controller
{
    public function __construct(private QuoteService $quotes) {}

    // ─── Clientes ──────────────────────────────────────────────────────────

    public function clients(Association $association): JsonResponse
    {
        $clients = $association->clients()
            ->withCount(['quotes as num_presupuestos', 'quotes as num_aceptados' => fn ($q) => $q->where('estado', Quote::ESTADO_ACEPTADO)])
            ->withSum(['quotes as total_aceptado' => fn ($q) => $q->where('estado', Quote::ESTADO_ACEPTADO)], 'total')
            ->orderBy('nombre')
            ->get();

        return $this->success([
            'clients' => $clients->map(fn (Client $c) => $c->only(['id', 'nombre', 'tipo', 'nif', 'contacto', 'email', 'telefono', 'direccion', 'notas', 'num_presupuestos', 'num_aceptados']) + [
                'total_aceptado' => round((float) $c->total_aceptado, 2),
            ])->values(),
            'tipos' => Client::TIPOS,
        ]);
    }

    public function showClient(Association $association, int $clientId): JsonResponse
    {
        $client = $association->clients()->findOrFail($clientId);

        return $this->success(['client' => $client->only(['id', 'nombre', 'tipo', 'nif', 'contacto', 'email', 'telefono', 'direccion', 'notas']) + $this->quotes->clientHistory($client)]);
    }

    public function storeClient(SaveClientRequest $request, Association $association): JsonResponse
    {
        return $this->created(['client' => $association->clients()->create($request->validated())]);
    }

    public function updateClient(SaveClientRequest $request, Association $association, int $clientId): JsonResponse
    {
        $client = $association->clients()->findOrFail($clientId);
        $client->update($request->validated());

        return $this->success(['client' => $client]);
    }

    public function destroyClient(Association $association, int $clientId): JsonResponse
    {
        $association->clients()->findOrFail($clientId)->delete();

        return $this->success(message: 'Client deleted.');
    }

    // ─── Presupuestos ──────────────────────────────────────────────────────

    public function index(Request $request, Association $association): JsonResponse
    {
        $filters = $request->validate([
            'estado'    => ['nullable', Rule::in(Quote::ESTADOS)],
            'client_id' => ['nullable', 'integer'],
            'year'      => ['nullable', 'integer', 'min:2000', 'max:2100'],
        ]);

        $all = $association->quotes()->with(['client', 'event'])
            ->when($filters['year'] ?? null, fn ($q, $y) => $q->where('numero', 'like', "{$y}-%"))
            ->orderByDesc('created_at')->orderByDesc('id')
            ->get();

        $sent = $all->where('estado', Quote::ESTADO_ENVIADO);
        $answered = $all->whereIn('estado', [Quote::ESTADO_ACEPTADO, Quote::ESTADO_RECHAZADO]);
        $accepted = $all->where('estado', Quote::ESTADO_ACEPTADO);

        $list = $all
            ->when($filters['estado'] ?? null, fn ($c, $e) => $c->where('estado', $e))
            ->when($filters['client_id'] ?? null, fn ($c, $id) => $c->where('client_id', (int) $id));

        return $this->success([
            'quotes'  => $list->map(fn ($q) => $this->quotes->toApi($q))->values(),
            'resumen' => [
                'pendientes'         => $sent->count(),
                'importe_pendiente'  => round((float) $sent->sum('total'), 2),
                'aceptados'          => $accepted->count(),
                'importe_aceptado'   => round((float) $accepted->sum('total'), 2),
                'tasa_aceptacion'    => $answered->count() ? (int) round($accepted->count() / $answered->count() * 100) : null,
            ],
        ]);
    }

    public function show(Association $association, int $quoteId): JsonResponse
    {
        $quote = $association->quotes()->with(['client', 'event'])->findOrFail($quoteId);

        return $this->success(['quote' => $this->quotes->toApi($quote)]);
    }

    public function defaults(Association $association): JsonResponse
    {
        return $this->success([
            'numero'      => $this->quotes->nextNumber($association),
            'condiciones' => QuoteService::DEFAULT_CONDITIONS,
        ]);
    }

    public function store(SaveQuoteRequest $request, Association $association): JsonResponse
    {
        $quote = $this->quotes->save($association, $request->validated());

        return $this->created(['quote' => $this->quotes->toApi($quote->load(['client', 'event']))]);
    }

    public function update(SaveQuoteRequest $request, Association $association, int $quoteId): JsonResponse
    {
        $quote = $this->quotes->save($association, $request->validated(), $association->quotes()->findOrFail($quoteId));

        return $this->success(['quote' => $this->quotes->toApi($quote->load(['client', 'event']))]);
    }

    public function destroy(Association $association, int $quoteId): JsonResponse
    {
        $association->quotes()->findOrFail($quoteId)->delete();

        return $this->success(message: 'Quote deleted.');
    }

    public function status(Request $request, Association $association, int $quoteId): JsonResponse
    {
        $data = $request->validate(['estado' => ['required', Rule::in(Quote::ESTADOS)]]);
        $quote = $this->quotes->setStatus($association->quotes()->findOrFail($quoteId), $data['estado']);

        return $this->success(['quote' => $this->quotes->toApi($quote->load(['client', 'event']))]);
    }

    public function convert(Association $association, int $quoteId): JsonResponse
    {
        $quote = $association->quotes()->with(['client', 'event'])->findOrFail($quoteId);
        $event = $this->quotes->convertToEvent($association, $quote);

        return $this->success([
            'quote' => $this->quotes->toApi($quote->fresh(['client', 'event'])),
            'event' => new EventResource($event),
        ]);
    }

    /** PDF: ?modo=contrato para el contrato con cláusulas y firmas. */
    public function pdf(Request $request, Association $association, int $quoteId): Response
    {
        $quote = $association->quotes()->with('client')->findOrFail($quoteId);
        $mode = $request->query('modo') === 'contrato' ? 'contrato' : 'presupuesto';

        return Pdf::loadView('pdf.quote', compact('association', 'quote', 'mode'))
            ->setPaper('a4')
            ->download(($mode === 'contrato' ? 'contrato' : 'presupuesto').'-'.$quote->numero.'-'.Str::slug($quote->titulo).'.pdf');
    }
}
