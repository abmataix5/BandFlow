<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Association;
use App\Models\Event;
use App\Models\Member;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * Agenda pública de una asociación: actos y quién va a cada uno.
 *
 * Solo datos del acto y nombres/instrumentos de los músicos convocados. Nada
 * económico (importes, cobros, pagas) ni datos de contacto.
 */
class PublicEventsController extends Controller
{
    /** Días hacia atrás que se muestran en «Anteriores». */
    private const PAST_DAYS = 60;

    public function show(Request $request, string $slug): JsonResponse
    {
        $scope = $request->validate(['scope' => ['nullable', Rule::in(['proximos', 'pasados'])]])['scope'] ?? 'proximos';

        $association = Association::query()
            ->where('public_slug', strtolower(trim($slug)))
            ->where('public_events', true)
            ->firstOrFail();

        $events = $association->events()
            ->with(['members' => fn ($q) => $q->where('event_member.estado', '!=', Event::ESTADO_RECHAZADO), 'members.associationUser.user', 'members.instruments'])
            ->when(
                $scope === 'pasados',
                fn ($q) => $q->where('fecha_hora', '<', now()->startOfDay())->where('fecha_hora', '>=', now()->subDays(self::PAST_DAYS))->orderByDesc('fecha_hora'),
                fn ($q) => $q->where('fecha_hora', '>=', now()->startOfDay())->orderBy('fecha_hora'),
            )
            ->limit(100)
            ->get();

        return $this->success([
            'association' => [
                'name'     => $association->name,
                'logo'     => $association->logo_url,
                'type'     => $association->type,
                'city'     => $association->city ?: $association->location,
            ],
            'events' => $events->map(fn (Event $e) => $this->present($e))->values(),
        ]);
    }

    private function present(Event $event): array
    {
        return [
            'id'          => $event->id,
            'nombre'      => $event->nombre,
            'fecha_hora'  => $event->fecha_hora->toIso8601String(),
            'lugar'       => $event->lugar,
            'tipo'        => $event->tipo,
            'tipo_personalizado' => $event->tipo === Event::TIPO_PERSONALIZADO ? $event->tipo_personalizado : null,
            'uniforme'    => $event->uniforme,
            'uniforme_personalizado' => $event->uniforme === Event::UNIFORME_PERSONALIZADO ? $event->uniforme_personalizado : null,
            'transporte'  => $event->transporte,
            'repertorio'  => $event->repertorio === Event::REPERTORIO_PERSONALIZADO ? $event->repertorio_personalizado : $event->repertorio,
            'descripcion' => $event->descripcion,
            'tags'        => $event->tags ?? [],
            'musicos'     => $event->members->map(function (Member $m) {
                $instrument = $m->instruments->firstWhere('pivot.is_primary', true) ?? $m->instruments->first();

                return [
                    'first_name' => $m->associationUser?->user?->first_name,
                    'last_name'  => $m->associationUser?->user?->last_name,
                    'instrument' => $instrument ? ['name' => $instrument->name, 'family' => $instrument->family] : null,
                    'nota'       => $m->pivot->notas,
                    'conductor'  => (bool) $m->pivot->conductor,
                ];
            })->values(),
        ];
    }
}
