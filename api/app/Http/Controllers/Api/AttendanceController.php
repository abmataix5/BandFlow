<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Association;
use App\Models\Event;
use App\Services\AttendanceService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Rule;

class AttendanceController extends Controller
{
    public function __construct(private AttendanceService $attendance) {}

    /** Código QR del acto: GET lo crea si no existe; POST lo cambia (invalida el anterior). */
    public function code(Request $request, Association $association, int $eventId): JsonResponse
    {
        $event = $association->events()->findOrFail($eventId);

        return $this->success(['checkin' => $this->attendance->checkinCode($event, $request->isMethod('post'))]);
    }

    /** El músico ficha al escanear el QR. */
    public function checkIn(Request $request, string $token): JsonResponse
    {
        return $this->success($this->attendance->checkIn($request->user(), $token));
    }

    public function stats(Request $request, Association $association): JsonResponse
    {
        $filters = $request->validate([
            'desde' => ['nullable', 'date'],
            'hasta' => ['nullable', 'date', 'after_or_equal:desde'],
            'tipo'  => ['nullable', Rule::in(Event::TIPOS)],
        ]);

        $from = isset($filters['desde']) ? Carbon::parse($filters['desde'])->startOfDay() : now()->subMonths(3)->startOfDay();
        $to = isset($filters['hasta']) ? Carbon::parse($filters['hasta'])->endOfDay() : now();

        return $this->success(['stats' => $this->attendance->stats($association, $from, $to, $filters['tipo'] ?? null)]);
    }
}
