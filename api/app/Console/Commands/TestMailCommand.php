<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\Mail;

class TestMailCommand extends Command
{
    protected $signature = 'mail:test {email=test@example.com}';

    protected $description = 'Envía un correo de prueba para verificar la conexión SMTP (Mailtrap)';

    public function handle(): int
    {
        $email = $this->argument('email');

        $this->info("Enviando correo de prueba a {$email}...");

        try {
            Mail::raw('Correo de prueba desde BandFlow. Si ves esto, la configuración SMTP funciona.', function ($message) use ($email) {
                $message->to($email)->subject('Prueba BandFlow');
            });
            $this->info('Correo enviado. Revisa tu inbox en Mailtrap.');

            return self::SUCCESS;
        } catch (\Throwable $e) {
            $this->error('Error al enviar: '.$e->getMessage());

            return self::FAILURE;
        }
    }
}
