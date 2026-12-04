<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Event\CreateEventRequest;
use App\Http\Requests\Event\IndexEventRequest;
use App\Http\Requests\Event\UpdateAttendanceRequest;
use App\Http\Requests\Event\UpdateEventPaymentRequest;
use App\Http\Requests\Event\UpdateEventRequest;
use App\Http\Resources\EventResource;
use App\Models\Association;
use App\Services\EventService;
use Illuminate\Http\JsonResponse;

class EventController extends Controller
{
    public function __construct(private EventService $eventService) {}

    public function index(IndexEventRequest $request, Association $association): JsonResponse
    {
        $events = $this->eventService->list($association, $request->validated());

        return $this->success([
            'events'     => EventResource::collection($events),
            'pagination' => $this->paginationMeta($events),
        ]);
    }

    public function store(CreateEventRequest $request, Association $association): JsonResponse
    {
        $event = $this->eventService->create($association, $request->validated());

        return $this->created(['event' => new EventResource($event)]);
    }

    public function show(Association $association, int $eventId): JsonResponse
    {
        return $this->success([
            'event' => new EventResource($this->eventService->find($association, $eventId)),
        ]);
    }

    public function update(UpdateEventRequest $request, Association $association, int $eventId): JsonResponse
    {
        $event = $association->events()->findOrFail($eventId);
        $event = $this->eventService->update($event, $request->validated(), $association);

        return $this->success(['event' => new EventResource($event)]);
    }

    /** Datos de cobro del acto (tesorería). */
    public function updatePayment(UpdateEventPaymentRequest $request, Association $association, int $eventId): JsonResponse
    {
        $event = $association->events()->findOrFail($eventId);
        $event = $this->eventService->update($event, $request->validated(), $association);

        return $this->success(['event' => new EventResource($event)]);
    }

    public function destroy(Association $association, int $eventId): JsonResponse
    {
        $this->eventService->delete($association->events()->findOrFail($eventId));

        return $this->success(message: 'Event deleted.');
    }

    public function updateAttendance(UpdateAttendanceRequest $request, Association $association, int $eventId): JsonResponse
    {
        $event = $association->events()->findOrFail($eventId);
        $event = $this->eventService->updateAttendance($event, $request->validated('members'));

        return $this->success(['event' => new EventResource($event)]);
    }
}
