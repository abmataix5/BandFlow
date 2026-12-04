<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Finance\SaveFinanceMovementRequest;
use App\Models\Association;
use App\Models\FinanceMovement;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/** Ingresos y gastos generales de la banda. */
class FinanceMovementController extends Controller
{
    public function index(Request $request, Association $association): JsonResponse
    {
        $filters = $request->validate([
            'year'      => ['nullable', 'integer', 'min:2000', 'max:2100'],
            'tipo'      => ['nullable', Rule::in(FinanceMovement::TIPOS)],
            'categoria' => ['nullable', 'string', 'max:40'],
        ]);

        $movements = $association->financeMovements()
            ->with('creator')
            ->when($filters['year'] ?? null, fn ($q, $year) => $q->whereBetween('fecha', ["{$year}-01-01", "{$year}-12-31"]))
            ->when($filters['tipo'] ?? null, fn ($q, $tipo) => $q->where('tipo', $tipo))
            ->when($filters['categoria'] ?? null, fn ($q, $cat) => $q->where('categoria', $cat))
            ->orderByDesc('fecha')
            ->orderByDesc('id')
            ->get();

        $income = round((float) $movements->where('tipo', FinanceMovement::TIPO_INGRESO)->sum('importe'), 2);
        $expenses = round((float) $movements->where('tipo', FinanceMovement::TIPO_GASTO)->sum('importe'), 2);

        return $this->success([
            'movements'  => $movements->map->toApi()->values(),
            'totales'    => ['ingresos' => $income, 'gastos' => $expenses, 'saldo' => round($income - $expenses, 2)],
            'categorias' => FinanceMovement::CATEGORIAS,
            'metodos'    => FinanceMovement::METODOS,
        ]);
    }

    public function store(SaveFinanceMovementRequest $request, Association $association): JsonResponse
    {
        $movement = $association->financeMovements()->create($request->validated() + ['created_by' => $request->user()->id]);

        return $this->created(['movement' => $movement->load('creator')->toApi()]);
    }

    public function update(SaveFinanceMovementRequest $request, Association $association, int $movementId): JsonResponse
    {
        $movement = $association->financeMovements()->findOrFail($movementId);
        $data = $request->validated();

        // Si cambia el tipo, la categoría tiene que existir para el tipo nuevo.
        $tipo = $data['tipo'] ?? $movement->tipo;
        $categoria = $data['categoria'] ?? $movement->categoria;
        if (! in_array($categoria, FinanceMovement::CATEGORIAS[$tipo], true)) {
            throw ValidationException::withMessages(['categoria' => __('La categoría no corresponde al tipo de movimiento.')]);
        }

        $movement->update($data);

        return $this->success(['movement' => $movement->load('creator')->toApi()]);
    }

    public function destroy(Association $association, int $movementId): JsonResponse
    {
        $association->financeMovements()->findOrFail($movementId)->delete();

        return $this->success(message: 'Movement deleted.');
    }
}
