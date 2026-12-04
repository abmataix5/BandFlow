<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Finance\SavePayoutRequest;
use App\Models\Association;
use App\Models\Payout;
use App\Services\PayoutService;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Str;

class PayoutController extends Controller
{
    public function __construct(private PayoutService $payoutService) {}

    public function index(Association $association): JsonResponse
    {
        $payouts = $this->payoutService->list($association)->map(fn (Payout $payout) => [
            'id'              => $payout->id,
            'nombre'          => $payout->nombre,
            'estado'          => $payout->estado,
            'actos'           => $payout->events_count,
            'importe'         => round((float) $payout->events_sum_importe, 2),
            'a_musicos'       => round((float) $payout->lines_sum_total, 2),
            'beneficio_banda' => round((float) $payout->events_sum_beneficio_banda, 2),
            'pagada_at'       => $payout->pagada_at?->toIso8601String(),
            'created_at'      => $payout->created_at->toIso8601String(),
        ]);

        return $this->success(['payouts' => $payouts]);
    }

    /** Actos de calle que todavía no están en ninguna paga (o en ?payout=id). */
    public function availableEvents(Request $request, Association $association): JsonResponse
    {
        $editing = $request->integer('payout')
            ? $association->payouts()->findOrFail($request->integer('payout'))
            : null;

        return $this->success(['events' => $this->payoutService->availableEvents($association, $editing)]);
    }

    public function store(SavePayoutRequest $request, Association $association): JsonResponse
    {
        $payout = $this->payoutService->create($association, $request->validated(), $request->user());

        return $this->created(['payout' => $this->payoutService->report($payout)]);
    }

    public function show(Association $association, int $payoutId): JsonResponse
    {
        return $this->success(['payout' => $this->payoutService->report($this->find($association, $payoutId))]);
    }

    public function update(SavePayoutRequest $request, Association $association, int $payoutId): JsonResponse
    {
        $payout = $this->payoutService->update($this->find($association, $payoutId), $request->validated());

        return $this->success(['payout' => $this->payoutService->report($payout)]);
    }

    public function recalculate(Association $association, int $payoutId): JsonResponse
    {
        $payout = $this->payoutService->recalculate($this->find($association, $payoutId));

        return $this->success(['payout' => $this->payoutService->report($payout)]);
    }

    public function markPaid(Association $association, int $payoutId): JsonResponse
    {
        $payout = $this->payoutService->markPaid($this->find($association, $payoutId));

        return $this->success(['payout' => $this->payoutService->report($payout)]);
    }

    public function reopen(Association $association, int $payoutId): JsonResponse
    {
        $payout = $this->payoutService->reopen($this->find($association, $payoutId));

        return $this->success(['payout' => $this->payoutService->report($payout)]);
    }

    /** Marca si a un músico ya se le ha entregado su parte. */
    public function memberPaid(Request $request, Association $association, int $payoutId, int $memberId): JsonResponse
    {
        $validated = $request->validate(['pagado' => ['required', 'boolean']]);
        $payout = $this->find($association, $payoutId);

        $this->payoutService->setMemberPaid($payout, $memberId, (bool) $validated['pagado']);

        return $this->success(['payout' => $this->payoutService->report($payout->fresh())]);
    }

    /** Marca a todos los músicos como pagados (o los desmarca). */
    public function allMembersPaid(Request $request, Association $association, int $payoutId): JsonResponse
    {
        $validated = $request->validate(['pagado' => ['required', 'boolean']]);
        $payout = $this->find($association, $payoutId);

        $this->payoutService->setAllMembersPaid($payout, (bool) $validated['pagado']);

        return $this->success(['payout' => $this->payoutService->report($payout->fresh())]);
    }

    public function destroy(Association $association, int $payoutId): JsonResponse
    {
        $this->payoutService->delete($this->find($association, $payoutId));

        return $this->success(message: 'Payout deleted.');
    }

    /**
     * PDF: una hoja de resumen y una hoja por músico. Con ?member=ID, solo la
     * hoja de ese músico (para enviársela).
     */
    public function pdf(Request $request, Association $association, int $payoutId): Response
    {
        $report = $this->payoutService->report($this->find($association, $payoutId));
        $memberId = $request->integer('member');
        $filename = 'paga-'.Str::slug($report['nombre']);

        if ($memberId) {
            $report['musicos'] = $report['musicos']->where('member_id', $memberId)->values();
            abort_if($report['musicos']->isEmpty(), 404);
            $filename .= '-'.Str::slug($report['musicos'][0]['nombre']);
        }

        $pdf = Pdf::loadView('pdf.payout', [
            'association' => $association,
            'payout'      => $report,
            'onlyMember'  => (bool) $memberId,
        ])->setPaper('a4');

        return $pdf->download($filename.'.pdf');
    }

    private function find(Association $association, int $payoutId): Payout
    {
        return $association->payouts()->findOrFail($payoutId);
    }
}
