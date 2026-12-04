<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\InstrumentResource;
use App\Models\Instrument;
use Illuminate\Http\JsonResponse;

class InstrumentController extends Controller
{
    /**
     * Catálogo global de tipos de instrumento.
     */
    public function index(): JsonResponse
    {
        $instruments = Instrument::orderBy('family')->orderBy('name')->get();

        return $this->success([
            'instruments' => InstrumentResource::collection($instruments),
        ]);
    }
}
