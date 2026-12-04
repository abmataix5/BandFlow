<?php

namespace Tests\Feature\Api;

use App\Models\Association;
use App\Models\AssociationUser;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class AssociationTest extends TestCase
{
    use RefreshDatabase;

    public function test_creator_becomes_owner_with_member_profile(): void
    {
        $user = User::factory()->create();

        $response = $this->actingAs($user)->postJson('/api/associations', ['name' => 'Unió Musical']);

        $response->assertCreated()
            ->assertJsonPath('association.slug', 'unio-musical')
            ->assertJsonPath('association.role', 'owner')
            ->assertJsonStructure(['association' => ['invite_code']]);

        $this->assertDatabaseHas('association_user', ['user_id' => $user->id, 'role' => 'owner']);
        $this->assertDatabaseCount('members', 1);
    }

    public function test_slug_collisions_get_a_numeric_suffix(): void
    {
        $this->createAssociation(['name' => 'Unió Musical', 'slug' => 'unio-musical']);

        $this->actingAs(User::factory()->create())
            ->postJson('/api/associations', ['name' => 'Unió Musical'])
            ->assertCreated()
            ->assertJsonPath('association.slug', 'unio-musical-1');
    }

    public function test_index_only_lists_own_associations_with_role(): void
    {
        $mine = $this->createAssociation(['name' => 'Mía']);
        $this->createAssociation(['name' => 'Ajena']);
        $member = $this->createMember($mine, AssociationUser::ROLE_ADMIN);

        $this->actingAs($this->userOf($member))->getJson('/api/associations')
            ->assertOk()
            ->assertJsonCount(1, 'associations')
            ->assertJsonPath('associations.0.name', 'Mía')
            ->assertJsonPath('associations.0.role', 'admin');
    }

    public function test_association_resolves_by_id_or_slug(): void
    {
        $association = $this->createAssociation(['name' => 'Banda', 'slug' => 'banda']);
        $user = $this->userOf($this->createMember($association));

        $this->actingAs($user)->getJson("/api/associations/{$association->id}")->assertOk();
        $this->actingAs($user)->getJson('/api/associations/banda')
            ->assertOk()
            ->assertJsonPath('association.role', 'member')
            ->assertJsonMissingPath('association.invite_code');
    }

    public function test_non_members_get_404_for_foreign_associations(): void
    {
        $association = $this->createAssociation();
        $outsider = User::factory()->create();

        $this->actingAs($outsider)->getJson("/api/associations/{$association->slug}")->assertNotFound();
        $this->actingAs($outsider)->getJson("/api/associations/{$association->slug}/members")->assertNotFound();
        $this->actingAs($outsider)->postJson("/api/associations/{$association->slug}/events", [])->assertNotFound();
    }

    public function test_plain_members_cannot_manage(): void
    {
        $association = $this->createAssociation();
        $user = $this->userOf($this->createMember($association));

        $this->actingAs($user)->putJson("/api/associations/{$association->slug}", ['name' => 'Hack'])->assertForbidden();
        $this->actingAs($user)->getJson("/api/associations/{$association->slug}/join-requests")->assertForbidden();
        $this->actingAs($user)->postJson("/api/associations/{$association->slug}/members", [])->assertForbidden();
        $this->actingAs($user)->postJson("/api/associations/{$association->slug}/inventory/categories", ['name' => 'X'])->assertForbidden();
    }

    public function test_admin_can_update_profile_and_replace_logo(): void
    {
        Storage::fake('public');
        $association = $this->createAssociation(['name' => 'Banda', 'slug' => 'banda']);
        $admin = $this->userOf($this->createMember($association, AssociationUser::ROLE_ADMIN));

        $first = $this->actingAs($admin)->post('/api/associations/banda', [
            '_method'   => 'PUT',
            'name'      => 'Banda Nueva',
            'year_born' => '',
            'logo'      => UploadedFile::fake()->image('logo.png'),
        ], ['Accept' => 'application/json']);

        $first->assertOk()
            ->assertJsonPath('association.name', 'Banda Nueva')
            ->assertJsonPath('association.slug', 'banda')
            ->assertJsonPath('association.role', 'admin');

        $firstLogo = Association::first()->logo;
        Storage::disk('public')->assertExists($firstLogo);

        $this->actingAs($admin)->post('/api/associations/banda', [
            '_method' => 'PUT',
            'logo'    => UploadedFile::fake()->image('otro.png'),
        ], ['Accept' => 'application/json'])->assertOk();

        Storage::disk('public')->assertMissing($firstLogo);
    }

    public function test_slug_must_be_unique_on_update(): void
    {
        $this->createAssociation(['name' => 'Otra', 'slug' => 'otra']);
        $association = $this->createAssociation(['name' => 'Banda', 'slug' => 'banda']);
        $admin = $this->userOf($this->createMember($association, AssociationUser::ROLE_OWNER));

        $this->actingAs($admin)->putJson('/api/associations/banda', ['slug' => 'otra'])
            ->assertUnprocessable()->assertJsonValidationErrors('slug');

        $this->actingAs($admin)->putJson('/api/associations/banda', ['slug' => 'banda'])->assertOk();
    }

    public function test_public_endpoint_exposes_only_basic_data(): void
    {
        $this->createAssociation(['name' => 'Banda', 'slug' => 'banda', 'email' => 'privado@example.com']);

        $this->getJson('/api/associations/public/BANDA')
            ->assertOk()
            ->assertExactJson(['success' => true, 'association' => ['slug' => 'banda', 'name' => 'Banda', 'logo' => null]]);

        $this->getJson('/api/associations/public/nope')->assertNotFound();
    }
}
