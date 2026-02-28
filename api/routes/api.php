<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\AssociationController;
use App\Http\Controllers\Api\EventController;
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
Route::post('/reset-password', [AuthController::class, 'resetPassword']);
Route::get('/associations/public/{slug}', [AssociationController::class, 'showPublic']);

// GET /api/login → mensaje útil (evita 405 si alguien accede por navegador)
Route::get('/login', function () {
    return response()->json([
        'message' => 'Esta ruta solo acepta POST. Accede a la app en el frontend (ej: http://localhost:3000/auth).',
    ], 200);
});

// Rutas protegidas (requieren autenticación)
Route::middleware('auth:sanctum')->group(function () {
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/user', [AuthController::class, 'user']);
    Route::get('/instruments', [\App\Http\Controllers\Api\InstrumentController::class, 'index']);

    // Asociaciones
    Route::get('/associations', [AssociationController::class, 'index']);
    Route::post('/associations', [AssociationController::class, 'store']);
    Route::post('/associations/join-request', [AssociationController::class, 'joinRequest']);
    Route::get('/associations/{idOrSlug}', [AssociationController::class, 'show']);
    Route::match(['put', 'post'], '/associations/{idOrSlug}', [AssociationController::class, 'update']);
    Route::get('/associations/{idOrSlug}/members', [AssociationController::class, 'members']);
    Route::post('/associations/{idOrSlug}/members', [AssociationController::class, 'storeMember']);
    Route::patch('/associations/{idOrSlug}/members/{memberId}', [AssociationController::class, 'updateMember']);
    Route::delete('/associations/{idOrSlug}/members/{memberId}', [AssociationController::class, 'deleteMember']);
    Route::get('/associations/{idOrSlug}/join-requests', [AssociationController::class, 'joinRequests']);
    Route::post('/associations/{idOrSlug}/join-requests/{requestId}/accept', [AssociationController::class, 'acceptJoinRequest']);
    Route::post('/associations/{idOrSlug}/join-requests/{requestId}/reject', [AssociationController::class, 'rejectJoinRequest']);

    // Eventos
    Route::get('/associations/{idOrSlug}/events', [EventController::class, 'index']);
    Route::post('/associations/{idOrSlug}/events', [EventController::class, 'store']);
    Route::get('/associations/{idOrSlug}/events/{eventId}', [EventController::class, 'show']);
    Route::match(['put', 'patch'], '/associations/{idOrSlug}/events/{eventId}', [EventController::class, 'update']);
    Route::delete('/associations/{idOrSlug}/events/{eventId}', [EventController::class, 'destroy']);
    Route::patch('/associations/{idOrSlug}/events/{eventId}/attendance', [EventController::class, 'updateAttendance']);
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
