<?php

namespace App\Services;

use App\Models\Association;
use App\Models\FinanceMovement;
use App\Models\Remesa;
use App\Models\RemesaRecibo;
use App\Models\Socio;
use App\Models\User;
use App\Services\Sepa\Sepa;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Cuotas de socios y remesas SEPA: qué recibos entran en una remesa, la
 * remesa en sí, su cobro (ingreso en tesorería) y las devoluciones.
 */
class DuesService
{
    public function saveSocio(Association $association, array $data, ?Socio $socio = null): Socio
    {
        if (array_key_exists('iban', $data)) {
            $data['iban'] = $data['iban'] ? Sepa::normalizeIban($data['iban']) : null;
        }
        if (array_key_exists('bic', $data)) {
            $data['bic'] = $data['bic'] ? strtoupper(trim($data['bic'])) : null;
        }
        if (($data['estado'] ?? null) === 'baja' && $socio?->estado !== 'baja') {
            $data['fecha_baja'] ??= now()->toDateString();
        }
        if (($data['estado'] ?? null) === 'activo') {
            $data['fecha_baja'] = null;
        }

        return DB::transaction(function () use ($association, $data, $socio) {
            if (! $socio) {
                $data['numero_socio'] ??= (int) $association->socios()->max('numero_socio') + 1;
                $data['fecha_alta'] ??= now()->toDateString();
                $socio = $association->socios()->create($data);
            } else {
                $socio->update($data);
            }

            // Referencia única de mandato si no la trae (p. ej. FB0001-000123).
            if (! $socio->mandato_ref) {
                $socio->update([
                    'mandato_ref'   => sprintf('FB%04d-%06d', $association->id, $socio->id),
                    'mandato_fecha' => $socio->mandato_fecha ?? $socio->fecha_alta ?? now(),
                ]);
            }

            return $socio;
        });
    }

    public function summary(Association $association): array
    {
        $active = $association->socios()->where('estado', 'activo')->get();
        $direct = $active->where('forma_pago', 'domiciliacion');

        return [
            'activos'             => $active->count(),
            'bajas'               => $association->socios()->where('estado', 'baja')->count(),
            'cuota_anual'         => round($active->sum(fn (Socio $s) => $s->annualAmount()), 2),
            'domiciliados'        => $direct->count(),
            'sin_iban_valido'     => $direct->reject(fn (Socio $s) => Sepa::isValidIban($s->iban))->count(),
            'sepa_configurado'    => $this->sepaConfigured($association),
        ];
    }

    public function sepaConfigured(Association $association): bool
    {
        return Sepa::isValidCreditorId($association->sepa_creditor_id) && Sepa::isValidIban($association->sepa_iban);
    }

    /**
     * Socios que entrarían en la remesa y los que no (con el motivo).
     *
     * @param  list<string>  $periodicities
     * @param  list<int>|null  $socioIds
     */
    public function preview(Association $association, array $periodicities, ?array $socioIds = null): array
    {
        $socios = $association->socios()
            ->where('estado', 'activo')
            ->where('forma_pago', 'domiciliacion')
            ->whereIn('periodicidad', $periodicities)
            ->when($socioIds, fn ($q) => $q->whereIn('id', $socioIds))
            ->orderBy('apellidos')->orderBy('nombre')
            ->get();

        [$included, $excluded] = $socios->partition(fn (Socio $s) => $this->exclusionReason($s) === null);

        return [
            'incluidos' => $included->map(fn (Socio $s) => [
                'socio_id' => $s->id,
                'nombre'   => $s->fullName(),
                'importe'  => (float) $s->cuota,
                'iban'     => Sepa::maskIban($s->iban),
            ])->values()->all(),
            'excluidos' => $excluded->map(fn (Socio $s) => [
                'socio_id' => $s->id,
                'nombre'   => $s->fullName(),
                'motivo'   => $this->exclusionReason($s),
            ])->values()->all(),
            'num'       => $included->count(),
            'total'     => round((float) $included->sum('cuota'), 2),
        ];
    }

    private function exclusionReason(Socio $socio): ?string
    {
        return match (true) {
            ! $socio->iban                       => 'sin_iban',
            ! Sepa::isValidIban($socio->iban)    => 'iban_invalido',
            (float) $socio->cuota <= 0           => 'sin_cuota',
            default                              => null,
        };
    }

    public function createRemesa(Association $association, User $user, array $data): Remesa
    {
        if (! $this->sepaConfigured($association)) {
            throw ValidationException::withMessages(['sepa' => __('Configura antes el identificador de acreedor SEPA y el IBAN de la asociación.')]);
        }

        $preview = $this->preview($association, $data['periodicidades'], $data['socio_ids'] ?? null);
        if ($preview['num'] === 0) {
            throw ValidationException::withMessages(['socios' => __('No hay ningún socio domiciliado con IBAN válido para esta remesa.')]);
        }

        return DB::transaction(function () use ($association, $user, $data, $preview) {
            $remesa = $association->remesas()->create([
                'concepto'    => $data['concepto'],
                'fecha_cobro' => $data['fecha_cobro'],
                'estado'      => Remesa::ESTADO_GENERADA,
                'num_recibos' => $preview['num'],
                'total'       => $preview['total'],
                'msg_id'      => 'FB'.now()->format('YmdHis').Str::upper(Str::random(6)),
                'created_by'  => $user->id,
            ]);

            // Primer cobro de un mandato = FRST; los siguientes, RCUR.
            $socios = $association->socios()->whereIn('id', array_column($preview['incluidos'], 'socio_id'))->get();
            $alreadyCharged = RemesaRecibo::whereIn('socio_id', $socios->pluck('id'))
                ->where('estado', '!=', 'devuelto')
                ->pluck('socio_id')
                ->flip();

            foreach ($socios as $index => $socio) {
                $remesa->recibos()->create([
                    'socio_id'      => $socio->id,
                    'nombre'        => $socio->fullName(),
                    'iban'          => Sepa::normalizeIban($socio->iban),
                    'bic'           => $socio->bic,
                    'mandato_ref'   => $socio->mandato_ref,
                    'mandato_fecha' => $socio->mandato_fecha ?? $socio->fecha_alta ?? now(),
                    'importe'       => $socio->cuota,
                    'secuencia'     => $alreadyCharged->has($socio->id) ? 'RCUR' : 'FRST',
                    'end_to_end_id' => Str::limit("{$remesa->msg_id}-".($index + 1), 35, ''),
                    'estado'        => 'pendiente',
                ]);
            }

            return $remesa->load('recibos');
        });
    }

    /** El banco ha cobrado la remesa: recibos cobrados e ingreso en tesorería. */
    public function collect(Remesa $remesa, User $user): Remesa
    {
        return DB::transaction(function () use ($remesa, $user) {
            $remesa->recibos()->where('estado', 'pendiente')->update(['estado' => 'cobrado']);
            $remesa->update(['estado' => Remesa::ESTADO_COBRADA]);
            $this->syncMovement($remesa->fresh('recibos'), $user);

            return $remesa->fresh('recibos');
        });
    }

    /** Marca un recibo como devuelto (o lo vuelve a dar por cobrado). */
    public function setReceiptStatus(Remesa $remesa, RemesaRecibo $receipt, string $status, ?string $reason, User $user): Remesa
    {
        if ($status === 'cobrado' && $remesa->estado !== Remesa::ESTADO_COBRADA) {
            $status = 'pendiente';
        }

        $receipt->update(['estado' => $status, 'motivo_devolucion' => $status === 'devuelto' ? $reason : null]);

        if ($remesa->estado === Remesa::ESTADO_COBRADA) {
            $this->syncMovement($remesa->fresh('recibos'), $user);
        }

        return $remesa->fresh('recibos');
    }

    public function delete(Remesa $remesa): void
    {
        if ($remesa->estado === Remesa::ESTADO_COBRADA) {
            throw ValidationException::withMessages(['remesa' => __('Una remesa cobrada no se puede borrar: marca las devoluciones en sus recibos.')]);
        }

        $remesa->delete();
    }

    /** El ingreso en tesorería refleja siempre lo realmente cobrado (sin devoluciones). */
    private function syncMovement(Remesa $remesa, User $user): void
    {
        $collected = round((float) $remesa->recibos->where('estado', 'cobrado')->sum('importe'), 2);
        $movement = $remesa->financeMovement;

        if ($collected <= 0) {
            $movement?->delete();
            $remesa->update(['finance_movement_id' => null]);

            return;
        }

        $data = [
            'tipo'      => FinanceMovement::TIPO_INGRESO,
            'categoria' => 'cuotas_socios',
            'concepto'  => Str::limit("Remesa: {$remesa->concepto}", 160, ''),
            'importe'   => $collected,
            'fecha'     => $remesa->fecha_cobro,
            'metodo'    => 'transferencia',
            'notas'     => sprintf('%d recibos cobrados, %d devueltos', $remesa->recibos->where('estado', 'cobrado')->count(), $remesa->recibos->where('estado', 'devuelto')->count()),
        ];

        if ($movement) {
            $movement->update($data);
        } else {
            $movement = $remesa->association->financeMovements()->create($data + ['created_by' => $user->id]);
            $remesa->update(['finance_movement_id' => $movement->id]);
        }
    }

    public function socioToApi(Socio $s): array
    {
        return [
            'id'            => $s->id,
            'numero_socio'  => $s->numero_socio,
            'nombre'        => $s->nombre,
            'apellidos'     => $s->apellidos,
            'nombre_completo' => $s->fullName(),
            'dni'           => $s->dni,
            'email'         => $s->email,
            'telefono'      => $s->telefono,
            'direccion'     => $s->direccion,
            'iban'          => $s->iban,
            'iban_valido'   => $s->iban ? Sepa::isValidIban($s->iban) : null,
            'bic'           => $s->bic,
            'cuota'         => (float) $s->cuota,
            'cuota_anual'   => $s->annualAmount(),
            'periodicidad'  => $s->periodicidad,
            'forma_pago'    => $s->forma_pago,
            'estado'        => $s->estado,
            'fecha_alta'    => $s->fecha_alta?->toDateString(),
            'fecha_baja'    => $s->fecha_baja?->toDateString(),
            'mandato_ref'   => $s->mandato_ref,
            'mandato_fecha' => $s->mandato_fecha?->toDateString(),
            'member_id'     => $s->member_id,
            'notas'         => $s->notas,
        ];
    }

    public function remesaToApi(Remesa $r, bool $withReceipts = false): array
    {
        $receipts = $r->relationLoaded('recibos') ? $r->recibos : collect();

        return [
            'id'           => $r->id,
            'concepto'     => $r->concepto,
            'fecha_cobro'  => $r->fecha_cobro->toDateString(),
            'estado'       => $r->estado,
            'num_recibos'  => $r->num_recibos,
            'total'        => (float) $r->total,
            'cobrado'      => round((float) $receipts->where('estado', 'cobrado')->sum('importe'), 2),
            'devueltos'    => $receipts->where('estado', 'devuelto')->count(),
            'created_at'   => $r->created_at?->toIso8601String(),
            'recibos'      => $withReceipts ? $receipts->map(fn (RemesaRecibo $x) => [
                'id'                => $x->id,
                'socio_id'          => $x->socio_id,
                'nombre'            => $x->nombre,
                'iban'              => Sepa::maskIban($x->iban),
                'importe'           => (float) $x->importe,
                'secuencia'         => $x->secuencia,
                'estado'            => $x->estado,
                'motivo_devolucion' => $x->motivo_devolucion,
            ])->values()->all() : [],
        ];
    }

    /** Fecha mínima de cobro: los bancos piden al menos 2 días hábiles. */
    public static function earliestCollectionDate(): Carbon
    {
        $date = now()->startOfDay();
        $added = 0;
        while ($added < 2) {
            $date->addDay();
            if (! $date->isWeekend()) {
                $added++;
            }
        }

        return $date;
    }

    /** @return Collection<int, Socio> */
    public function socios(Association $association, array $filters): Collection
    {
        $term = trim((string) ($filters['q'] ?? ''));

        return $association->socios()
            ->when($filters['estado'] ?? 'activo', fn ($q, $e) => $e === 'todos' ? $q : $q->where('estado', $e))
            ->when($term !== '', fn ($q) => $q->where(fn ($q) => $q
                ->where('nombre', 'like', "%{$term}%")
                ->orWhere('apellidos', 'like', "%{$term}%")
                ->orWhere('dni', 'like', "%{$term}%")
                ->orWhere('numero_socio', $term)))
            ->orderBy('numero_socio')
            ->get();
    }
}
