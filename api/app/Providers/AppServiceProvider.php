<?php

namespace App\Providers;

use App\Models\Association;
use App\Services\AssociationService;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\Request;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Str;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        // En desarrollo, avisa de N+1 y de atributos no asignables en lugar de ignorarlos.
        Model::shouldBeStrict(! $this->app->isProduction());

        $this->configureRateLimiting();
        $this->configureRouteBindings();
        $this->configurePasswordResetMail();
    }

    private function configureRateLimiting(): void
    {
        // Login, registro y recuperación de contraseña: frena la fuerza bruta.
        RateLimiter::for('auth', fn (Request $request) => [
            Limit::perMinute(10)->by($request->ip()),
            Limit::perMinute(5)->by(Str::lower((string) $request->input('email')).'|'.$request->ip()),
        ]);

        // Asistente de IA: cada pregunta ocupa el modelo durante segundos.
        RateLimiter::for('assistant', fn (Request $request) => Limit::perMinute(config('assistant.rate_limit'))
            ->by($request->user()?->id ?: $request->ip()));
    }

    /**
     * {association} acepta ID o slug y solo resuelve asociaciones del usuario
     * autenticado; para cualquier otra responde 404 (no se revela su existencia).
     */
    private function configureRouteBindings(): void
    {
        Route::bind('association', function (string $value): Association {
            $user = request()->user();

            $association = $user
                ? app(AssociationService::class)->findForUser($user, $value)
                : null;

            return $association ?? throw (new ModelNotFoundException)->setModel(Association::class);
        });
    }

    private function configurePasswordResetMail(): void
    {
        $resetUrl = fn (object $notifiable, string $token): string => rtrim(config('app.frontend_url'), '/')
            .'/reset-password?token='.$token
            .'&email='.urlencode($notifiable->getEmailForPasswordReset());

        ResetPassword::createUrlUsing($resetUrl);

        ResetPassword::toMailUsing(fn (object $notifiable, string $token) => (new MailMessage)
            ->subject(__('passwords.email_subject'))
            ->line(__('passwords.email_line1'))
            ->action(__('passwords.email_action'), $resetUrl($notifiable, $token))
            ->line(__('passwords.email_line2')));
    }
}
