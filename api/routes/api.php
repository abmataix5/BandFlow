<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\AssociationController;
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

    // Asociaciones
    Route::get('/associations', [AssociationController::class, 'index']);
    Route::post('/associations', [AssociationController::class, 'store']);
    Route::post('/associations/join', [AssociationController::class, 'join']);
    Route::get('/associations/{idOrSlug}', [AssociationController::class, 'show']);
});

// Rutas solo para administradores
Route::middleware(['auth:sanctum', 'admin'])->prefix('admin')->group(function () {
    Route::get('/dashboard', function (Request $request) {
        return response()->json([
            'message' => 'Admin dashboard',
            'user' => $request->user(),
        ]);
    });
});
