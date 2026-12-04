<?php

namespace App\Http\Controllers\Api\Inventory;

use App\Http\Controllers\Controller;
use App\Http\Requests\Inventory\StoreInstrumentRequest;
use App\Http\Requests\Inventory\UpdateInstrumentRequest;
use App\Http\Requests\Inventory\UploadFileRequest;
use App\Http\Resources\InventoryFileResource;
use App\Http\Resources\InventoryInstrumentResource;
use App\Models\Association;
use App\Services\InventoryService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class InstrumentController extends Controller
{
    public function __construct(private InventoryService $inventoryService) {}

    public function index(Request $request, Association $association): JsonResponse
    {
        $instruments = $this->inventoryService->listInstruments(
            $association,
            $request->only(['search', 'instrument_type_id', 'per_page']),
        );

        return $this->success([
            'instruments' => InventoryInstrumentResource::collection($instruments),
            'type_counts' => $this->inventoryService->instrumentTypeCounts($association),
            'pagination'  => $this->paginationMeta($instruments),
        ]);
    }

    public function store(StoreInstrumentRequest $request, Association $association): JsonResponse
    {
        $instrument = $this->inventoryService->createInstrument($association, $request->validated());

        return $this->created(['instrument' => new InventoryInstrumentResource($instrument)]);
    }

    public function show(Association $association, int $instrumentId): JsonResponse
    {
        return $this->success([
            'instrument' => new InventoryInstrumentResource(
                $this->inventoryService->findInstrument($association, $instrumentId)
            ),
        ]);
    }

    public function update(UpdateInstrumentRequest $request, Association $association, int $instrumentId): JsonResponse
    {
        $instrument = $association->inventoryInstruments()->findOrFail($instrumentId);
        $instrument = $this->inventoryService->updateInstrument($instrument, $request->validated());

        return $this->success(['instrument' => new InventoryInstrumentResource($instrument)]);
    }

    public function destroy(Association $association, int $instrumentId): JsonResponse
    {
        $instrument = $association->inventoryInstruments()->with('files')->findOrFail($instrumentId);

        $this->inventoryService->deleteInstrument($instrument);

        return $this->success(message: 'Instrument deleted.');
    }

    public function storeFile(UploadFileRequest $request, Association $association, int $instrumentId): JsonResponse
    {
        $instrument = $association->inventoryInstruments()->findOrFail($instrumentId);

        $file = $this->inventoryService->addInstrumentFile(
            $instrument,
            $request->file('file'),
            $request->validated('type'),
        );

        return $this->created(['file' => new InventoryFileResource($file)]);
    }

    public function destroyFile(Association $association, int $instrumentId, int $fileId): JsonResponse
    {
        $instrument = $association->inventoryInstruments()->findOrFail($instrumentId);

        $this->inventoryService->deleteFile($instrument->files()->findOrFail($fileId));

        return $this->success(message: 'File deleted.');
    }
}
