<?php

namespace App\Services;

use App\Models\Association;
use App\Models\AssociationUser;
use App\Models\InventoryCategory;
use App\Models\InventoryInstrument;
use App\Models\InventoryInstrumentFile;
use App\Models\InventoryItem;
use App\Models\InventoryItemFile;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\Storage;

class InventoryService
{
    // ─── Auth / Scoping ────────────────────────────────────────────────────

    public function findForUser(User $user, string $idOrSlug): ?Association
    {
        $query = $user->associations();
        if (is_numeric($idOrSlug)) {
            $query->where('associations.id', $idOrSlug);
        } else {
            $query->where('associations.slug', $idOrSlug);
        }
        return $query->first();
    }

    public function isAdmin(Association $association, User $user): bool
    {
        return $association->associationUsers()
            ->where('user_id', $user->id)
            ->whereIn('role', [AssociationUser::ROLE_OWNER, AssociationUser::ROLE_ADMIN])
            ->exists();
    }

    // ─── Inventory Instruments ─────────────────────────────────────────────

    public function listInstruments(Association $association, array $filters = []): LengthAwarePaginator
    {
        $query = $association->inventoryInstruments()
            ->with(['instrumentType', 'assignedMember.associationUser.user', 'files'])
            ->orderBy('name');

        if (!empty($filters['search'])) {
            $term = '%' . strtolower($filters['search']) . '%';
            $query->where(function ($q) use ($term) {
                $q->whereRaw('LOWER(name) LIKE ?', [$term])
                    ->orWhereRaw('LOWER(COALESCE(brand, "")) LIKE ?', [$term])
                    ->orWhereRaw('LOWER(COALESCE(serial_number, "")) LIKE ?', [$term]);
            });
        }

        if (!empty($filters['instrument_type_id'])) {
            $query->where('instrument_type_id', $filters['instrument_type_id']);
        }

        $perPage = (int) ($filters['per_page'] ?? 30);
        if ($perPage <= 0) {
            $perPage = 30;
        }
        if ($perPage > 5000) {
            $perPage = 5000;
        }

        return $query->paginate($perPage);
    }

    public function createInstrument(Association $association, array $data): InventoryInstrument
    {
        return $association->inventoryInstruments()->create([
            'instrument_type_id'   => $data['instrument_type_id'] ?? null,
            'name'                 => $data['name'],
            'brand'                => $data['brand'] ?? null,
            'number'               => $data['number'] ?? null,
            'serial_number'        => $data['serial_number'] ?? null,
            'description'          => $data['description'] ?? null,
            'purchase_year'        => $data['purchase_year'] ?? null,
            'assigned_member_id'   => $data['assigned_member_id'] ?? null,
            'assigned_custom_name' => empty($data['assigned_member_id']) ? ($data['assigned_custom_name'] ?? null) : null,
            'custom_attributes'    => $data['custom_attributes'] ?? null,
        ]);
    }

    public function updateInstrument(InventoryInstrument $instrument, array $data): InventoryInstrument
    {
        $instrument->update([
            'instrument_type_id'   => $data['instrument_type_id'] ?? $instrument->instrument_type_id,
            'name'                 => $data['name'] ?? $instrument->name,
            'brand'                => array_key_exists('brand', $data) ? $data['brand'] : $instrument->brand,
            'number'               => array_key_exists('number', $data) ? $data['number'] : $instrument->number,
            'serial_number'        => array_key_exists('serial_number', $data) ? $data['serial_number'] : $instrument->serial_number,
            'description'          => array_key_exists('description', $data) ? $data['description'] : $instrument->description,
            'purchase_year'        => array_key_exists('purchase_year', $data) ? $data['purchase_year'] : $instrument->purchase_year,
            'assigned_member_id'   => array_key_exists('assigned_member_id', $data) ? $data['assigned_member_id'] : $instrument->assigned_member_id,
            'assigned_custom_name' => !empty($data['assigned_member_id'])
                ? null
                : (array_key_exists('assigned_custom_name', $data) ? $data['assigned_custom_name'] : $instrument->assigned_custom_name),
            'custom_attributes'    => array_key_exists('custom_attributes', $data) ? $data['custom_attributes'] : $instrument->custom_attributes,
        ]);

        return $instrument->fresh(['instrumentType', 'assignedMember.associationUser.user', 'files']);
    }

    public function deleteInstrument(InventoryInstrument $instrument): void
    {
        foreach ($instrument->files as $file) {
            $this->deleteFile(Storage::disk('public'), $file->path);
        }
        $instrument->delete();
    }

    public function addInstrumentFile(InventoryInstrument $instrument, UploadedFile $file, string $type): InventoryInstrumentFile
    {
        $dir  = "inventory/instruments/{$instrument->id}";
        $path = $file->store($dir, 'public');

        $sortOrder = $instrument->files()->max('sort_order') + 1;

        return $instrument->files()->create([
            'type'          => $type,
            'path'          => $path,
            'original_name' => $file->getClientOriginalName(),
            'size'          => $file->getSize(),
            'mime_type'     => $file->getMimeType(),
            'sort_order'    => $sortOrder,
        ]);
    }

    public function deleteInstrumentFile(InventoryInstrumentFile $file): void
    {
        $this->deleteFile(Storage::disk('public'), $file->path);
        $file->delete();
    }

    // ─── Inventory Categories ──────────────────────────────────────────────

    public function listCategories(Association $association): array
    {
        $roots = $association->inventoryCategories()
            ->whereNull('parent_id')
            ->with([
                'children' => fn ($q) => $q->withCount('items')->orderBy('sort_order')->orderBy('name'),
            ])
            ->withCount('items')
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get();

        return $roots->all();
    }

    public function createCategory(Association $association, array $data): InventoryCategory
    {
        if (!empty($data['parent_id'])) {
            $parent = $association->inventoryCategories()->findOrFail($data['parent_id']);
            if ($parent->parent_id !== null) {
                abort(422, 'Solo se permiten dos niveles de categorías.');
            }
        }

        return $association->inventoryCategories()->create([
            'parent_id'   => $data['parent_id'] ?? null,
            'name'        => $data['name'],
            'icon'        => $data['icon'] ?? null,
            'description' => $data['description'] ?? null,
            'sort_order'  => $data['sort_order'] ?? 0,
        ]);
    }

    public function updateCategory(InventoryCategory $category, array $data): InventoryCategory
    {
        $category->update([
            'name'        => $data['name'] ?? $category->name,
            'icon'        => array_key_exists('icon', $data) ? $data['icon'] : $category->icon,
            'description' => array_key_exists('description', $data) ? $data['description'] : $category->description,
            'sort_order'  => $data['sort_order'] ?? $category->sort_order,
        ]);
        return $category->fresh();
    }

    public function deleteCategory(InventoryCategory $category): void
    {
        $category->children()->each(fn ($child) => $child->delete());
        $category->delete();
    }

    // ─── Inventory Items ───────────────────────────────────────────────────

    public function listItems(Association $association, InventoryCategory $category, array $filters = []): LengthAwarePaginator
    {
        $query = $category->items()
            ->with(['files'])
            ->orderBy('name');

        if (!empty($filters['search'])) {
            $term = '%' . strtolower($filters['search']) . '%';
            $query->whereRaw('LOWER(name) LIKE ?', [$term]);
        }

        $perPage = (int) ($filters['per_page'] ?? 50);
        if ($perPage <= 0) {
            $perPage = 50;
        }
        if ($perPage > 5000) {
            $perPage = 5000;
        }

        return $query->paginate($perPage);
    }

    public function createItem(Association $association, InventoryCategory $category, array $data): InventoryItem
    {
        return $association->inventoryItems()->create([
            'category_id'       => $category->id,
            'name'              => $data['name'],
            'brand'             => $data['brand'] ?? null,
            'description'       => $data['description'] ?? null,
            'quantity'          => $data['quantity'] ?? 1,
            'serial_number'     => $data['serial_number'] ?? null,
            'purchase_year'     => $data['purchase_year'] ?? null,
            'custom_attributes' => $data['custom_attributes'] ?? null,
        ]);
    }

    public function updateItem(InventoryItem $item, array $data): InventoryItem
    {
        $item->update([
            'name'              => $data['name'] ?? $item->name,
            'brand'             => array_key_exists('brand', $data) ? $data['brand'] : $item->brand,
            'description'       => array_key_exists('description', $data) ? $data['description'] : $item->description,
            'quantity'          => $data['quantity'] ?? $item->quantity,
            'serial_number'     => array_key_exists('serial_number', $data) ? $data['serial_number'] : $item->serial_number,
            'purchase_year'     => array_key_exists('purchase_year', $data) ? $data['purchase_year'] : $item->purchase_year,
            'category_id'       => $data['category_id'] ?? $item->category_id,
            'custom_attributes' => array_key_exists('custom_attributes', $data) ? $data['custom_attributes'] : $item->custom_attributes,
        ]);
        return $item->fresh(['files']);
    }

    public function deleteItem(InventoryItem $item): void
    {
        foreach ($item->files as $file) {
            $this->deleteFile(Storage::disk('public'), $file->path);
        }
        $item->delete();
    }

    public function addItemFile(InventoryItem $item, UploadedFile $file, string $type): InventoryItemFile
    {
        $dir  = "inventory/items/{$item->id}";
        $path = $file->store($dir, 'public');

        $sortOrder = $item->files()->max('sort_order') + 1;

        return $item->files()->create([
            'type'          => $type,
            'path'          => $path,
            'original_name' => $file->getClientOriginalName(),
            'size'          => $file->getSize(),
            'mime_type'     => $file->getMimeType(),
            'sort_order'    => $sortOrder,
        ]);
    }

    public function deleteItemFile(InventoryItemFile $file): void
    {
        $this->deleteFile(Storage::disk('public'), $file->path);
        $file->delete();
    }

    // ─── Helpers ───────────────────────────────────────────────────────────

    private function deleteFile($disk, string $path): void
    {
        if ($path && $disk->exists($path)) {
            $disk->delete($path);
        }
    }
}
