<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Association;
use App\Services\FinanceService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class FinanceController extends Controller
{
    public function __construct(private FinanceService $financeService) {}

    /** Balance del año: actos, otros ingresos, gastos y pendientes. */
    public function overview(Request $request, Association $association): JsonResponse
    {
        $validated = $request->validate(['year' => ['nullable', 'integer', 'min:2000', 'max:2100']]);

        return $this->success([
            'overview' => $this->financeService->overview($association, isset($validated['year']) ? (int) $validated['year'] : null),
        ]);
    }

    /** Resumen de cobros de los actos de calle, opcionalmente de un año. */
    public function summary(Request $request, Association $association): JsonResponse
    {
        $validated = $request->validate(['year' => ['nullable', 'integer', 'min:2000', 'max:2100']]);

        return $this->success([
            'summary' => $this->financeService->summary($association, isset($validated['year']) ? (int) $validated['year'] : null),
        ]);
    }
}
