<?php

namespace App\Http\Controllers\Api\Inventory;

use App\Http\Controllers\Controller;
use App\Http\Requests\Inventory\StoreItemRequest;
use App\Http\Requests\Inventory\UpdateItemRequest;
use App\Http\Requests\Inventory\UploadFileRequest;
use App\Http\Resources\InventoryFileResource;
use App\Http\Resources\InventoryItemResource;
use App\Models\Association;
use App\Services\InventoryService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ItemController extends Controller
{
    public function __construct(private InventoryService $inventoryService) {}

    public function index(Request $request, Association $association, int $categoryId): JsonResponse
    {
        $category = $association->inventoryCategories()->findOrFail($categoryId);
        $items = $this->inventoryService->listItems($category, $request->only(['search', 'per_page']));

        return $this->success([
            'items'      => InventoryItemResource::collection($items),
            'pagination' => $this->paginationMeta($items),
        ]);
    }

    public function store(StoreItemRequest $request, Association $association, int $categoryId): JsonResponse
    {
        $category = $association->inventoryCategories()->findOrFail($categoryId);
        $item = $this->inventoryService->createItem($association, $category, $request->validated());

        return $this->created(['item' => new InventoryItemResource($item)]);
    }

    public function update(UpdateItemRequest $request, Association $association, int $itemId): JsonResponse
    {
        $item = $association->inventoryItems()->findOrFail($itemId);
        $item = $this->inventoryService->updateItem($association, $item, $request->validated());

        return $this->success(['item' => new InventoryItemResource($item)]);
    }

    public function destroy(Association $association, int $itemId): JsonResponse
    {
        $item = $association->inventoryItems()->with('files')->findOrFail($itemId);

        $this->inventoryService->deleteItem($item);

        return $this->success(message: 'Item deleted.');
    }

    public function storeFile(UploadFileRequest $request, Association $association, int $itemId): JsonResponse
    {
        $item = $association->inventoryItems()->findOrFail($itemId);

        $file = $this->inventoryService->addItemFile(
            $item,
            $request->file('file'),
            $request->validated('type'),
        );

        return $this->created(['file' => new InventoryFileResource($file)]);
    }

    public function destroyFile(Association $association, int $itemId, int $fileId): JsonResponse
    {
        $item = $association->inventoryItems()->findOrFail($itemId);

        $this->inventoryService->deleteFile($item->files()->findOrFail($fileId));

        return $this->success(message: 'File deleted.');
    }
}
