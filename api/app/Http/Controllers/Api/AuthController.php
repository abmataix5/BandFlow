<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\ForgotPasswordRequest;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Requests\Auth\RegisterRequest;
use App\Http\Requests\Auth\ResetPasswordRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Services\AuthService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Password;

class AuthController extends Controller
{
    public function __construct(private AuthService $authService) {}

    public function register(RegisterRequest $request): JsonResponse
    {
        $result = $this->authService->register($request->validated());

        return $this->created($this->sessionPayload($result['user'], $result['token']));
    }

    public function login(LoginRequest $request): JsonResponse
    {
        $result = $this->authService->login(
            $request->validated('email'),
            $request->validated('password'),
            $request->ip(),
        );

        return $this->success($this->sessionPayload($result['user'], $result['token']));
    }

    public function logout(Request $request): JsonResponse
    {
        $this->authService->logout($request->user());

        return $this->success(message: 'Logged out successfully.');
    }

    public function user(Request $request): JsonResponse
    {
        return $this->success([
            'user' => new UserResource($request->user()->load('associations')),
        ]);
    }

    /**
     * Solicitar el enlace para restablecer la contraseña.
     * La respuesta es idéntica exista o no la cuenta (no se revelan emails registrados).
     */
    /** El propio usuario edita su nombre y teléfono. */
    public function updateProfile(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'first_name' => ['sometimes', 'required', 'string', 'max:100'],
            'last_name'  => ['sometimes', 'nullable', 'string', 'max:150'],
            'phone'      => ['sometimes', 'nullable', 'string', 'max:30'],
        ]);

        $request->user()->update($validated);

        return $this->user($request);
    }

    /** Cambiar la contraseña conociendo la actual. */
    public function updatePassword(Request $request): JsonResponse
    {
        $request->validate([
            'current_password' => ['required', 'current_password'],
            'password'         => ['required', 'confirmed', \Illuminate\Validation\Rules\Password::defaults(), 'different:current_password'],
        ]);

        $request->user()->update(['password' => \Illuminate\Support\Facades\Hash::make($request->input('password'))]);

        return $this->success(message: __('Contraseña actualizada.'));
    }

    public function forgotPassword(ForgotPasswordRequest $request): JsonResponse
    {
        $status = $this->authService->sendResetLink($request->validated('email'));

        if ($status === Password::RESET_THROTTLED) {
            return $this->error(__($status), 429);
        }

        return $this->success(message: __('passwords.sent'));
    }

    /**
     * Restablecer contraseña con token (desde enlace de email).
     */
    public function resetPassword(ResetPasswordRequest $request): JsonResponse
    {
        $status = $this->authService->resetPassword($request->validated());

        if ($status !== Password::PASSWORD_RESET) {
            return $this->error(__($status), 422);
        }

        return $this->success(message: __('passwords.reset'));
    }

    /**
     * @return array{user: UserResource, token: string, token_type: string}
     */
    private function sessionPayload(User $user, string $token): array
    {
        return [
            'user'       => new UserResource($user->load('associations')),
            'token'      => $token,
            'token_type' => 'Bearer',
        ];
    }
}
