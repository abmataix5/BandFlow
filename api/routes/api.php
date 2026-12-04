<?php

use App\Http\Controllers\Api\AssistantController;
use App\Http\Controllers\Api\AttendanceController;
use App\Http\Controllers\Api\ContractingController;
use App\Http\Controllers\Api\DuesController;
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
use App\Http\Controllers\Api\RepertoireController;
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

    // Fichaje con el QR del acto (cualquier miembro de la banda)
    Route::post('/checkin/{token}', [AttendanceController::class, 'checkIn'])->middleware('throttle:30,1');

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

        // Repertorio: cada músico ve solo las particellas de sus instrumentos
        Route::prefix('repertoire')->group(function () {
            Route::get('/works', [RepertoireController::class, 'works']);
            Route::get('/works/{workId}', [RepertoireController::class, 'showWork'])->whereNumber('workId');
            Route::get('/parts/{partId}/file', [RepertoireController::class, 'downloadPart'])->whereNumber('partId');
            Route::get('/repertoires', [RepertoireController::class, 'repertoires']);
            Route::get('/repertoires/{repertoireId}', [RepertoireController::class, 'showRepertoire'])->whereNumber('repertoireId');
        });

        // Tesorería: gestión y tesorero
        Route::middleware('can:treasury,association')->group(function () {
            Route::patch('/events/{eventId}/payment', [EventController::class, 'updatePayment'])->whereNumber('eventId');

            Route::get('/finances/overview', [FinanceController::class, 'overview']);
            Route::get('/finances/summary', [FinanceController::class, 'summary']);

            Route::get('/finances/movements', [FinanceMovementController::class, 'index']);
            Route::post('/finances/movements', [FinanceMovementController::class, 'store']);
            Route::patch('/finances/movements/{movementId}', [FinanceMovementController::class, 'update'])->whereNumber('movementId');
            Route::delete('/finances/movements/{movementId}', [FinanceMovementController::class, 'destroy'])->whereNumber('movementId');

            // Socios, cuotas y remesas SEPA
            Route::get('/socios', [DuesController::class, 'socios']);
            Route::post('/socios', [DuesController::class, 'storeSocio']);
            Route::patch('/socios/{socioId}', [DuesController::class, 'updateSocio'])->whereNumber('socioId');
            Route::delete('/socios/{socioId}', [DuesController::class, 'destroySocio'])->whereNumber('socioId');
            Route::put('/sepa', [DuesController::class, 'updateSepa']);
            Route::get('/remesas', [DuesController::class, 'remesas']);
            Route::post('/remesas/preview', [DuesController::class, 'preview']);
            Route::post('/remesas', [DuesController::class, 'storeRemesa']);
            Route::get('/remesas/{remesaId}', [DuesController::class, 'showRemesa'])->whereNumber('remesaId');
            Route::get('/remesas/{remesaId}/xml', [DuesController::class, 'xml'])->whereNumber('remesaId');
            Route::post('/remesas/{remesaId}/collect', [DuesController::class, 'collect'])->whereNumber('remesaId');
            Route::patch('/remesas/{remesaId}/recibos/{receiptId}', [DuesController::class, 'updateReceipt'])->whereNumber(['remesaId', 'receiptId']);
            Route::delete('/remesas/{remesaId}', [DuesController::class, 'destroyRemesa'])->whereNumber('remesaId');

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
            Route::post('/events/{eventId}/proposal', [EventController::class, 'propose'])->whereNumber('eventId');
            Route::match(['get', 'post'], '/events/{eventId}/checkin-code', [AttendanceController::class, 'code'])->whereNumber('eventId');
            Route::get('/attendance/stats', [AttendanceController::class, 'stats']);

            // Contratación: clientes y presupuestos/contratos de actuaciones
            Route::prefix('contracting')->group(function () {
                Route::get('/clients', [ContractingController::class, 'clients']);
                Route::post('/clients', [ContractingController::class, 'storeClient']);
                Route::get('/clients/{clientId}', [ContractingController::class, 'showClient'])->whereNumber('clientId');
                Route::patch('/clients/{clientId}', [ContractingController::class, 'updateClient'])->whereNumber('clientId');
                Route::delete('/clients/{clientId}', [ContractingController::class, 'destroyClient'])->whereNumber('clientId');

                Route::get('/quotes', [ContractingController::class, 'index']);
                Route::get('/quotes/defaults', [ContractingController::class, 'defaults']);
                Route::post('/quotes', [ContractingController::class, 'store']);
                Route::get('/quotes/{quoteId}', [ContractingController::class, 'show'])->whereNumber('quoteId');
                Route::patch('/quotes/{quoteId}', [ContractingController::class, 'update'])->whereNumber('quoteId');
                Route::delete('/quotes/{quoteId}', [ContractingController::class, 'destroy'])->whereNumber('quoteId');
                Route::post('/quotes/{quoteId}/status', [ContractingController::class, 'status'])->whereNumber('quoteId');
                Route::post('/quotes/{quoteId}/convert', [ContractingController::class, 'convert'])->whereNumber('quoteId');
                Route::get('/quotes/{quoteId}/pdf', [ContractingController::class, 'pdf'])->whereNumber('quoteId');
            });

            Route::prefix('repertoire')->group(function () {
                Route::post('/works', [RepertoireController::class, 'storeWork']);
                Route::patch('/works/{workId}', [RepertoireController::class, 'updateWork'])->whereNumber('workId');
                Route::delete('/works/{workId}', [RepertoireController::class, 'destroyWork'])->whereNumber('workId');
                Route::post('/works/{workId}/parts', [RepertoireController::class, 'storePart'])->whereNumber('workId');
                Route::delete('/parts/{partId}', [RepertoireController::class, 'destroyPart'])->whereNumber('partId');
                Route::post('/repertoires', [RepertoireController::class, 'storeRepertoire']);
                Route::patch('/repertoires/{repertoireId}', [RepertoireController::class, 'updateRepertoire'])->whereNumber('repertoireId');
                Route::delete('/repertoires/{repertoireId}', [RepertoireController::class, 'destroyRepertoire'])->whereNumber('repertoireId');
                Route::get('/repertoires/{repertoireId}/sgae', [RepertoireController::class, 'sgae'])->whereNumber('repertoireId');
            });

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
