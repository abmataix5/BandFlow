<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Association;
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
        ]);

        $slug = $validated['slug'] ?? Str::slug($validated['name']);
        $slug = $this->ensureUniqueSlug($slug);

        $association = Association::create([
            'name' => $validated['name'],
            'slug' => $slug,
            'invite_code' => $this->generateInviteCode(),
        ]);

        $association->users()->attach($request->user()->id, ['role' => 'admin']);

        return response()->json([
            'association' => $this->formatAssociation($association, 'admin'),
        ], 201);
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
     * Unirse a una asociación con código de invitación.
     */
    public function join(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'code' => ['required', 'string', 'max:12'],
        ]);

        $user = $request->user();
        $code = strtoupper(trim($validated['code']));

        $association = Association::where('invite_code', $code)->first();

        if (! $association) {
            return response()->json([
                'message' => __('Código de invitación no válido.'),
            ], 404);
        }

        if ($user->associations()->where('association_id', $association->id)->exists()) {
            return response()->json([
                'message' => __('Ya perteneces a esta asociación.'),
            ], 422);
        }

        $association->users()->attach($user->id, ['role' => 'member']);

        return response()->json([
            'association' => $this->formatAssociation($association, 'member'),
        ]);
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

    private function formatAssociation(Association $association, string $role = 'member'): array
    {
        $data = [
            'id' => $association->id,
            'name' => $association->name,
            'slug' => $association->slug,
            'logo' => $association->logo,
            'role' => $role,
        ];

        if ($role === 'admin' && $association->invite_code) {
            $data['invite_code'] = $association->invite_code;
        }

        return $data;
    }
}
