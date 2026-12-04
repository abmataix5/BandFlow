<?php

namespace Tests\Feature\Api;

use App\Models\AssociationUser;
use App\Models\Instrument;
use App\Models\InventoryItem;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class InventoryTest extends TestCase
{
    use RefreshDatabase;

    public function test_instrument_crud_and_search(): void
    {
        $association = $this->createAssociation();
        $admin = $this->createMember($association, AssociationUser::ROLE_ADMIN);
        $type = Instrument::create(['name' => 'Trompeta', 'family' => 'viento_metal']);
        $url = "/api/associations/{$association->slug}/inventory/instruments";

        $id = $this->actingAs($this->userOf($admin))->postJson($url, [
            'name'                 => 'Trompeta 1',
            'instrument_type_id'   => $type->id,
            'brand'                => 'Yamaha',
            'assigned_member_id'   => $admin->id,
            'assigned_custom_name' => 'se ignora si hay miembro',
            'custom_attributes'    => [['label' => 'Estado', 'value' => 'Bueno']],
        ])->assertCreated()
            ->assertJsonPath('instrument.instrument_type.name', 'Trompeta')
            ->assertJsonPath('instrument.assigned_member.id', $admin->id)
            ->assertJsonPath('instrument.assigned_custom_name', null)
            ->assertJsonPath('instrument.files', [])
            ->json('instrument.id');

        $this->actingAs($this->userOf($admin))->postJson($url, ['name' => 'Bombo'])->assertCreated();

        $this->actingAs($this->userOf($admin))->getJson("$url?search=yama")
            ->assertOk()
            ->assertJsonCount(1, 'instruments')
            ->assertJsonPath('pagination.total', 1)
            ->assertJsonPath('type_counts.'.$type->id, 1);

        $this->actingAs($this->userOf($admin))->patchJson("$url/$id", ['brand' => null, 'assigned_member_id' => null, 'assigned_custom_name' => 'Aula 2'])
            ->assertOk()
            ->assertJsonPath('instrument.name', 'Trompeta 1')
            ->assertJsonPath('instrument.brand', null)
            ->assertJsonPath('instrument.assigned_custom_name', 'Aula 2');

        $this->actingAs($this->userOf($admin))->deleteJson("$url/$id")->assertOk();
        $this->assertSoftDeleted('inventory_instruments', ['id' => $id]);
    }

    public function test_instrument_cannot_be_assigned_to_foreign_member(): void
    {
        $association = $this->createAssociation();
        $admin = $this->userOf($this->createMember($association, AssociationUser::ROLE_ADMIN));
        $foreign = $this->createMember($this->createAssociation());

        $this->actingAs($admin)->postJson("/api/associations/{$association->slug}/inventory/instruments", [
            'name' => 'Tuba', 'assigned_member_id' => $foreign->id,
        ])->assertUnprocessable()->assertJsonValidationErrors('assigned_member_id');
    }

    public function test_file_uploads_accept_photos_and_documents_but_not_scripts(): void
    {
        Storage::fake('public');
        $association = $this->createAssociation();
        $admin = $this->userOf($this->createMember($association, AssociationUser::ROLE_ADMIN));
        $instrument = $association->inventoryInstruments()->create(['name' => 'Tuba']);
        $url = "/api/associations/{$association->slug}/inventory/instruments/{$instrument->id}/files";

        $fileId = $this->actingAs($admin)->postJson($url, [
            'type' => 'photo', 'file' => UploadedFile::fake()->image('tuba.png'),
        ])->assertCreated()->assertJsonPath('file.type', 'photo')->json('file.id');

        $this->actingAs($admin)->postJson($url, [
            'type' => 'file', 'file' => UploadedFile::fake()->create('factura.pdf', 100, 'application/pdf'),
        ])->assertCreated()->assertJsonPath('file.sort_order', 2);

        $this->actingAs($admin)->postJson($url, [
            'type' => 'photo', 'file' => UploadedFile::fake()->create('doc.pdf', 100, 'application/pdf'),
        ])->assertUnprocessable();

        foreach (['shell.php' => 'application/x-php', 'page.html' => 'text/html', 'logo.svg' => 'image/svg+xml'] as $name => $mime) {
            $this->actingAs($admin)->postJson($url, [
                'type' => 'file', 'file' => UploadedFile::fake()->create($name, 10, $mime),
            ])->assertUnprocessable();
        }

        $path = $instrument->files()->find($fileId)->path;
        Storage::disk('public')->assertExists($path);

        $this->actingAs($admin)->deleteJson("$url/$fileId")->assertOk();
        Storage::disk('public')->assertMissing($path);
    }

    public function test_categories_allow_two_levels_and_cascade_on_delete(): void
    {
        $association = $this->createAssociation();
        $admin = $this->userOf($this->createMember($association, AssociationUser::ROLE_ADMIN));
        $url = "/api/associations/{$association->slug}/inventory/categories";

        $rootId = $this->actingAs($admin)->postJson($url, ['name' => 'Aulas', 'icon' => '🏫'])
            ->assertCreated()->json('category.id');
        $childId = $this->actingAs($admin)->postJson($url, ['name' => 'Mobiliario', 'parent_id' => $rootId])
            ->assertCreated()->json('category.id');

        $this->actingAs($admin)->postJson($url, ['name' => 'Sillas', 'parent_id' => $childId])->assertUnprocessable();

        $foreignRoot = $this->createAssociation()->inventoryCategories()->create(['name' => 'Ajena']);
        $this->actingAs($admin)->postJson($url, ['name' => 'X', 'parent_id' => $foreignRoot->id])->assertUnprocessable();

        $itemId = $this->actingAs($admin)->postJson("$url/$childId/items", ['name' => 'Silla', 'quantity' => 40])
            ->assertCreated()->assertJsonPath('item.quantity', 40)->json('item.id');

        $this->actingAs($admin)->getJson($url)
            ->assertOk()
            ->assertJsonCount(1, 'categories')
            ->assertJsonPath('categories.0.items_count', 0)
            ->assertJsonPath('categories.0.children.0.items_count', 1);

        $this->actingAs($admin)->patchJson("$url/$rootId", ['name' => 'Aulas y salas'])
            ->assertOk()->assertJsonPath('category.name', 'Aulas y salas');

        $this->actingAs($admin)->deleteJson("$url/$rootId")->assertOk();

        $this->assertSoftDeleted('inventory_categories', ['id' => $rootId]);
        $this->assertSoftDeleted('inventory_categories', ['id' => $childId]);
        $this->assertSoftDeleted('inventory_items', ['id' => $itemId]);
    }

    public function test_items_can_be_updated_and_moved_only_within_the_association(): void
    {
        $association = $this->createAssociation();
        $admin = $this->userOf($this->createMember($association, AssociationUser::ROLE_ADMIN));
        $from = $association->inventoryCategories()->create(['name' => 'Almacén']);
        $to = $association->inventoryCategories()->create(['name' => 'Escenario']);
        $foreign = $this->createAssociation()->inventoryCategories()->create(['name' => 'Ajena']);
        $item = InventoryItem::create(['association_id' => $association->id, 'category_id' => $from->id, 'name' => 'Atril']);
        $url = "/api/associations/{$association->slug}/inventory/items/{$item->id}";

        $this->actingAs($admin)->patchJson($url, ['category_id' => $foreign->id])->assertUnprocessable();

        $this->actingAs($admin)->patchJson($url, ['name' => 'Atril plegable', 'category_id' => $to->id])
            ->assertOk()
            ->assertJsonPath('item.name', 'Atril plegable')
            ->assertJsonPath('item.category_id', $to->id);

        $this->actingAs($admin)->getJson("/api/associations/{$association->slug}/inventory/categories/{$to->id}/items?search=atril")
            ->assertOk()->assertJsonCount(1, 'items');

        $this->actingAs($admin)->deleteJson($url)->assertOk();
        $this->assertSoftDeleted('inventory_items', ['id' => $item->id]);
    }

    public function test_inventory_is_scoped_to_the_association(): void
    {
        $association = $this->createAssociation();
        $admin = $this->userOf($this->createMember($association, AssociationUser::ROLE_ADMIN));
        $foreign = $this->createAssociation()->inventoryInstruments()->create(['name' => 'Ajeno']);
        $url = "/api/associations/{$association->slug}/inventory/instruments/{$foreign->id}";

        $this->actingAs($admin)->getJson($url)->assertNotFound();
        $this->actingAs($admin)->patchJson($url, ['name' => 'Hack'])->assertNotFound();
        $this->actingAs($admin)->deleteJson($url)->assertNotFound();
    }
}
