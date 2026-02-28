<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Association\StoreAssociationRequest;
use App\Http\Requests\Association\UpdateAssociationRequest;
use App\Http\Requests\Member\CreateMemberRequest;
use App\Http\Requests\Member\UpdateMemberRequest;
use App\Http\Resources\AssociationResource;
use App\Http\Resources\JoinRequestResource;
use App\Http\Resources\MemberResource;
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

        $resource = (new AssociationResource($association))->additional(['role' => 'owner'])->resolve();

        return $this->created(['association' => $resource]);
    }

    /**
     * Mostrar datos públicos de una asociación por slug (sin auth, para enlaces de invitación).
     */
    public function showPublic(string $slug): JsonResponse
    {
        $association = \App\Models\Association::where('slug', strtolower(trim($slug)))->first();

        if (! $association) {
            return $this->notFound('Association not found.');
        }

        return $this->success([
            'association' => [
                'slug' => $association->slug,
                'name' => $association->name,
                'logo' => $association->logo ? '/storage/'.$association->logo : null,
            ],
        ]);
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

        $au = $association->associationUsers()->where('user_id', $request->user()->id)->first();
        $role = $au?->role ?? 'member';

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

        $members = $association->members()
            ->with(['associationUser.user', 'instruments'])
            ->get()
            ->sortBy(fn ($m) => $m->associationUser?->user?->name ?? '')
            ->values();

        $summary = [
            'active'    => $members->where('status', 'active')->count(),
            'inactive'  => $members->where('status', 'inactive')->count(),
            'on_leave'  => $members->where('status', 'on_leave')->count(),
        ];

        return $this->success([
            'summary' => $summary,
            'members' => $members->map(fn ($m) => (new MemberResource($m))->resolve())->values()->all(),
        ]);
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

        $query = $association->joinRequests()->with('user:id,first_name,last_name,email');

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

    /**
     * Crear miembro manualmente (solo admin).
     */
    public function storeMember(CreateMemberRequest $request, string $idOrSlug): JsonResponse
    {
        $association = $this->associationService->findForUser($request->user(), $idOrSlug);

        if (! $association) {
            return $this->notFound('Association not found.');
        }

        if (! $this->associationService->isAdmin($association, $request->user())) {
            return $this->forbidden('No tienes permiso para añadir miembros.');
        }

        $member = $this->associationService->createMember($association, $request->validated());

        return $this->created([
            'member' => (new MemberResource($member))->resolve(),
        ], __('Miembro creado correctamente.'));
    }

    /**
     * Actualizar miembro (solo admin).
     */
    public function updateMember(UpdateMemberRequest $request, string $idOrSlug, int $memberId): JsonResponse
    {
        $association = $this->associationService->findForUser($request->user(), $idOrSlug);

        if (! $association) {
            return $this->notFound('Association not found.');
        }

        if (! $this->associationService->isAdmin($association, $request->user())) {
            return $this->forbidden();
        }

        $member = $this->associationService->updateMember($association, $memberId, $request->validated());

        return $this->success([
            'member' => (new MemberResource($member))->resolve(),
        ], 'Miembro actualizado.');
    }

    /**
     * Eliminar miembro de la asociación (solo admin).
     */
    public function deleteMember(Request $request, string $idOrSlug, int $memberId): JsonResponse
    {
        $association = $this->associationService->findForUser($request->user(), $idOrSlug);

        if (! $association) {
            return $this->notFound('Association not found.');
        }

        if (! $this->associationService->isAdmin($association, $request->user())) {
            return $this->forbidden();
        }

        $this->associationService->removeMember($association, $memberId);

        return $this->success([], 'Miembro eliminado.');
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
