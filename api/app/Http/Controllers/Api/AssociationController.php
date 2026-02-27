<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Association\StoreAssociationRequest;
use App\Http\Requests\Association\UpdateAssociationRequest;
use App\Http\Resources\AssociationResource;
use App\Http\Resources\JoinRequestResource;
use App\Http\Traits\ApiResponse;
use App\Services\AssociationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AssociationController extends Controller
{
    use ApiResponse;

    public function __construct(private AssociationService $associationService) {}

    /**
     * Listar asociaciones del usuario autenticado.
     */
    public function index(Request $request): JsonResponse
    {
        $associations = $request->user()
            ->associations()
            ->orderBy('name')
            ->get()
            ->map(fn ($a) => (new AssociationResource($a))->additional(['role' => $a->pivot->role])->resolve());

        return $this->success(['associations' => $associations]);
    }

    /**
     * Crear nueva asociación.
     */
    public function store(StoreAssociationRequest $request): JsonResponse
    {
        $logoPath = $request->hasFile('logo')
            ? $this->associationService->storeLogo($request->file('logo'))
            : null;

        $association = $this->associationService->create(
            $request->validated(),
            $request->user(),
            $logoPath
        );

        $resource = (new AssociationResource($association))->additional(['role' => 'admin'])->resolve();

        return $this->created(['association' => $resource]);
    }

    /**
     * Mostrar una asociación del usuario.
     */
    public function show(Request $request, string $idOrSlug): JsonResponse
    {
        $association = $this->associationService->findForUser($request->user(), $idOrSlug);

        if (! $association) {
            return $this->notFound('Association not found.');
        }

        $pivot = $association->users()->where('users.id', $request->user()->id)->first()?->pivot;
        $role  = $pivot?->role ?? 'member';

        $resource = (new AssociationResource($association))->additional(['role' => $role])->resolve();

        return $this->success(['association' => $resource]);
    }

    /**
     * Actualizar asociación (solo admin).
     */
    public function update(UpdateAssociationRequest $request, string $idOrSlug): JsonResponse
    {
        $association = $this->associationService->findForUser($request->user(), $idOrSlug);

        if (! $association) {
            return $this->notFound('Association not found.');
        }

        if (! $this->associationService->isAdmin($association, $request->user())) {
            return $this->forbidden('No tienes permiso para editar esta asociación.');
        }

        $logoPath = $request->hasFile('logo')
            ? $this->associationService->storeLogo($request->file('logo'))
            : null;

        $association = $this->associationService->update($association, $request->validated(), $logoPath);

        $resource = (new AssociationResource($association))->additional(['role' => 'admin'])->resolve();

        return $this->success(['association' => $resource]);
    }

    /**
     * Listar miembros de una asociación.
     */
    public function members(Request $request, string $idOrSlug): JsonResponse
    {
        $association = $this->associationService->findForUser($request->user(), $idOrSlug);

        if (! $association) {
            return $this->notFound('Association not found.');
        }

        $members = $association->users()
            ->orderBy('name')
            ->get()
            ->map(fn ($u) => [
                'id'    => $u->id,
                'name'  => $u->name,
                'email' => $u->email,
                'phone' => $u->phone,
                'role'  => $u->pivot->role,
            ]);

        return $this->success(['members' => $members]);
    }

    /**
     * Enviar solicitud de unión a una asociación.
     */
    public function joinRequest(Request $request): JsonResponse
    {
        $request->validate([
            'slug' => ['required', 'string', 'max:255'],
        ]);

        $joinRequest = $this->associationService->createJoinRequest(
            $request->user(),
            $request->input('slug')
        );

        return $this->created([
            'join_request' => new JoinRequestResource($joinRequest),
        ], 'Solicitud enviada. El administrador la revisará.');
    }

    /**
     * Listar solicitudes de unión de una asociación (solo admin).
     */
    public function joinRequests(Request $request, string $idOrSlug): JsonResponse
    {
        $association = $this->associationService->findForUser($request->user(), $idOrSlug);

        if (! $association) {
            return $this->notFound('Association not found.');
        }

        if (! $this->associationService->isAdmin($association, $request->user())) {
            return $this->forbidden();
        }

        $query = $association->joinRequests()->with('user:id,name,email');

        if ($request->query('status') !== 'all') {
            $query->where('status', 'pending');
        }

        $requests = JoinRequestResource::collection(
            $query->orderBy('created_at', 'desc')->get()
        );

        return $this->success(['join_requests' => $requests]);
    }

    /**
     * Aceptar solicitud de unión (solo admin).
     */
    public function acceptJoinRequest(Request $request, string $idOrSlug, int $requestId): JsonResponse
    {
        return $this->processJoinRequest($request, $idOrSlug, $requestId, 'accepted');
    }

    /**
     * Rechazar solicitud de unión (solo admin).
     */
    public function rejectJoinRequest(Request $request, string $idOrSlug, int $requestId): JsonResponse
    {
        return $this->processJoinRequest($request, $idOrSlug, $requestId, 'rejected');
    }

    private function processJoinRequest(Request $request, string $idOrSlug, int $requestId, string $status): JsonResponse
    {
        $association = $this->associationService->findForUser($request->user(), $idOrSlug);

        if (! $association) {
            return $this->notFound('Association not found.');
        }

        if (! $this->associationService->isAdmin($association, $request->user())) {
            return $this->forbidden();
        }

        $joinRequest = $this->associationService->processJoinRequest($association, $requestId, $status);

        $message = $status === 'accepted' ? 'Solicitud aceptada.' : 'Solicitud rechazada.';

        return $this->success([
            'join_request' => new JoinRequestResource($joinRequest),
        ], $message);
    }
}
