<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\JoinRequest\StoreJoinRequestRequest;
use App\Http\Resources\JoinRequestResource;
use App\Models\Association;
use App\Services\JoinRequestService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class JoinRequestController extends Controller
{
    public function __construct(private JoinRequestService $joinRequestService) {}

    /**
     * Enviar solicitud de unión a una asociación (por su código/slug).
     */
    public function store(StoreJoinRequestRequest $request): JsonResponse
    {
        $joinRequest = $this->joinRequestService->create($request->user(), $request->validated('slug'));

        return $this->created(
            ['join_request' => new JoinRequestResource($joinRequest)],
            __('Solicitud enviada. El administrador la revisará.'),
        );
    }

    public function index(Request $request, Association $association): JsonResponse
    {
        $joinRequests = $this->joinRequestService->list($association, $request->query('status') === 'all');

        return $this->success([
            'join_requests' => JoinRequestResource::collection($joinRequests),
        ]);
    }

    public function accept(Association $association, int $requestId): JsonResponse
    {
        $joinRequest = $this->joinRequestService->accept($association, $requestId);

        return $this->success(['join_request' => new JoinRequestResource($joinRequest)], __('Solicitud aceptada.'));
    }

    public function reject(Association $association, int $requestId): JsonResponse
    {
        $joinRequest = $this->joinRequestService->reject($association, $requestId);

        return $this->success(['join_request' => new JoinRequestResource($joinRequest)], __('Solicitud rechazada.'));
    }
}
