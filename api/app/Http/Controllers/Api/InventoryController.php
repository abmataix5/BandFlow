<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\InventoryCategoryResource;
use App\Http\Resources\InventoryInstrumentResource;
use App\Http\Resources\InventoryItemResource;
use App\Http\Traits\ApiResponse;
use App\Models\InventoryCategory;
use App\Models\InventoryInstrument;
use App\Models\InventoryInstrumentFile;
use App\Models\InventoryItem;
use App\Models\InventoryItemFile;
use App\Services\InventoryService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class InventoryController extends Controller
{
    use ApiResponse;

    public function __construct(private InventoryService $inventoryService) {}

    // ─── Instruments ───────────────────────────────────────────────────────

    public function indexInstruments(Request $request, string $idOrSlug): JsonResponse
    {
        $association = $this->inventoryService->findForUser($request->user(), $idOrSlug);
        if (! $association) {
            return $this->notFound('Association not found.');
        }

        $paginated = $this->inventoryService->listInstruments($association, $request->only(['search', 'instrument_type_id', 'per_page', 'page']));

        // Counts per instrument type (unfiltered, always reflects full totals)
        $typeCounts = $association->inventoryInstruments()
            ->selectRaw('instrument_type_id, count(*) as total')
            ->groupBy('instrument_type_id')
            ->pluck('total', 'instrument_type_id')
            ->toArray();

        return $this->success([
            'instruments' => InventoryInstrumentResource::collection($paginated)->resolve(),
            'type_counts' => $typeCounts,
            'pagination'  => [
                'current_page' => $paginated->currentPage(),
                'last_page'    => $paginated->lastPage(),
                'per_page'     => $paginated->perPage(),
                'total'        => $paginated->total(),
                'from'         => $paginated->firstItem(),
                'to'           => $paginated->lastItem(),
            ],
        ]);
    }

    public function storeInstrument(Request $request, string $idOrSlug): JsonResponse
    {
        $association = $this->inventoryService->findForUser($request->user(), $idOrSlug);
        if (! $association) {
            return $this->notFound('Association not found.');
        }
        if (! $this->inventoryService->isAdmin($association, $request->user())) {
            return $this->forbidden();
        }

        $data = $request->validate([
            'name'                 => 'required|string|max:255',
            'instrument_type_id'   => 'nullable|integer|exists:instruments,id',
            'brand'                => 'nullable|string|max:255',
            'number'               => 'nullable|string|max:100',
            'serial_number'        => 'nullable|string|max:255',
            'description'          => 'nullable|string|max:2000',
            'purchase_year'        => 'nullable|integer|min:1800|max:2100',
            'assigned_member_id'   => 'nullable|integer',
            'assigned_custom_name' => 'nullable|string|max:255',
            'custom_attributes'    => 'nullable|array',
            'custom_attributes.*.label' => 'required_with:custom_attributes|string|max:100',
            'custom_attributes.*.value' => 'nullable|string|max:500',
        ]);

        if (! empty($data['assigned_member_id'])) {
            $exists = $association->members()->where('members.id', $data['assigned_member_id'])->exists();
            if (! $exists) {
                return $this->error('El miembro asignado no pertenece a esta asociación.', 422);
            }
        }

        $instrument = $this->inventoryService->createInstrument($association, $data);
        $instrument->load(['instrumentType', 'assignedMember.associationUser.user', 'files']);

        return $this->created(['instrument' => (new InventoryInstrumentResource($instrument))->resolve()]);
    }

    public function showInstrument(Request $request, string $idOrSlug, int $instrumentId): JsonResponse
    {
        $association = $this->inventoryService->findForUser($request->user(), $idOrSlug);
        if (! $association) {
            return $this->notFound('Association not found.');
        }

        $instrument = $association->inventoryInstruments()
            ->with(['instrumentType', 'assignedMember.associationUser.user', 'files'])
            ->find($instrumentId);

        if (! $instrument) {
            return $this->notFound('Instrument not found.');
        }

        return $this->success(['instrument' => (new InventoryInstrumentResource($instrument))->resolve()]);
    }

    public function updateInstrument(Request $request, string $idOrSlug, int $instrumentId): JsonResponse
    {
        $association = $this->inventoryService->findForUser($request->user(), $idOrSlug);
        if (! $association) {
            return $this->notFound('Association not found.');
        }
        if (! $this->inventoryService->isAdmin($association, $request->user())) {
            return $this->forbidden();
        }

        $instrument = $association->inventoryInstruments()->find($instrumentId);
        if (! $instrument) {
            return $this->notFound('Instrument not found.');
        }

        $data = $request->validate([
            'name'                 => 'sometimes|required|string|max:255',
            'instrument_type_id'   => 'nullable|integer|exists:instruments,id',
            'brand'                => 'nullable|string|max:255',
            'number'               => 'nullable|string|max:100',
            'serial_number'        => 'nullable|string|max:255',
            'description'          => 'nullable|string|max:2000',
            'purchase_year'        => 'nullable|integer|min:1800|max:2100',
            'assigned_member_id'   => 'nullable|integer',
            'assigned_custom_name' => 'nullable|string|max:255',
            'custom_attributes'    => 'nullable|array',
            'custom_attributes.*.label' => 'required_with:custom_attributes|string|max:100',
            'custom_attributes.*.value' => 'nullable|string|max:500',
        ]);

        if (! empty($data['assigned_member_id'])) {
            $exists = $association->members()->where('members.id', $data['assigned_member_id'])->exists();
            if (! $exists) {
                return $this->error('El miembro asignado no pertenece a esta asociación.', 422);
            }
        }

        $instrument = $this->inventoryService->updateInstrument($instrument, $data);

        return $this->success(['instrument' => (new InventoryInstrumentResource($instrument))->resolve()]);
    }

    public function destroyInstrument(Request $request, string $idOrSlug, int $instrumentId): JsonResponse
    {
        $association = $this->inventoryService->findForUser($request->user(), $idOrSlug);
        if (! $association) {
            return $this->notFound('Association not found.');
        }
        if (! $this->inventoryService->isAdmin($association, $request->user())) {
            return $this->forbidden();
        }

        $instrument = $association->inventoryInstruments()->with('files')->find($instrumentId);
        if (! $instrument) {
            return $this->notFound('Instrument not found.');
        }

        $this->inventoryService->deleteInstrument($instrument);

        return $this->success(null, 'Instrument deleted.');
    }

    public function uploadInstrumentFile(Request $request, string $idOrSlug, int $instrumentId): JsonResponse
    {
        $association = $this->inventoryService->findForUser($request->user(), $idOrSlug);
        if (! $association) {
            return $this->notFound('Association not found.');
        }
        if (! $this->inventoryService->isAdmin($association, $request->user())) {
            return $this->forbidden();
        }

        $instrument = $association->inventoryInstruments()->find($instrumentId);
        if (! $instrument) {
            return $this->notFound('Instrument not found.');
        }

        $request->validate([
            'file' => 'required|file|max:20480',
            'type' => 'required|in:photo,file',
        ]);

        if ($request->input('type') === 'photo') {
            $request->validate(['file' => 'image']);
        }

        $file = $this->inventoryService->addInstrumentFile(
            $instrument,
            $request->file('file'),
            $request->input('type')
        );

        return $this->created(['file' => [
            'id'            => $file->id,
            'type'          => $file->type,
            'url'           => $file->url,
            'original_name' => $file->original_name,
            'size'          => $file->size,
            'mime_type'     => $file->mime_type,
            'sort_order'    => $file->sort_order,
        ]]);
    }

    public function destroyInstrumentFile(Request $request, string $idOrSlug, int $instrumentId, int $fileId): JsonResponse
    {
        $association = $this->inventoryService->findForUser($request->user(), $idOrSlug);
        if (! $association) {
            return $this->notFound('Association not found.');
        }
        if (! $this->inventoryService->isAdmin($association, $request->user())) {
            return $this->forbidden();
        }

        $instrument = $association->inventoryInstruments()->find($instrumentId);
        if (! $instrument) {
            return $this->notFound('Instrument not found.');
        }

        $file = InventoryInstrumentFile::where('inventory_instrument_id', $instrumentId)->find($fileId);
        if (! $file) {
            return $this->notFound('File not found.');
        }

        $this->inventoryService->deleteInstrumentFile($file);

        return $this->success(null, 'File deleted.');
    }

    // ─── Categories ────────────────────────────────────────────────────────

    public function indexCategories(Request $request, string $idOrSlug): JsonResponse
    {
        $association = $this->inventoryService->findForUser($request->user(), $idOrSlug);
        if (! $association) {
            return $this->notFound('Association not found.');
        }

        $categories = $this->inventoryService->listCategories($association);

        return $this->success([
            'categories' => InventoryCategoryResource::collection($categories)->resolve(),
        ]);
    }

    public function storeCategory(Request $request, string $idOrSlug): JsonResponse
    {
        $association = $this->inventoryService->findForUser($request->user(), $idOrSlug);
        if (! $association) {
            return $this->notFound('Association not found.');
        }
        if (! $this->inventoryService->isAdmin($association, $request->user())) {
            return $this->forbidden();
        }

        $data = $request->validate([
            'name'        => 'required|string|max:255',
            'parent_id'   => 'nullable|integer',
            'icon'        => 'nullable|string|max:10',
            'description' => 'nullable|string|max:500',
            'sort_order'  => 'nullable|integer|min:0',
        ]);

        if (! empty($data['parent_id'])) {
            $parent = $association->inventoryCategories()->find($data['parent_id']);
            if (! $parent) {
                return $this->error('La categoría padre no existe en esta asociación.', 422);
            }
        }

        $category = $this->inventoryService->createCategory($association, $data);
        $category->load('children');

        return $this->created(['category' => (new InventoryCategoryResource($category))->resolve()]);
    }

    public function updateCategory(Request $request, string $idOrSlug, int $categoryId): JsonResponse
    {
        $association = $this->inventoryService->findForUser($request->user(), $idOrSlug);
        if (! $association) {
            return $this->notFound('Association not found.');
        }
        if (! $this->inventoryService->isAdmin($association, $request->user())) {
            return $this->forbidden();
        }

        $category = $association->inventoryCategories()->find($categoryId);
        if (! $category) {
            return $this->notFound('Category not found.');
        }

        $data = $request->validate([
            'name'        => 'sometimes|required|string|max:255',
            'icon'        => 'nullable|string|max:10',
            'description' => 'nullable|string|max:500',
            'sort_order'  => 'nullable|integer|min:0',
        ]);

        $category = $this->inventoryService->updateCategory($category, $data);

        return $this->success(['category' => (new InventoryCategoryResource($category))->resolve()]);
    }

    public function destroyCategory(Request $request, string $idOrSlug, int $categoryId): JsonResponse
    {
        $association = $this->inventoryService->findForUser($request->user(), $idOrSlug);
        if (! $association) {
            return $this->notFound('Association not found.');
        }
        if (! $this->inventoryService->isAdmin($association, $request->user())) {
            return $this->forbidden();
        }

        $category = $association->inventoryCategories()->find($categoryId);
        if (! $category) {
            return $this->notFound('Category not found.');
        }

        $this->inventoryService->deleteCategory($category);

        return $this->success(null, 'Category deleted.');
    }

    // ─── Items ─────────────────────────────────────────────────────────────

    public function indexItems(Request $request, string $idOrSlug, int $categoryId): JsonResponse
    {
        $association = $this->inventoryService->findForUser($request->user(), $idOrSlug);
        if (! $association) {
            return $this->notFound('Association not found.');
        }

        $category = $association->inventoryCategories()->find($categoryId);
        if (! $category) {
            return $this->notFound('Category not found.');
        }

        $paginated = $this->inventoryService->listItems($association, $category, $request->only(['search', 'per_page', 'page']));

        return $this->success([
            'items'      => InventoryItemResource::collection($paginated)->resolve(),
            'pagination' => [
                'current_page' => $paginated->currentPage(),
                'last_page'    => $paginated->lastPage(),
                'per_page'     => $paginated->perPage(),
                'total'        => $paginated->total(),
                'from'         => $paginated->firstItem(),
                'to'           => $paginated->lastItem(),
            ],
        ]);
    }

    public function storeItem(Request $request, string $idOrSlug, int $categoryId): JsonResponse
    {
        $association = $this->inventoryService->findForUser($request->user(), $idOrSlug);
        if (! $association) {
            return $this->notFound('Association not found.');
        }
        if (! $this->inventoryService->isAdmin($association, $request->user())) {
            return $this->forbidden();
        }

        $category = $association->inventoryCategories()->find($categoryId);
        if (! $category) {
            return $this->notFound('Category not found.');
        }

        $data = $request->validate([
            'name'              => 'required|string|max:255',
            'brand'             => 'nullable|string|max:255',
            'description'       => 'nullable|string|max:2000',
            'quantity'          => 'nullable|integer|min:1',
            'serial_number'     => 'nullable|string|max:255',
            'purchase_year'     => 'nullable|integer|min:1800|max:2100',
            'custom_attributes' => 'nullable|array',
            'custom_attributes.*.label' => 'required_with:custom_attributes|string|max:100',
            'custom_attributes.*.value' => 'nullable|string|max:500',
        ]);

        $item = $this->inventoryService->createItem($association, $category, $data);
        $item->load('files');

        return $this->created(['item' => (new InventoryItemResource($item))->resolve()]);
    }

    public function updateItem(Request $request, string $idOrSlug, int $itemId): JsonResponse
    {
        $association = $this->inventoryService->findForUser($request->user(), $idOrSlug);
        if (! $association) {
            return $this->notFound('Association not found.');
        }
        if (! $this->inventoryService->isAdmin($association, $request->user())) {
            return $this->forbidden();
        }

        $item = $association->inventoryItems()->find($itemId);
        if (! $item) {
            return $this->notFound('Item not found.');
        }

        $data = $request->validate([
            'name'              => 'sometimes|required|string|max:255',
            'brand'             => 'nullable|string|max:255',
            'description'       => 'nullable|string|max:2000',
            'quantity'          => 'nullable|integer|min:1',
            'serial_number'     => 'nullable|string|max:255',
            'purchase_year'     => 'nullable|integer|min:1800|max:2100',
            'category_id'       => 'nullable|integer|exists:inventory_categories,id',
            'custom_attributes' => 'nullable|array',
            'custom_attributes.*.label' => 'required_with:custom_attributes|string|max:100',
            'custom_attributes.*.value' => 'nullable|string|max:500',
        ]);

        // Ensure the new category belongs to this association
        if (isset($data['category_id']) && $data['category_id'] !== $item->category_id) {
            $newCategory = $association->inventoryCategories()->find($data['category_id']);
            if (! $newCategory) {
                return $this->error('La categoría no pertenece a esta asociación.', 422);
            }
        }

        $item = $this->inventoryService->updateItem($item, $data);

        return $this->success(['item' => (new InventoryItemResource($item))->resolve()]);
    }

    public function destroyItem(Request $request, string $idOrSlug, int $itemId): JsonResponse
    {
        $association = $this->inventoryService->findForUser($request->user(), $idOrSlug);
        if (! $association) {
            return $this->notFound('Association not found.');
        }
        if (! $this->inventoryService->isAdmin($association, $request->user())) {
            return $this->forbidden();
        }

        $item = $association->inventoryItems()->with('files')->find($itemId);
        if (! $item) {
            return $this->notFound('Item not found.');
        }

        $this->inventoryService->deleteItem($item);

        return $this->success(null, 'Item deleted.');
    }

    public function uploadItemFile(Request $request, string $idOrSlug, int $itemId): JsonResponse
    {
        $association = $this->inventoryService->findForUser($request->user(), $idOrSlug);
        if (! $association) {
            return $this->notFound('Association not found.');
        }
        if (! $this->inventoryService->isAdmin($association, $request->user())) {
            return $this->forbidden();
        }

        $item = $association->inventoryItems()->find($itemId);
        if (! $item) {
            return $this->notFound('Item not found.');
        }

        $request->validate([
            'file' => 'required|file|max:20480',
            'type' => 'required|in:photo,file',
        ]);

        if ($request->input('type') === 'photo') {
            $request->validate(['file' => 'image']);
        }

        $file = $this->inventoryService->addItemFile(
            $item,
            $request->file('file'),
            $request->input('type')
        );

        return $this->created(['file' => [
            'id'            => $file->id,
            'type'          => $file->type,
            'url'           => $file->url,
            'original_name' => $file->original_name,
            'size'          => $file->size,
            'mime_type'     => $file->mime_type,
            'sort_order'    => $file->sort_order,
        ]]);
    }

    public function destroyItemFile(Request $request, string $idOrSlug, int $itemId, int $fileId): JsonResponse
    {
        $association = $this->inventoryService->findForUser($request->user(), $idOrSlug);
        if (! $association) {
            return $this->notFound('Association not found.');
        }
        if (! $this->inventoryService->isAdmin($association, $request->user())) {
            return $this->forbidden();
        }

        $item = $association->inventoryItems()->find($itemId);
        if (! $item) {
            return $this->notFound('Item not found.');
        }

        $file = InventoryItemFile::where('inventory_item_id', $itemId)->find($fileId);
        if (! $file) {
            return $this->notFound('File not found.');
        }

        $this->inventoryService->deleteItemFile($file);

        return $this->success(null, 'File deleted.');
    }
}
