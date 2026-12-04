<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\MemberResource;
use App\Models\Association;
use App\Models\Event;
use App\Services\MyBandService;
use App\Services\PayoutService;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/**
 * Área del músico: lo que ve cualquier miembro sobre sí mismo.
 */
class MyBandController extends Controller
{
    public function __construct(
        private MyBandService $myBand,
        private PayoutService $payouts,
    ) {}

    public function home(Request $request, Association $association): JsonResponse
    {
        $member = $this->myBand->memberFor($association, $request->user());

        return $this->success([
            'member' => new MemberResource($member),
            'home'   => $this->myBand->home($association, $member),
        ]);
    }

    public function events(Request $request, Association $association): JsonResponse
    {
        $scope = $request->validate(['scope' => ['nullable', Rule::in(['proximos', 'pasados'])]])['scope'] ?? 'proximos';
        $member = $this->myBand->memberFor($association, $request->user());

        return $this->success(['events' => $this->myBand->events($member, $scope)]);
    }

    public function event(Request $request, Association $association, int $eventId): JsonResponse
    {
        $member = $this->myBand->memberFor($association, $request->user());

        return $this->success(['event' => $this->myBand->event($association, $member, $eventId)]);
    }

    public function respond(Request $request, Association $association, int $eventId): JsonResponse
    {
        $validated = $request->validate([
            'estado' => ['required', Rule::in([Event::ESTADO_CONFIRMADO, Event::ESTADO_RECHAZADO, Event::ESTADO_PENDIENTE])],
            'motivo' => ['nullable', 'string', 'max:500'],
        ]);
        $member = $this->myBand->memberFor($association, $request->user());

        return $this->success([
            'event' => $this->myBand->respond($association, $member, $eventId, $validated['estado'], $validated['motivo'] ?? null),
        ]);
    }

    public function payouts(Request $request, Association $association): JsonResponse
    {
        $member = $this->myBand->memberFor($association, $request->user());

        return $this->success(['payouts' => $this->myBand->payouts($association, $member)]);
    }

    /** Mi hoja de la paga en PDF. */
    public function payoutPdf(Request $request, Association $association, int $payoutId): Response
    {
        $member = $this->myBand->memberFor($association, $request->user());
        $report = $this->payouts->report($association->payouts()->findOrFail($payoutId));
        $report['musicos'] = $report['musicos']->where('member_id', $member->id)->values();
        abort_if($report['musicos']->isEmpty(), 404);

        return Pdf::loadView('pdf.payout', ['association' => $association, 'payout' => $report, 'onlyMember' => true])
            ->setPaper('a4')
            ->download('paga-'.Str::slug($report['nombre']).'-'.Str::slug($report['musicos'][0]['nombre']).'.pdf');
    }

    public function profile(Request $request, Association $association): JsonResponse
    {
        $member = $this->myBand->memberFor($association, $request->user());

        return $this->success([
            'member'  => new MemberResource($member),
            'profile' => $this->myBand->profile($association, $member),
        ]);
    }
}
