<?php

use App\Http\Controllers\Api\AssistantController;
use App\Http\Controllers\Api\AssociationController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\EventController;
use App\Http\Controllers\Api\FinanceController;
use App\Http\Controllers\Api\FinanceMovementController;
use App\Http\Controllers\Api\InstrumentController;
use App\Http\Controllers\Api\Inventory\CategoryController as InventoryCategoryController;
use App\Http\Controllers\Api\Inventory\InstrumentController as InventoryInstrumentController;
use App\Http\Controllers\Api\Inventory\ItemController as InventoryItemController;
use App\Http\Controllers\Api\JoinRequestController;
use App\Http\Controllers\Api\MemberController;
use App\Http\Controllers\Api\MyBandController;
use App\Http\Controllers\Api\NoticeController;
use App\Http\Controllers\Api\PublicEventsController;
use App\Http\Controllers\Api\PayoutController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| API Routes - FlowBand
|--------------------------------------------------------------------------
|
| {association} admite ID o slug y solo resuelve asociaciones a las que
| pertenece el usuario autenticado (ver AppServiceProvider). Las rutas de
| escritura exigen además el permiso "manage" de AssociationPolicy, salvo
| la tesorería, que exige "treasury" (gestión o tesorero).
|
*/

// ─── Públicas ──────────────────────────────────────────────────────────────
Route::get('/health', fn () => response()->json([
    'status'    => 'ok',
    'message'   => 'FlowBand API is running',
    'timestamp' => now()->toIso8601String(),
]));

// GET /api/login → mensaje útil (evita un 405 si alguien entra desde el navegador)
Route::get('/login', fn () => response()->json([
    'message' => 'Esta ruta solo acepta POST. Accede a la app desde el frontend.',
]));

Route::middleware('throttle:auth')->group(function () {
    Route::post('/register', [AuthController::class, 'register']);
    Route::post('/login', [AuthController::class, 'login']);
    Route::post('/forgot-password', [AuthController::class, 'forgotPassword']);
    Route::post('/reset-password', [AuthController::class, 'resetPassword']);
});

Route::get('/associations/public/{slug}', [AssociationController::class, 'showPublic']);

// Agenda pública de actos (si la asociación la ha activado). Sin datos económicos.
Route::get('/public/{slug}', [PublicEventsController::class, 'show'])->middleware('throttle:60,1');

// ─── Autenticadas ──────────────────────────────────────────────────────────
Route::middleware('auth:sanctum')->group(function () {
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/user', [AuthController::class, 'user']);
    Route::patch('/user', [AuthController::class, 'updateProfile']);
    Route::put('/user/password', [AuthController::class, 'updatePassword']);
    Route::get('/instruments', [InstrumentController::class, 'index']);

    Route::get('/associations', [AssociationController::class, 'index']);
    Route::post('/associations', [AssociationController::class, 'store']);
    Route::post('/associations/join-request', [JoinRequestController::class, 'store']);

    Route::prefix('associations/{association}')->group(function () {
        // Área del músico: sus actos, sus respuestas, sus pagas y su ficha
        Route::prefix('me')->group(function () {
            Route::get('/', [MyBandController::class, 'home']);
            Route::get('/profile', [MyBandController::class, 'profile']);
            Route::get('/events', [MyBandController::class, 'events']);
            Route::get('/events/{eventId}', [MyBandController::class, 'event'])->whereNumber('eventId');
            Route::put('/events/{eventId}/response', [MyBandController::class, 'respond'])->whereNumber('eventId');
            Route::get('/payouts', [MyBandController::class, 'payouts']);
            Route::get('/payouts/{payoutId}/pdf', [MyBandController::class, 'payoutPdf'])->whereNumber('payoutId');
        });

        // Asistente de IA: las herramientas se limitan al rol de quien pregunta
        Route::post('/assistant/chat', [AssistantController::class, 'chat'])->middleware('throttle:assistant');

        // Lectura: cualquier miembro de la asociación
        Route::get('/', [AssociationController::class, 'show']);
        Route::get('/members', [MemberController::class, 'index']);
        Route::get('/events', [EventController::class, 'index']);
        Route::get('/events/{eventId}', [EventController::class, 'show']);
        Route::get('/inventory/instruments', [InventoryInstrumentController::class, 'index']);
        Route::get('/inventory/instruments/{instrumentId}', [InventoryInstrumentController::class, 'show']);
        Route::get('/inventory/categories', [InventoryCategoryController::class, 'index']);
        Route::get('/inventory/categories/{categoryId}/items', [InventoryItemController::class, 'index']);

        // Tesorería: gestión y tesorero
        Route::middleware('can:treasury,association')->group(function () {
            Route::patch('/events/{eventId}/payment', [EventController::class, 'updatePayment'])->whereNumber('eventId');

            Route::get('/finances/overview', [FinanceController::class, 'overview']);
            Route::get('/finances/summary', [FinanceController::class, 'summary']);

            Route::get('/finances/movements', [FinanceMovementController::class, 'index']);
            Route::post('/finances/movements', [FinanceMovementController::class, 'store']);
            Route::patch('/finances/movements/{movementId}', [FinanceMovementController::class, 'update'])->whereNumber('movementId');
            Route::delete('/finances/movements/{movementId}', [FinanceMovementController::class, 'destroy'])->whereNumber('movementId');

            Route::prefix('payouts')->group(function () {
                Route::get('/', [PayoutController::class, 'index']);
                Route::post('/', [PayoutController::class, 'store']);
                Route::get('/available-events', [PayoutController::class, 'availableEvents']);
                Route::get('/{payoutId}', [PayoutController::class, 'show'])->whereNumber('payoutId');
                Route::patch('/{payoutId}', [PayoutController::class, 'update'])->whereNumber('payoutId');
                Route::delete('/{payoutId}', [PayoutController::class, 'destroy'])->whereNumber('payoutId');
                Route::post('/{payoutId}/recalculate', [PayoutController::class, 'recalculate'])->whereNumber('payoutId');
                Route::post('/{payoutId}/mark-paid', [PayoutController::class, 'markPaid'])->whereNumber('payoutId');
                Route::post('/{payoutId}/reopen', [PayoutController::class, 'reopen'])->whereNumber('payoutId');
                Route::patch('/{payoutId}/members', [PayoutController::class, 'allMembersPaid'])->whereNumber('payoutId');
                Route::patch('/{payoutId}/members/{memberId}', [PayoutController::class, 'memberPaid'])->whereNumber(['payoutId', 'memberId']);
                Route::get('/{payoutId}/pdf', [PayoutController::class, 'pdf'])->whereNumber('payoutId');
            });
        });

        // Gestión: solo propietarios y administradores
        Route::middleware('can:manage,association')->group(function () {
            // POST con _method=PUT para poder enviar el logo como multipart
            Route::match(['put', 'post'], '/', [AssociationController::class, 'update']);

            Route::post('/members', [MemberController::class, 'store']);
            Route::patch('/members/{memberId}', [MemberController::class, 'update']);
            Route::delete('/members/{memberId}', [MemberController::class, 'destroy']);

            Route::get('/join-requests', [JoinRequestController::class, 'index']);
            Route::post('/join-requests/{requestId}/accept', [JoinRequestController::class, 'accept']);
            Route::post('/join-requests/{requestId}/reject', [JoinRequestController::class, 'reject']);

            Route::post('/events', [EventController::class, 'store']);
            Route::match(['put', 'patch'], '/events/{eventId}', [EventController::class, 'update']);
            Route::delete('/events/{eventId}', [EventController::class, 'destroy']);
            Route::patch('/events/{eventId}/attendance', [EventController::class, 'updateAttendance']);

            // Avisos para la dirección (bajas en actos)
            Route::get('/notices', [NoticeController::class, 'index']);
            Route::post('/notices/{noticeId}/resolve', [NoticeController::class, 'resolve'])->whereNumber('noticeId');

            Route::prefix('inventory')->group(function () {
                Route::post('/instruments', [InventoryInstrumentController::class, 'store']);
                Route::patch('/instruments/{instrumentId}', [InventoryInstrumentController::class, 'update']);
                Route::delete('/instruments/{instrumentId}', [InventoryInstrumentController::class, 'destroy']);
                Route::post('/instruments/{instrumentId}/files', [InventoryInstrumentController::class, 'storeFile']);
                Route::delete('/instruments/{instrumentId}/files/{fileId}', [InventoryInstrumentController::class, 'destroyFile']);

                Route::post('/categories', [InventoryCategoryController::class, 'store']);
                Route::patch('/categories/{categoryId}', [InventoryCategoryController::class, 'update']);
                Route::delete('/categories/{categoryId}', [InventoryCategoryController::class, 'destroy']);

                Route::post('/categories/{categoryId}/items', [InventoryItemController::class, 'store']);
                Route::patch('/items/{itemId}', [InventoryItemController::class, 'update']);
                Route::delete('/items/{itemId}', [InventoryItemController::class, 'destroy']);
                Route::post('/items/{itemId}/files', [InventoryItemController::class, 'storeFile']);
                Route::delete('/items/{itemId}/files/{fileId}', [InventoryItemController::class, 'destroyFile']);
            });
        });
    });
});
