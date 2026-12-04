<?php

namespace App\Services;

use App\Models\Association;
use App\Models\InventoryCategory;
use App\Models\InventoryInstrument;
use App\Models\InventoryInstrumentFile;
use App\Models\InventoryItem;
use App\Models\InventoryItemFile;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Relations\Relation;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class InventoryService
{
    private const DISK = 'public';

    private const MAX_PER_PAGE = 5000;

    private const INSTRUMENT_RELATIONS = ['instrumentType', 'assignedMember.associationUser.user', 'files'];

    private const INSTRUMENT_FIELDS = [
        'instrument_type_id', 'name', 'brand', 'number', 'serial_number', 'description',
        'purchase_year', 'assigned_member_id', 'assigned_custom_name', 'custom_attributes',
    ];

    private const ITEM_FIELDS = [
        'name', 'brand', 'description', 'quantity', 'serial_number',
        'purchase_year', 'category_id', 'custom_attributes',
    ];

    // ─── Instrumentos ──────────────────────────────────────────────────────

    public function listInstruments(Association $association, array $filters = []): LengthAwarePaginator
    {
        return $association->inventoryInstruments()
            ->with(self::INSTRUMENT_RELATIONS)
            ->when($filters['search'] ?? null, fn ($q, string $search) => $this->search($q, $search, ['name', 'brand', 'serial_number']))
            ->when($filters['instrument_type_id'] ?? null, fn ($q, $typeId) => $q->where('instrument_type_id', $typeId))
            ->orderBy('name')
            ->paginate($this->perPage($filters, 30));
    }

    /**
     * Totales por tipo de instrumento (sin filtros aplicados).
     *
     * @return array<int|string, int>
     */
    public function instrumentTypeCounts(Association $association): array
    {
        return $association->inventoryInstruments()
            ->toBase()
            ->selectRaw('instrument_type_id, count(*) as total')
            ->groupBy('instrument_type_id')
            ->pluck('total', 'instrument_type_id')
            ->all();
    }

    public function findInstrument(Association $association, int $instrumentId): InventoryInstrument
    {
        return $association->inventoryInstruments()->with(self::INSTRUMENT_RELATIONS)->findOrFail($instrumentId);
    }

    public function createInstrument(Association $association, array $data): InventoryInstrument
    {
        $instrument = $association->inventoryInstruments()->create(
            $this->normalizeAssignment(Arr::only($data, self::INSTRUMENT_FIELDS))
        );

        return $instrument->load(self::INSTRUMENT_RELATIONS);
    }

    public function updateInstrument(InventoryInstrument $instrument, array $data): InventoryInstrument
    {
        $attributes = Arr::only($data, self::INSTRUMENT_FIELDS);

        // El nombre es obligatorio: un null explícito no lo borra.
        if (($attributes['name'] ?? null) === null) {
            unset($attributes['name']);
        }

        $instrument->update($this->normalizeAssignment($attributes));

        return $instrument->fresh(self::INSTRUMENT_RELATIONS);
    }

    public function deleteInstrument(InventoryInstrument $instrument): void
    {
        $this->deleteStoredFiles($instrument->files);
        $instrument->delete();
    }

    public function addInstrumentFile(InventoryInstrument $instrument, UploadedFile $file, string $type): InventoryInstrumentFile
    {
        return $this->storeFile($instrument, "inventory/instruments/{$instrument->id}", $file, $type);
    }

    // ─── Categorías ────────────────────────────────────────────────────────

    /**
     * Categorías raíz con sus subcategorías y el recuento de ítems.
     *
     * @return Collection<int, InventoryCategory>
     */
    public function listCategories(Association $association): Collection
    {
        return $association->inventoryCategories()
            ->whereNull('parent_id')
            ->with(['children' => fn ($q) => $q->withCount('items')])
            ->withCount('items')
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get();
    }

    public function createCategory(Association $association, array $data): InventoryCategory
    {
        if (! empty($data['parent_id'])) {
            $parent = $association->inventoryCategories()->find($data['parent_id']);

            if (! $parent) {
                abort(422, __('La categoría padre no existe en esta asociación.'));
            }

            if (! $parent->isRoot()) {
                abort(422, __('Solo se permiten dos niveles de categorías.'));
            }
        }

        return $association->inventoryCategories()->create([
            'parent_id'   => $data['parent_id'] ?? null,
            'name'        => $data['name'],
            'icon'        => $data['icon'] ?? null,
            'description' => $data['description'] ?? null,
            'sort_order'  => $data['sort_order'] ?? 0,
        ])->load('children');
    }

    public function updateCategory(InventoryCategory $category, array $data): InventoryCategory
    {
        $attributes = Arr::only($data, ['name', 'icon', 'description', 'sort_order']);

        // name y sort_order no admiten null en base de datos.
        foreach (['name', 'sort_order'] as $required) {
            if (array_key_exists($required, $attributes) && $attributes[$required] === null) {
                unset($attributes[$required]);
            }
        }

        $category->update($attributes);

        return $category;
    }

    /**
     * Elimina la categoría junto con sus subcategorías y los ítems que contienen.
     */
    public function deleteCategory(InventoryCategory $category): void
    {
        DB::transaction(function () use ($category) {
            $categoryIds = $category->children()->pluck('id')->push($category->id);

            InventoryItem::whereIn('category_id', $categoryIds)->delete();
            InventoryCategory::whereIn('id', $categoryIds)->delete();
        });
    }

    // ─── Ítems ─────────────────────────────────────────────────────────────

    public function listItems(InventoryCategory $category, array $filters = []): LengthAwarePaginator
    {
        return $category->items()
            ->with('files')
            ->when($filters['search'] ?? null, fn ($q, string $search) => $this->search($q, $search, ['name']))
            ->paginate($this->perPage($filters, 50));
    }

    public function createItem(Association $association, InventoryCategory $category, array $data): InventoryItem
    {
        $item = $association->inventoryItems()->create([
            ...Arr::only($data, self::ITEM_FIELDS),
            'category_id' => $category->id,
            'quantity'    => $data['quantity'] ?? 1,
        ]);

        return $item->load('files');
    }

    public function updateItem(Association $association, InventoryItem $item, array $data): InventoryItem
    {
        $attributes = Arr::only($data, self::ITEM_FIELDS);

        // Columnas NOT NULL: un null explícito mantiene el valor actual.
        foreach (['name', 'quantity', 'category_id'] as $required) {
            if (array_key_exists($required, $attributes) && $attributes[$required] === null) {
                unset($attributes[$required]);
            }
        }

        if (isset($attributes['category_id']) && (int) $attributes['category_id'] !== $item->category_id
            && ! $association->inventoryCategories()->whereKey($attributes['category_id'])->exists()) {
            abort(422, __('La categoría no pertenece a esta asociación.'));
        }

        $item->update($attributes);

        return $item->fresh('files');
    }

    public function deleteItem(InventoryItem $item): void
    {
        $this->deleteStoredFiles($item->files);
        $item->delete();
    }

    public function addItemFile(InventoryItem $item, UploadedFile $file, string $type): InventoryItemFile
    {
        return $this->storeFile($item, "inventory/items/{$item->id}", $file, $type);
    }

    // ─── Archivos ──────────────────────────────────────────────────────────

    public function deleteFile(InventoryInstrumentFile|InventoryItemFile $file): void
    {
        Storage::disk(self::DISK)->delete($file->path);
        $file->delete();
    }

    private function storeFile(InventoryInstrument|InventoryItem $owner, string $directory, UploadedFile $file, string $type): InventoryInstrumentFile|InventoryItemFile
    {
        $path = $file->store($directory, self::DISK);

        return $owner->files()->create([
            'type'          => $type,
            'path'          => $path,
            'original_name' => $file->getClientOriginalName(),
            'size'          => $file->getSize(),
            'mime_type'     => $file->getMimeType(),
            'sort_order'    => ((int) $owner->files()->max('sort_order')) + 1,
        ]);
    }

    private function deleteStoredFiles(iterable $files): void
    {
        $paths = collect($files)->pluck('path')->filter()->all();

        if ($paths !== []) {
            Storage::disk(self::DISK)->delete($paths);
        }
    }

    // ─── Helpers ───────────────────────────────────────────────────────────

    /**
     * Un instrumento se asigna a un miembro o a un nombre libre, nunca a ambos.
     */
    private function normalizeAssignment(array $attributes): array
    {
        if (! empty($attributes['assigned_member_id'])) {
            $attributes['assigned_custom_name'] = null;
        }

        return $attributes;
    }

    /**
     * @param  list<string>  $columns
     */
    private function search(Builder|Relation $query, string $search, array $columns): void
    {
        $like = '%'.addcslashes(trim($search), '%_\\').'%';

        $query->where(function (Builder $q) use ($columns, $like) {
            foreach ($columns as $column) {
                $q->orWhereLike($column, $like);
            }
        });
    }

    private function perPage(array $filters, int $default): int
    {
        $perPage = (int) ($filters['per_page'] ?? $default);

        return $perPage > 0 ? min($perPage, self::MAX_PER_PAGE) : $default;
    }
}
