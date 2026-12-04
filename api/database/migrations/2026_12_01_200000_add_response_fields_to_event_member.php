<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Respuesta del músico a la convocatoria, separada de las notas que pone la
 * dirección al convocar (instrumento del acto, refuerzo…).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('event_member', function (Blueprint $table) {
            $table->text('motivo')->nullable()->after('notas');
            $table->timestamp('respondido_at')->nullable()->after('motivo');
            $table->boolean('auto_confirmado')->default(false)->after('respondido_at');
        });
    }

    public function down(): void
    {
        Schema::table('event_member', function (Blueprint $table) {
            $table->dropColumn(['motivo', 'respondido_at', 'auto_confirmado']);
        });
    }
};
