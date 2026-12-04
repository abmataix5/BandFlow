<?php

namespace App\Http\Controllers\Api\Inventory;

use App\Http\Controllers\Controller;
use App\Http\Requests\Inventory\StoreCategoryRequest;
use App\Http\Requests\Inventory\UpdateCategoryRequest;
use App\Http\Resources\InventoryCategoryResource;
use App\Models\Association;
use App\Services\InventoryService;
use Illuminate\Http\JsonResponse;

class CategoryController extends Controller
{
    public function __construct(private InventoryService $inventoryService) {}

    public function index(Association $association): JsonResponse
    {
        return $this->success([
            'categories' => InventoryCategoryResource::collection(
                $this->inventoryService->listCategories($association)
            ),
        ]);
    }

    public function store(StoreCategoryRequest $request, Association $association): JsonResponse
    {
        $category = $this->inventoryService->createCategory($association, $request->validated());

        return $this->created(['category' => new InventoryCategoryResource($category)]);
    }

    public function update(UpdateCategoryRequest $request, Association $association, int $categoryId): JsonResponse
    {
        $category = $association->inventoryCategories()->findOrFail($categoryId);
        $category = $this->inventoryService->updateCategory($category, $request->validated());

        return $this->success(['category' => new InventoryCategoryResource($category)]);
    }

    public function destroy(Association $association, int $categoryId): JsonResponse
    {
        $this->inventoryService->deleteCategory(
            $association->inventoryCategories()->findOrFail($categoryId)
        );

        return $this->success(message: 'Category deleted.');
    }
}
