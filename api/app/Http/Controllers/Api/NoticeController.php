<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Association;
use App\Models\Notice;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Avisos para la dirección (bajas en actos…), mostrados en la campana del panel. */
class NoticeController extends Controller
{
    public function index(Request $request, Association $association): JsonResponse
    {
        $open = $request->boolean('all') === false;

        $notices = $association->notices()
            ->when($open, fn ($q) => $q->open())
            ->with(['event', 'member.associationUser.user', 'member.instruments'])
            ->latest()
            ->limit(50)
            ->get()
            ->map(fn (Notice $n) => $this->present($n));

        return $this->success(['notices' => $notices]);
    }

    public function resolve(Request $request, Association $association, int $noticeId): JsonResponse
    {
        $notice = $association->notices()->findOrFail($noticeId);
        $notice->update(['resolved_at' => now(), 'resolved_by' => $request->user()->id]);

        return $this->success(['notice' => $this->present($notice->fresh(['event', 'member.associationUser.user', 'member.instruments']))]);
    }

    private function present(Notice $notice): array
    {
        $instrument = $notice->member?->instruments->firstWhere('pivot.is_primary', true) ?? $notice->member?->instruments->first();

        return [
            'id'          => $notice->id,
            'type'        => $notice->type,
            'message'     => $notice->message,
            'created_at'  => $notice->created_at->toIso8601String(),
            'resolved_at' => $notice->resolved_at?->toIso8601String(),
            'event'       => $notice->event ? [
                'id'         => $notice->event->id,
                'nombre'     => $notice->event->nombre,
                'fecha_hora' => $notice->event->fecha_hora->toIso8601String(),
                'tipo'       => $notice->event->tipo,
            ] : null,
            'member'      => $notice->member ? [
                'id'          => $notice->member->id,
                'name'        => $notice->member->associationUser?->user?->name,
                'instrumento' => $instrument?->name,
            ] : null,
        ];
    }
}
