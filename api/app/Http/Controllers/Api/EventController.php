<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Event\CreateEventRequest;
use App\Http\Requests\Event\UpdateAttendanceRequest;
use App\Http\Requests\Event\UpdateEventRequest;
use App\Http\Resources\EventResource;
use App\Http\Traits\ApiResponse;
use App\Services\EventService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class EventController extends Controller
{
    use ApiResponse;

    public function __construct(private EventService $eventService) {}

    public function index(Request $request, string $idOrSlug): JsonResponse
    {
        $association = $this->eventService->findForUser($request->user(), $idOrSlug);

        if (! $association) {
            return $this->notFound('Association not found.');
        }

        $paginated = $this->eventService->list($association, [
            'per_page' => $request->query('per_page'),
            'page' => $request->query('page'),
            'from' => $request->query('from'),
            'to' => $request->query('to'),
            'filter' => $request->query('filter'),
            'tipo' => $request->query('tipo'),
            'tipos' => $request->query('tipos'),
            'sort' => $request->query('sort'),
        ]);

        return $this->success([
            'events' => EventResource::collection($paginated)->resolve(),
            'pagination' => [
                'current_page' => $paginated->currentPage(),
                'last_page' => $paginated->lastPage(),
                'per_page' => $paginated->perPage(),
                'total' => $paginated->total(),
                'from' => $paginated->firstItem(),
                'to' => $paginated->lastItem(),
            ],
        ]);
    }

    public function store(CreateEventRequest $request, string $idOrSlug): JsonResponse
    {
        $association = $this->eventService->findForUser($request->user(), $idOrSlug);

        if (! $association) {
            return $this->notFound('Association not found.');
        }

        if (! $this->eventService->isAdmin($association, $request->user())) {
            return $this->forbidden('No tienes permiso para crear eventos.');
        }

        $event = $this->eventService->create($association, $request->validated());

        return $this->created(['event' => (new EventResource($event))->resolve()]);
    }

    public function show(Request $request, string $idOrSlug, int $eventId): JsonResponse
    {
        $association = $this->eventService->findForUser($request->user(), $idOrSlug);

        if (! $association) {
            return $this->notFound('Association not found.');
        }

        $event = $association->events()
            ->with(['members.associationUser.user'])
            ->find($eventId);

        if (! $event) {
            return $this->notFound('Event not found.');
        }

        return $this->success(['event' => (new EventResource($event))->resolve()]);
    }

    public function update(UpdateEventRequest $request, string $idOrSlug, int $eventId): JsonResponse
    {
        $association = $this->eventService->findForUser($request->user(), $idOrSlug);

        if (! $association) {
            return $this->notFound('Association not found.');
        }

        if (! $this->eventService->isAdmin($association, $request->user())) {
            return $this->forbidden('No tienes permiso para editar eventos.');
        }

        $event = $association->events()->find($eventId);

        if (! $event) {
            return $this->notFound('Event not found.');
        }

        $event = $this->eventService->update($event, $request->validated(), $association);

        return $this->success(['event' => (new EventResource($event))->resolve()]);
    }

    public function destroy(Request $request, string $idOrSlug, int $eventId): JsonResponse
    {
        $association = $this->eventService->findForUser($request->user(), $idOrSlug);

        if (! $association) {
            return $this->notFound('Association not found.');
        }

        if (! $this->eventService->isAdmin($association, $request->user())) {
            return $this->forbidden('No tienes permiso para eliminar eventos.');
        }

        $event = $association->events()->find($eventId);

        if (! $event) {
            return $this->notFound('Event not found.');
        }

        $this->eventService->delete($event);

        return $this->success(null, 'Event deleted.');
    }

    public function updateAttendance(UpdateAttendanceRequest $request, string $idOrSlug, int $eventId): JsonResponse
    {
        $association = $this->eventService->findForUser($request->user(), $idOrSlug);

        if (! $association) {
            return $this->notFound('Association not found.');
        }

        if (! $this->eventService->isAdmin($association, $request->user())) {
            return $this->forbidden('No tienes permiso para pasar lista.');
        }

        $event = $association->events()->find($eventId);

        if (! $event) {
            return $this->notFound('Event not found.');
        }

        $event = $this->eventService->updateAttendance($event, $request->validated()['members'], $association);

        return $this->success(['event' => (new EventResource($event))->resolve()]);
    }
}
