<?php

namespace Tests\Feature\Api;

use App\Models\User;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Password;
use Tests\TestCase;

class AuthTest extends TestCase
{
    use RefreshDatabase;

    public function test_register_creates_user_and_returns_token(): void
    {
        $response = $this->postJson('/api/register', [
            'name'                  => 'Ana Ramírez Díaz',
            'email'                 => 'Ana@Example.com',
            'password'              => 'secret-password',
            'password_confirmation' => 'secret-password',
        ]);

        $response->assertCreated()
            ->assertJsonPath('success', true)
            ->assertJsonPath('user.first_name', 'Ana')
            ->assertJsonPath('user.last_name', 'Ramírez Díaz')
            ->assertJsonPath('user.email', 'ana@example.com')
            ->assertJsonPath('token_type', 'Bearer')
            ->assertJsonStructure(['token', 'user' => ['id', 'associations']]);

        $this->assertTrue(Hash::check('secret-password', User::first()->password));
    }

    public function test_register_rejects_duplicate_email(): void
    {
        User::factory()->create(['email' => 'ana@example.com']);

        $this->postJson('/api/register', [
            'name'                  => 'Ana',
            'email'                 => 'ana@example.com',
            'password'              => 'secret-password',
            'password_confirmation' => 'secret-password',
        ])->assertUnprocessable()->assertJsonValidationErrors('email');
    }

    public function test_login_with_valid_credentials(): void
    {
        $user = User::factory()->create(['email' => 'ana@example.com']);

        $this->postJson('/api/login', ['email' => 'ana@example.com', 'password' => 'password'])
            ->assertOk()
            ->assertJsonPath('user.id', $user->id)
            ->assertJsonStructure(['token']);

        $this->assertNotNull($user->fresh()->last_login_at);
    }

    public function test_login_fails_with_wrong_password(): void
    {
        User::factory()->create(['email' => 'ana@example.com']);

        $this->postJson('/api/login', ['email' => 'ana@example.com', 'password' => 'nope'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('email');
    }

    public function test_inactive_user_cannot_login(): void
    {
        User::factory()->create(['email' => 'ana@example.com', 'is_active' => false]);

        $this->postJson('/api/login', ['email' => 'ana@example.com', 'password' => 'password'])
            ->assertUnprocessable();
    }

    public function test_login_is_rate_limited(): void
    {
        User::factory()->create(['email' => 'ana@example.com']);

        foreach (range(1, 5) as $ignored) {
            $this->postJson('/api/login', ['email' => 'ana@example.com', 'password' => 'nope'])
                ->assertUnprocessable();
        }

        $this->postJson('/api/login', ['email' => 'ana@example.com', 'password' => 'nope'])
            ->assertTooManyRequests();
    }

    public function test_protected_routes_require_authentication(): void
    {
        $this->getJson('/api/user')->assertUnauthorized();
        $this->getJson('/api/associations')->assertUnauthorized();

        // Sin cabecera Accept la API sigue respondiendo JSON, no una redirección.
        $this->get('/api/user')->assertUnauthorized()->assertJsonPath('message', 'Unauthenticated.');
    }

    public function test_logout_revokes_current_token(): void
    {
        $user = User::factory()->create();
        $token = $user->createToken('auth-token')->plainTextToken;

        $this->withToken($token)->postJson('/api/logout')->assertOk();

        $this->assertDatabaseCount('personal_access_tokens', 0);
    }

    public function test_forgot_password_sends_link_without_revealing_accounts(): void
    {
        Notification::fake();
        $user = User::factory()->create(['email' => 'ana@example.com']);

        $this->postJson('/api/forgot-password', ['email' => 'ana@example.com'])->assertOk();
        $this->postJson('/api/forgot-password', ['email' => 'nadie@example.com'])->assertOk();

        Notification::assertSentToTimes($user, ResetPassword::class, 1);
    }

    public function test_reset_password_changes_password_and_revokes_tokens(): void
    {
        $user = User::factory()->create(['email' => 'ana@example.com']);
        $user->createToken('auth-token');
        $token = Password::broker()->createToken($user);

        $this->postJson('/api/reset-password', [
            'token'                 => $token,
            'email'                 => 'ana@example.com',
            'password'              => 'new-password-123',
            'password_confirmation' => 'new-password-123',
        ])->assertOk();

        $this->assertTrue(Hash::check('new-password-123', $user->fresh()->password));
        $this->assertDatabaseCount('personal_access_tokens', 0);
    }

    public function test_reset_password_rejects_invalid_token(): void
    {
        User::factory()->create(['email' => 'ana@example.com']);

        $this->postJson('/api/reset-password', [
            'token'                 => 'invalid',
            'email'                 => 'ana@example.com',
            'password'              => 'new-password-123',
            'password_confirmation' => 'new-password-123',
        ])->assertUnprocessable();
    }
}
