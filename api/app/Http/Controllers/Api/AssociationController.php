<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Association\StoreAssociationRequest;
use App\Http\Requests\Association\UpdateAssociationRequest;
use App\Http\Resources\AssociationResource;
use App\Models\Association;
use App\Models\AssociationUser;
use App\Services\AssociationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AssociationController extends Controller
{
    public function __construct(private AssociationService $associationService) {}

    /**
     * Listar asociaciones del usuario autenticado.
     */
    public function index(Request $request): JsonResponse
    {
        $associations = $request->user()->associations()->orderBy('name')->get();

        return $this->success([
            'associations' => AssociationResource::collection($associations),
        ]);
    }

    /**
     * Crear nueva asociación. Quien la crea pasa a ser su propietario.
     */
    public function store(StoreAssociationRequest $request): JsonResponse
    {
        $association = $this->associationService->create(
            $request->safe()->except('logo'),
            $request->user(),
            $request->file('logo'),
        );

        return $this->created([
            'association' => AssociationResource::make($association)->withRole(AssociationUser::ROLE_OWNER),
        ]);
    }

    /**
     * Datos públicos de una asociación por slug (sin auth, para enlaces de invitación).
     */
    public function showPublic(string $slug): JsonResponse
    {
        $association = Association::where('slug', strtolower(trim($slug)))->firstOrFail();

        return $this->success([
            'association' => [
                'slug' => $association->slug,
                'name' => $association->name,
                'logo' => $association->logo_url,
            ],
        ]);
    }

    public function show(Association $association): JsonResponse
    {
        return $this->success([
            'association' => new AssociationResource($association),
        ]);
    }

    public function update(UpdateAssociationRequest $request, Association $association): JsonResponse
    {
        $association = $this->associationService->update(
            $association,
            $request->safe()->except('logo'),
            $request->file('logo'),
        );

        return $this->success([
            'association' => new AssociationResource($association),
        ]);
    }
}
