<?php

namespace Tests\Feature\Api;

use App\Mail\MemberInvitationMail;
use App\Models\AssociationUser;
use App\Models\Instrument;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class MemberTest extends TestCase
{
    use RefreshDatabase;

    public function test_list_returns_summary_and_pagination(): void
    {
        $association = $this->createAssociation();
        $admin = $this->createMember($association, AssociationUser::ROLE_ADMIN, ['first_name' => 'Zoe', 'last_name' => 'Admin']);
        $this->createMember($association, userAttributes: ['first_name' => 'Ana', 'last_name' => 'Ramírez Díaz']);
        $inactive = $this->createMember($association, userAttributes: ['first_name' => 'Luis', 'last_name' => 'Mora']);
        $inactive->update(['status' => 'inactive']);

        $this->actingAs($this->userOf($admin))->getJson("/api/associations/{$association->slug}/members?per_page=15")
            ->assertOk()
            ->assertJsonPath('summary', ['active' => 2, 'inactive' => 1, 'on_leave' => 0])
            ->assertJsonPath('pagination.total', 3)
            ->assertJsonPath('members.0.name', 'Ana Ramírez Díaz');
    }

    public function test_list_filters_by_full_name_instrument_and_tenure(): void
    {
        $association = $this->createAssociation();
        $admin = $this->userOf($this->createMember($association, AssociationUser::ROLE_ADMIN, ['first_name' => 'Zoe', 'last_name' => 'Admin']));
        $ana = $this->createMember($association, userAttributes: ['first_name' => 'Ana', 'last_name' => 'Ramírez Díaz']);
        $luis = $this->createMember($association, userAttributes: ['first_name' => 'Luis', 'last_name' => 'Mora']);

        $trumpet = Instrument::create(['name' => 'Trompeta', 'family' => 'viento_metal']);
        $ana->instruments()->attach($trumpet, ['is_primary' => true]);
        $ana->update(['membership_since' => now()->subYears(12)]);
        $luis->update(['membership_since' => now()->subYears(2)]);

        $url = "/api/associations/{$association->slug}/members";

        $this->actingAs($admin)->getJson("$url?name=ana+ram")
            ->assertJsonCount(1, 'members')->assertJsonPath('members.0.id', $ana->id);

        $this->actingAs($admin)->getJson("$url?instrument_id={$trumpet->id}")
            ->assertJsonCount(1, 'members')
            ->assertJsonPath('members.0.instruments.0.is_primary', true);

        $this->actingAs($admin)->getJson("$url?tenure=silver")
            ->assertJsonCount(1, 'members')->assertJsonPath('members.0.id', $ana->id);

        $this->actingAs($admin)->getJson("$url?tenure=bronze")
            ->assertJsonCount(1, 'members')->assertJsonPath('members.0.id', $luis->id);

        $this->actingAs($admin)->getJson("$url?per_page=all")
            ->assertJsonCount(3, 'members')->assertJsonPath('pagination', null);
    }

    public function test_list_filters_by_status_and_sorts(): void
    {
        $association = $this->createAssociation();
        $admin = $this->userOf($this->createMember($association, AssociationUser::ROLE_ADMIN, ['first_name' => 'Zoe', 'last_name' => 'Admin']));
        $ana = $this->createMember($association, userAttributes: ['first_name' => 'Ana', 'last_name' => 'Ramírez']);
        $luis = $this->createMember($association, userAttributes: ['first_name' => 'Luis', 'last_name' => 'Belda']);
        $luis->update(['status' => 'on_leave', 'membership_since' => now()->subYears(30)]);
        $ana->update(['membership_since' => now()->subYears(5)]);

        $tuba = Instrument::create(['name' => 'Tuba', 'family' => 'viento_metal']);
        $flauta = Instrument::create(['name' => 'Flauta', 'family' => 'viento_madera']);
        $ana->instruments()->attach($tuba, ['is_primary' => true]);
        $ana->instruments()->attach($flauta, ['is_primary' => false]);
        $luis->instruments()->attach($flauta, ['is_primary' => true]);

        $url = "/api/associations/{$association->slug}/members";

        $this->actingAs($admin)->getJson("$url?status=on_leave")
            ->assertJsonCount(1, 'members')->assertJsonPath('members.0.id', $luis->id)
            // El resumen siempre cuenta toda la asociación, no solo lo filtrado.
            ->assertJsonPath('summary', ['active' => 2, 'inactive' => 0, 'on_leave' => 1])
            ->assertJsonPath('instruments', [
                ['id' => $flauta->id, 'name' => 'Flauta', 'family' => 'viento_madera', 'count' => 2],
                ['id' => $tuba->id, 'name' => 'Tuba', 'family' => 'viento_metal', 'count' => 1],
            ]);

        $ids = fn (string $sort) => collect($this->actingAs($admin)->getJson("$url?sort=$sort")->assertOk()->json('members'))->pluck('id')->all();

        $zoe = $association->members()->whereNotIn('members.id', [$ana->id, $luis->id])->value('members.id');

        $this->assertSame([$ana->id, $luis->id, $zoe], $ids('first_name'));
        $this->assertSame([$zoe, $luis->id, $ana->id], $ids('last_name'));
        // Por instrumento principal; quien no tiene ninguno, al final.
        $this->assertSame([$luis->id, $ana->id, $zoe], $ids('instrument'));
        // Más antiguos primero; sin fecha, al final.
        $this->assertSame([$luis->id, $ana->id, $zoe], $ids('tenure'));

        $this->actingAs($admin)->getJson("$url?status=nope&sort=nope")->assertUnprocessable();
    }

    public function test_admin_creates_member_and_invitation_is_sent(): void
    {
        Mail::fake();
        $association = $this->createAssociation();
        $admin = $this->userOf($this->createMember($association, AssociationUser::ROLE_ADMIN));

        $this->actingAs($admin)->postJson("/api/associations/{$association->slug}/members", [
            'name'  => 'Nuevo Músico',
            'email' => 'Nuevo@Example.com',
            'level' => 'amateur',
        ])->assertCreated()
            ->assertJsonPath('member.email', 'nuevo@example.com')
            ->assertJsonPath('member.role', 'member')
            ->assertJsonPath('member.payment_percentage', 100);

        Mail::assertSent(MemberInvitationMail::class, fn ($mail) => $mail->hasTo('nuevo@example.com'));

        // No se puede añadir dos veces a la misma persona.
        $this->actingAs($admin)->postJson("/api/associations/{$association->slug}/members", [
            'name'  => 'Nuevo Músico',
            'email' => 'nuevo@example.com',
        ])->assertUnprocessable();
    }

    public function test_admin_updates_member_profile_and_instruments(): void
    {
        $association = $this->createAssociation();
        $admin = $this->userOf($this->createMember($association, AssociationUser::ROLE_ADMIN));
        $member = $this->createMember($association);
        $flute = Instrument::create(['name' => 'Flauta', 'family' => 'viento_madera']);

        $this->actingAs($admin)->patchJson("/api/associations/{$association->slug}/members/{$member->id}", [
            'first_name'       => 'Nombre',
            'last_name'        => 'Nuevo',
            'status'           => 'on_leave',
            'leave_until'      => '2030-01-01',
            'membership_since' => '',
            'instruments'      => [['id' => $flute->id, 'is_primary' => true]],
        ])->assertOk()
            ->assertJsonPath('member.name', 'Nombre Nuevo')
            ->assertJsonPath('member.status', 'on_leave')
            ->assertJsonPath('member.leave_until', '2030-01-01')
            ->assertJsonPath('member.membership_since', null)
            ->assertJsonPath('member.instruments.0.name', 'Flauta');
    }

    public function test_members_of_other_associations_cannot_be_edited(): void
    {
        $association = $this->createAssociation();
        $other = $this->createAssociation();
        $admin = $this->userOf($this->createMember($association, AssociationUser::ROLE_ADMIN));
        $foreign = $this->createMember($other);

        $this->actingAs($admin)
            ->patchJson("/api/associations/{$association->slug}/members/{$foreign->id}", ['stage_name' => 'x'])
            ->assertNotFound();

        $this->actingAs($admin)
            ->deleteJson("/api/associations/{$association->slug}/members/{$foreign->id}")
            ->assertNotFound();
    }

    public function test_admin_cannot_change_email_of_account_shared_with_other_associations(): void
    {
        $association = $this->createAssociation();
        $other = $this->createAssociation();
        $admin = $this->userOf($this->createMember($association, AssociationUser::ROLE_ADMIN));
        $member = $this->createMember($association);

        // Cuenta que solo existe en esta asociación: el admin puede corregir el email.
        $this->actingAs($admin)
            ->patchJson("/api/associations/{$association->slug}/members/{$member->id}", ['email' => 'corregido@example.com'])
            ->assertOk()->assertJsonPath('member.email', 'corregido@example.com');

        AssociationUser::create([
            'association_id' => $other->id, 'user_id' => $this->userOf($member)->id,
            'role' => 'owner', 'status' => 'active', 'joined_at' => now(),
        ]);

        $this->actingAs($admin)
            ->patchJson("/api/associations/{$association->slug}/members/{$member->id}", ['email' => 'robado@example.com'])
            ->assertUnprocessable()->assertJsonValidationErrors('email');
    }

    public function test_only_owner_can_grant_or_revoke_ownership(): void
    {
        $association = $this->createAssociation();
        $owner = $this->createMember($association, AssociationUser::ROLE_OWNER);
        $admin = $this->createMember($association, AssociationUser::ROLE_ADMIN);
        $member = $this->createMember($association);
        $base = "/api/associations/{$association->slug}/members";

        $this->actingAs($this->userOf($admin))->patchJson("$base/{$member->id}", ['role' => 'owner'])->assertForbidden();
        $this->actingAs($this->userOf($admin))->patchJson("$base/{$owner->id}", ['role' => 'member'])->assertForbidden();
        $this->actingAs($this->userOf($admin))->deleteJson("$base/{$owner->id}")->assertForbidden();

        $this->actingAs($this->userOf($admin))->patchJson("$base/{$member->id}", ['role' => 'admin'])->assertOk();
        $this->actingAs($this->userOf($owner))->patchJson("$base/{$member->id}", ['role' => 'owner'])
            ->assertOk()->assertJsonPath('member.role', 'owner');
    }

    public function test_last_manager_cannot_be_demoted_or_removed(): void
    {
        $association = $this->createAssociation();
        $owner = $this->createMember($association, AssociationUser::ROLE_OWNER);
        $base = "/api/associations/{$association->slug}/members/{$owner->id}";

        $this->actingAs($this->userOf($owner))->patchJson($base, ['role' => 'member'])->assertUnprocessable();
        $this->actingAs($this->userOf($owner))->deleteJson($base)->assertUnprocessable();

        $this->assertDatabaseHas('association_user', ['id' => $owner->association_user_id, 'role' => 'owner']);
    }

    public function test_removing_a_member_keeps_the_user_account(): void
    {
        $association = $this->createAssociation();
        $admin = $this->userOf($this->createMember($association, AssociationUser::ROLE_ADMIN));
        $member = $this->createMember($association);

        $this->actingAs($admin)
            ->deleteJson("/api/associations/{$association->slug}/members/{$member->id}")
            ->assertOk();

        $this->assertDatabaseMissing('members', ['id' => $member->id]);
        $this->assertDatabaseMissing('association_user', ['id' => $member->association_user_id]);
        $this->assertNotNull(User::find($this->userOf($member)->id));
    }
}
