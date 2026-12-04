<?php

namespace App\Services;

use App\Models\User;
use App\Support\PersonName;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class AuthService
{
    private const TOKEN_NAME = 'auth-token';

    /**
     * @return array{user: User, token: string}
     */
    public function register(array $data): array
    {
        [$firstName, $lastName] = PersonName::split($data['name'] ?? '', 'User');

        $user = User::create([
            'first_name' => $firstName,
            'last_name'  => $lastName,
            'email'      => Str::lower($data['email']),
            'phone'      => $data['phone'] ?? null,
            'password'   => $data['password'], // el cast "hashed" del modelo lo cifra
        ]);

        return ['user' => $user, 'token' => $this->issueToken($user)];
    }

    /**
     * @return array{user: User, token: string}
     */
    public function login(string $email, string $password, ?string $ip = null): array
    {
        $user = User::where('email', Str::lower($email))->first();

        if (! $user || ! Hash::check($password, $user->password)) {
            throw ValidationException::withMessages([
                'email' => [__('auth.failed')],
            ]);
        }

        if (! $user->is_active) {
            throw ValidationException::withMessages([
                'email' => [__('Esta cuenta está desactivada.')],
            ]);
        }

        $user->forceFill(['last_login_at' => now(), 'last_login_ip' => $ip])->saveQuietly();

        return ['user' => $user, 'token' => $this->issueToken($user)];
    }

    public function logout(User $user): void
    {
        $user->currentAccessToken()->delete();
    }

    /**
     * Envía el enlace de restablecimiento. Devuelve el estado del broker.
     */
    public function sendResetLink(string $email): string
    {
        return Password::sendResetLink(['email' => Str::lower($email)]);
    }

    /**
     * Restablece la contraseña con el token recibido por email.
     * Devuelve el estado del broker (Password::PASSWORD_RESET si todo fue bien).
     */
    public function resetPassword(array $credentials): string
    {
        return Password::reset($credentials, function (User $user, string $password) {
            $user->forceFill(['password' => $password])
                ->setRememberToken(Str::random(60));
            $user->save();

            // Una contraseña nueva invalida las sesiones abiertas.
            $user->tokens()->delete();

            event(new PasswordReset($user));
        });
    }

    private function issueToken(User $user): string
    {
        return $user->createToken(self::TOKEN_NAME)->plainTextToken;
    }
}
