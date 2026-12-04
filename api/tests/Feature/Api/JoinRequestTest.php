<?php

namespace Tests\Feature\Api;

use App\Models\AssociationUser;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class JoinRequestTest extends TestCase
{
    use RefreshDatabase;

    public function test_user_requests_to_join_and_admin_accepts(): void
    {
        $association = $this->createAssociation(['name' => 'Banda', 'slug' => 'banda']);
        $admin = $this->userOf($this->createMember($association, AssociationUser::ROLE_ADMIN));
        $applicant = User::factory()->create();

        $requestId = $this->actingAs($applicant)
            ->postJson('/api/associations/join-request', ['slug' => ' BANDA '])
            ->assertCreated()
            ->json('join_request.id');

        // No se puede duplicar una solicitud pendiente.
        $this->actingAs($applicant)->postJson('/api/associations/join-request', ['slug' => 'banda'])
            ->assertUnprocessable();

        $this->actingAs($admin)->getJson('/api/associations/banda/join-requests')
            ->assertOk()
            ->assertJsonCount(1, 'join_requests')
            ->assertJsonPath('join_requests.0.user.email', $applicant->email);

        $this->actingAs($admin)->postJson("/api/associations/banda/join-requests/{$requestId}/accept")
            ->assertOk()
            ->assertJsonPath('join_request.status', 'accepted');

        $this->assertDatabaseHas('association_user', ['user_id' => $applicant->id, 'role' => 'member']);
        $this->actingAs($applicant)->getJson('/api/associations/banda')->assertOk();

        // Una solicitud ya procesada no se puede volver a procesar.
        $this->actingAs($admin)->postJson("/api/associations/banda/join-requests/{$requestId}/accept")
            ->assertNotFound();
    }

    public function test_rejected_request_can_be_reopened(): void
    {
        $association = $this->createAssociation(['name' => 'Banda', 'slug' => 'banda']);
        $admin = $this->userOf($this->createMember($association, AssociationUser::ROLE_OWNER));
        $applicant = User::factory()->create();

        $requestId = $this->actingAs($applicant)
            ->postJson('/api/associations/join-request', ['slug' => 'banda'])->json('join_request.id');

        $this->actingAs($admin)->postJson("/api/associations/banda/join-requests/{$requestId}/reject")
            ->assertOk()->assertJsonPath('join_request.status', 'rejected');

        $this->assertDatabaseMissing('association_user', ['user_id' => $applicant->id]);

        $this->actingAs($admin)->getJson('/api/associations/banda/join-requests')->assertJsonCount(0, 'join_requests');
        $this->actingAs($admin)->getJson('/api/associations/banda/join-requests?status=all')->assertJsonCount(1, 'join_requests');

        $this->actingAs($applicant)->postJson('/api/associations/join-request', ['slug' => 'banda'])
            ->assertCreated()->assertJsonPath('join_request.status', 'pending');
    }

    public function test_existing_members_cannot_request_to_join(): void
    {
        $association = $this->createAssociation(['name' => 'Banda', 'slug' => 'banda']);
        $member = $this->userOf($this->createMember($association));

        $this->actingAs($member)->postJson('/api/associations/join-request', ['slug' => 'banda'])
            ->assertUnprocessable();
    }
}
