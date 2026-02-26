<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Association;
use App\Models\AssociationJoinRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class AssociationController extends Controller
{
    /**
     * Listar asociaciones del usuario.
     */
    public function index(Request $request): JsonResponse
    {
        $associations = $request->user()
            ->associations()
            ->orderBy('name')
            ->get()
            ->map(fn (Association $a) => $this->formatAssociation($a, $a->pivot->role));

        return response()->json(['associations' => $associations]);
    }

    /**
     * Crear nueva asociación.
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'slug' => ['nullable', 'string', 'max:255', 'unique:associations,slug', 'regex:/^[a-z0-9\-]+$/'],
            'location' => ['nullable', 'string', 'max:255'],
            'phone' => ['nullable', 'string', 'max:50'],
            'email' => ['nullable', 'email', 'max:255'],
            'logo' => ['nullable', 'image', 'max:2048'],
        ]);

        $slug = $validated['slug'] ?? Str::slug($validated['name']);
        $slug = $this->ensureUniqueSlug($slug);

        $logoPath = null;
        if ($request->hasFile('logo')) {
            $logoPath = $request->file('logo')->store('associations/logos', 'public');
        }

        $association = Association::create([
            'name' => $validated['name'],
            'slug' => $slug,
            'logo' => $logoPath,
            'location' => $validated['location'] ?? null,
            'phone' => $validated['phone'] ?? null,
            'email' => $validated['email'] ?? null,
            'invite_code' => $this->generateInviteCode(),
        ]);

        $association->users()->attach($request->user()->id, ['role' => 'admin']);

        return response()->json([
            'association' => $this->formatAssociation($association, 'admin'),
        ], 201);
    }

    /**
     * Actualizar asociación (solo admin).
     */
    public function update(Request $request, string $idOrSlug): JsonResponse
    {
        $association = $this->findAssociationForUser($request->user(), $idOrSlug);

        if (! $association) {
            return response()->json(['message' => __('Association not found.')], 404);
        }

        $isAdmin = $association->users()->where('user_id', $request->user()->id)->wherePivot('role', 'admin')->exists();

        if (! $isAdmin) {
            return response()->json(['message' => __('No tienes permiso para editar esta asociación.')], 403);
        }

        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'slug' => ['sometimes', 'nullable', 'string', 'max:255', 'unique:associations,slug,'.$association->id, 'regex:/^[a-z0-9\-]+$/'],
            'location' => ['sometimes', 'nullable', 'string', 'max:255'],
            'phone' => ['sometimes', 'nullable', 'string', 'max:50'],
            'email' => ['sometimes', 'nullable', 'email', 'max:255'],
            'logo' => ['sometimes', 'nullable', 'image', 'max:2048'],
        ]);

        if (isset($validated['name'])) {
            $association->name = $validated['name'];
        }
        if (array_key_exists('slug', $validated)) {
            $association->slug = $validated['slug'] ?? Str::slug($association->name);
            $association->slug = $this->ensureUniqueSlugForUpdate($association->slug, $association->id);
        }
        if (array_key_exists('location', $validated)) {
            $association->location = $validated['location'];
        }
        if (array_key_exists('phone', $validated)) {
            $association->phone = $validated['phone'];
        }
        if (array_key_exists('email', $validated)) {
            $association->email = $validated['email'];
        }
        if ($request->hasFile('logo')) {
            $association->logo = $request->file('logo')->store('associations/logos', 'public');
        }

        $association->save();

        return response()->json([
            'association' => $this->formatAssociation($association->fresh(), 'admin'),
        ]);
    }

    /**
     * Obtener una asociación (debe pertenecer al usuario).
     */
    public function show(Request $request, string $idOrSlug): JsonResponse
    {
        $association = $this->findAssociationForUser($request->user(), $idOrSlug);

        if (! $association) {
            return response()->json(['message' => __('Association not found.')], 404);
        }

        $pivot = $association->users()->where('user_id', $request->user()->id)->first()?->pivot;

        return response()->json([
            'association' => $this->formatAssociation($association, $pivot?->role ?? 'member'),
        ]);
    }

    private function findAssociationForUser($user, string $idOrSlug): ?Association
    {
        $query = $user->associations();

        if (is_numeric($idOrSlug)) {
            $query->where('associations.id', $idOrSlug);
        } else {
            $query->where('associations.slug', $idOrSlug);
        }

        return $query->first();
    }

    /**
     * Listar miembros de una asociación.
     */
    public function members(Request $request, string $idOrSlug): JsonResponse
    {
        $association = $this->findAssociationForUser($request->user(), $idOrSlug);

        if (! $association) {
            return response()->json(['message' => __('Association not found.')], 404);
        }

        $members = $association->users()
            ->orderBy('name')
            ->get()
            ->map(fn ($u) => [
                'id' => $u->id,
                'name' => $u->name,
                'email' => $u->email,
                'phone' => $u->phone,
                'role' => $u->pivot->role,
            ]);

        return response()->json(['members' => $members]);
    }

    /**
     * Enviar solicitud para unirse a una asociación (por slug).
     */
    public function joinRequest(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'slug' => ['required', 'string', 'max:255'],
        ]);

        $user = $request->user();
        $slug = strtolower(trim($validated['slug']));

        $association = Association::where('slug', $slug)->first();

        if (! $association) {
            return response()->json([
                'message' => __('No se encontró ninguna asociación con ese identificador.'),
            ], 404);
        }

        if ($user->associations()->where('association_id', $association->id)->exists()) {
            return response()->json([
                'message' => __('Ya perteneces a esta asociación.'),
            ], 422);
        }

        $existing = AssociationJoinRequest::where('association_id', $association->id)
            ->where('user_id', $user->id)
            ->first();

        if ($existing) {
            if ($existing->status === 'pending') {
                return response()->json([
                    'message' => __('Ya tienes una solicitud pendiente para esta asociación.'),
                ], 422);
            }
            $existing->update(['status' => 'pending']);
            $joinRequest = $existing;
        } else {
            $joinRequest = AssociationJoinRequest::create([
                'association_id' => $association->id,
                'user_id' => $user->id,
                'status' => 'pending',
            ]);
        }

        return response()->json([
            'message' => __('Solicitud enviada. El administrador la revisará.'),
            'join_request' => $this->formatJoinRequest($joinRequest),
        ], 201);
    }

    /**
     * Listar solicitudes de una asociación (solo admin).
     * ?status=pending (default) | all
     */
    public function joinRequests(Request $request, string $idOrSlug): JsonResponse
    {
        $association = $this->findAssociationForUser($request->user(), $idOrSlug);

        if (! $association) {
            return response()->json(['message' => __('Association not found.')], 404);
        }

        $isAdmin = $association->users()->where('user_id', $request->user()->id)->wherePivot('role', 'admin')->exists();

        if (! $isAdmin) {
            return response()->json(['message' => __('Unauthorized.')], 403);
        }

        $query = $association->joinRequests()->with('user:id,name,email');

        if ($request->query('status') !== 'all') {
            $query->where('status', 'pending');
        }

        $requests = $query->orderBy('created_at', 'desc')
            ->get()
            ->map(fn ($r) => $this->formatJoinRequest($r));

        return response()->json(['join_requests' => $requests]);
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
        $association = $this->findAssociationForUser($request->user(), $idOrSlug);

        if (! $association) {
            return response()->json(['message' => __('Association not found.')], 404);
        }

        $isAdmin = $association->users()->where('user_id', $request->user()->id)->wherePivot('role', 'admin')->exists();

        if (! $isAdmin) {
            return response()->json(['message' => __('Unauthorized.')], 403);
        }

        $joinRequest = AssociationJoinRequest::where('association_id', $association->id)
            ->where('id', $requestId)
            ->where('status', 'pending')
            ->first();

        if (! $joinRequest) {
            return response()->json(['message' => __('Solicitud no encontrada o ya procesada.')], 404);
        }

        $joinRequest->update(['status' => $status]);

        if ($status === 'accepted') {
            $association->users()->attach($joinRequest->user_id, ['role' => 'member']);
        }

        return response()->json([
            'message' => $status === 'accepted' ? __('Solicitud aceptada.') : __('Solicitud rechazada.'),
            'join_request' => $this->formatJoinRequest($joinRequest->fresh()),
        ]);
    }

    private function formatJoinRequest(AssociationJoinRequest $r): array
    {
        $data = [
            'id' => $r->id,
            'association_id' => $r->association_id,
            'user_id' => $r->user_id,
            'status' => $r->status,
            'created_at' => $r->created_at->toIso8601String(),
        ];

        if ($r->relationLoaded('user')) {
            $data['user'] = [
                'id' => $r->user->id,
                'name' => $r->user->name,
                'email' => $r->user->email,
            ];
        }

        return $data;
    }

    private function generateInviteCode(): string
    {
        $chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        do {
            $code = '';
            for ($i = 0; $i < 6; $i++) {
                $code .= $chars[random_int(0, strlen($chars) - 1)];
            }
        } while (Association::where('invite_code', $code)->exists());

        return $code;
    }

    private function ensureUniqueSlug(string $slug): string
    {
        $base = $slug;
        $counter = 1;

        while (Association::where('slug', $slug)->exists()) {
            $slug = $base.'-'.$counter;
            $counter++;
        }

        return $slug;
    }

    private function ensureUniqueSlugForUpdate(string $slug, int $excludeId): string
    {
        $base = $slug;
        $counter = 1;

        while (Association::where('slug', $slug)->where('id', '!=', $excludeId)->exists()) {
            $slug = $base.'-'.$counter;
            $counter++;
        }

        return $slug;
    }

    private function formatAssociation(Association $association, string $role = 'member'): array
    {
        $logoPath = $association->logo ? '/storage/'.$association->logo : null;

        $data = [
            'id' => $association->id,
            'name' => $association->name,
            'slug' => $association->slug,
            'logo' => $logoPath,
            'location' => $association->location,
            'phone' => $association->phone,
            'email' => $association->email,
            'role' => $role,
        ];

        if ($role === 'admin' && $association->invite_code) {
            $data['invite_code'] = $association->invite_code;
        }

        return $data;
    }
}
