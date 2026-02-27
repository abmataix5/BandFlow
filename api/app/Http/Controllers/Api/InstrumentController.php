<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\InstrumentResource;
use App\Models\Instrument;
use Illuminate\Http\JsonResponse;

class InstrumentController extends Controller
{
    /**
     * Listar todos los instrumentos disponibles.
     */
    public function index(): JsonResponse
    {
        $instruments = Instrument::orderBy('family')->orderBy('name')->get();

        return response()->json([
            'instruments' => InstrumentResource::collection($instruments),
        ]);
    }
}
