<?php

namespace App\Services;

use App\Models\Association;
use App\Models\Client;
use App\Models\Event;
use App\Models\Quote;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Presupuestos de actuaciones: numeración, totales, estados y conversión en
 * acto cuando el cliente acepta.
 */
class QuoteService
{
    public const DEFAULT_CONDITIONS = "1. El importe incluye la actuación de la banda con la plantilla indicada.\n"
        ."2. El pago se realizará mediante transferencia bancaria en los 15 días siguientes a la actuación, salvo que se acuerde otra forma.\n"
        ."3. Si el acto se anula con menos de 7 días de antelación, se abonará el 50 % del importe.\n"
        ."4. En caso de lluvia u otra causa de fuerza mayor, ambas partes acordarán una nueva fecha o la anulación sin coste.";

    public function __construct(private EventService $events) {}

    /** Siguiente número del año: 2026-001, 2026-002… */
    public function nextNumber(Association $association, ?int $year = null): string
    {
        $year ??= (int) now()->format('Y');
        $last = $association->quotes()->where('numero', 'like', "{$year}-%")->pluck('numero')
            ->map(fn ($n) => (int) substr($n, 5))
            ->max() ?? 0;

        return sprintf('%d-%03d', $year, $last + 1);
    }

    /**
     * @param  list<array{concepto: string, cantidad: numeric, precio: numeric}>  $lines
     * @return array{lineas: list<array<string, mixed>>, subtotal: float, total: float}
     */
    public function totals(array $lines, float $vatPct): array
    {
        $lines = array_values(array_map(fn ($l) => [
            'concepto' => trim((string) $l['concepto']),
            'cantidad' => round((float) $l['cantidad'], 2),
            'precio'   => round((float) $l['precio'], 2),
            'importe'  => round((float) $l['cantidad'] * (float) $l['precio'], 2),
        ], $lines));

        $subtotal = round(array_sum(array_column($lines, 'importe')), 2);

        return ['lineas' => $lines, 'subtotal' => $subtotal, 'total' => round($subtotal * (1 + $vatPct / 100), 2)];
    }

    public function save(Association $association, array $data, ?Quote $quote = null): Quote
    {
        if (array_key_exists('client_id', $data) && $data['client_id'] && ! $association->clients()->whereKey($data['client_id'])->exists()) {
            throw ValidationException::withMessages(['client_id' => __('El cliente no existe.')]);
        }

        if ($quote?->estado === Quote::ESTADO_ACEPTADO && $quote->event_id && isset($data['lineas'])) {
            throw ValidationException::withMessages(['lineas' => __('El presupuesto ya está aceptado y convertido en acto: no se pueden cambiar sus importes.')]);
        }

        $lines = $data['lineas'] ?? $quote?->lineas ?? [];
        $vat = (float) ($data['iva_pct'] ?? $quote?->iva_pct ?? 0);
        $data = array_merge($data, $this->totals($lines, $vat));

        if (! $quote) {
            $data['numero'] = $this->nextNumber($association);
            $data['estado'] = Quote::ESTADO_BORRADOR;
            $data['condiciones'] ??= self::DEFAULT_CONDITIONS;
            $data['valido_hasta'] ??= now()->addDays(30)->toDateString();

            return $association->quotes()->create($data);
        }

        $quote->update($data);

        return $quote;
    }

    public function setStatus(Quote $quote, string $status): Quote
    {
        $quote->update([
            'estado'        => $status,
            'enviado_at'    => $status === Quote::ESTADO_ENVIADO ? ($quote->enviado_at ?? now()) : $quote->enviado_at,
            'respondido_at' => in_array($status, [Quote::ESTADO_ACEPTADO, Quote::ESTADO_RECHAZADO], true) ? now() : null,
        ]);

        return $quote;
    }

    /** Acepta el presupuesto y crea el acto con su fecha, lugar e importe. */
    public function convertToEvent(Association $association, Quote $quote): Event
    {
        if ($quote->event_id && $quote->event) {
            throw ValidationException::withMessages(['quote' => __('Este presupuesto ya tiene un acto creado.')]);
        }
        if (! $quote->fecha_evento) {
            throw ValidationException::withMessages(['fecha_evento' => __('Indica la fecha y hora de la actuación antes de crear el acto.')]);
        }

        return DB::transaction(function () use ($association, $quote) {
            $event = $this->events->create($association, [
                'nombre'         => $quote->titulo,
                'fecha_hora'     => $quote->fecha_evento,
                'lugar'          => $quote->lugar,
                'tipo'           => in_array($quote->tipo_evento, Event::TIPOS, true) ? $quote->tipo_evento : Event::TIPO_CALLE,
                'numero_musicos' => $quote->num_musicos,
                'descripcion'    => trim(($quote->client ? "Cliente: {$quote->client->nombre}" : '')."\nPresupuesto {$quote->numero}"),
            ]);

            // El importe acordado queda como cobro previsto del acto (tesorería).
            $event->update(['importe_cobrado' => $quote->total, 'nota_cobro' => "Presupuesto {$quote->numero}"]);

            $quote->update(['event_id' => $event->id]);
            $this->setStatus($quote, Quote::ESTADO_ACEPTADO);

            return $event;
        });
    }

    public function toApi(Quote $quote): array
    {
        return [
            'id'            => $quote->id,
            'numero'        => $quote->numero,
            'titulo'        => $quote->titulo,
            'client_id'     => $quote->client_id,
            'cliente'       => $quote->client ? ['id' => $quote->client->id, 'nombre' => $quote->client->nombre] : null,
            'fecha_evento'  => $quote->fecha_evento?->format('Y-m-d\TH:i'),
            'lugar'         => $quote->lugar,
            'tipo_evento'   => $quote->tipo_evento,
            'num_musicos'   => $quote->num_musicos,
            'lineas'        => $quote->lineas ?? [],
            'iva_pct'       => (float) $quote->iva_pct,
            'subtotal'      => (float) $quote->subtotal,
            'total'         => (float) $quote->total,
            'condiciones'   => $quote->condiciones,
            'notas'         => $quote->notas,
            'estado'        => $quote->estado,
            'valido_hasta'  => $quote->valido_hasta?->toDateString(),
            'caducado'      => $quote->estado === Quote::ESTADO_ENVIADO && $quote->valido_hasta?->isPast(),
            'event_id'      => $quote->event_id,
            'evento'        => $quote->event ? ['id' => $quote->event->id, 'tipo' => $quote->event->tipo, 'fecha_hora' => $quote->event->fecha_hora->toIso8601String()] : null,
            'enviado_at'    => $quote->enviado_at?->toIso8601String(),
            'respondido_at' => $quote->respondido_at?->toIso8601String(),
            'created_at'    => $quote->created_at?->toIso8601String(),
        ];
    }

    /** Historial y totales de un cliente. */
    public function clientHistory(Client $client): array
    {
        $quotes = $client->quotes()->with(['client', 'event'])->orderByDesc('created_at')->get();
        $accepted = $quotes->where('estado', Quote::ESTADO_ACEPTADO);

        return [
            'presupuestos'     => $quotes->map(fn ($q) => $this->toApi($q))->values(),
            'total_aceptado'   => round((float) $accepted->sum('total'), 2),
            'num_aceptados'    => $accepted->count(),
            'ultimo_importe'   => $accepted->first() ? (float) $accepted->first()->total : null,
            'ultimo_acto'      => $accepted->first()?->fecha_evento?->toDateString(),
        ];
    }
}
