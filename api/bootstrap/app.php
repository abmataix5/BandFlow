<?php

use Illuminate\Auth\AuthenticationException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Symfony\Component\HttpKernel\Exception\MethodNotAllowedHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // API pura: no existe una pantalla de login a la que redirigir.
        $middleware->redirectGuestsTo(fn () => null);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        // La API siempre responde en JSON, aunque el cliente olvide la cabecera Accept.
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson()
        );

        $exceptions->render(fn (AuthenticationException $e) => response()->json([
            'success' => false,
            'message' => 'Unauthenticated.',
        ], 401));

        // También cubre ModelNotFoundException: no se filtran nombres de modelos ni IDs.
        $exceptions->render(fn (NotFoundHttpException $e) => response()->json([
            'success' => false,
            'message' => 'Resource not found.',
        ], 404));

        $exceptions->render(fn (MethodNotAllowedHttpException $e) => response()->json([
            'success' => false,
            'message' => 'Method not allowed.',
        ], 405));
    })->create();
