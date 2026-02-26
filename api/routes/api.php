<?php

use App\Http\Controllers\Api\AuthController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| API Routes - FlowBand
|--------------------------------------------------------------------------
*/

// Rutas públicas
Route::get('/health', function () {
    return response()->json([
        'status' => 'ok',
        'message' => 'FlowBand API is running',
        'timestamp' => now()->toIso8601String(),
    ]);
});

Route::post('/register', [AuthController::class, 'register']);
Route::post('/login', [AuthController::class, 'login']);

// Rutas protegidas (requieren autenticación)
Route::middleware('auth:sanctum')->group(function () {
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/user', [AuthController::class, 'user']);
});

// Rutas solo para administradores
Route::middleware(['auth:sanctum', 'admin'])->prefix('admin')->group(function () {
    // Aquí irán las rutas de administración
    Route::get('/dashboard', function (Request $request) {
        return response()->json([
            'message' => 'Admin dashboard',
            'user' => $request->user(),
        ]);
    });
});
