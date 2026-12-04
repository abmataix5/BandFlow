<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Plantilla del acto: cuántos músicos hacen falta de cada instrumento o
 * familia, p. ej. [{"instrumento": "Trompeta", "cantidad": 3}]. La usa la
 * convocatoria inteligente.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('events', function (Blueprint $table) {
            $table->json('plantilla')->nullable()->after('tags');
        });
    }

    public function down(): void
    {
        Schema::table('events', function (Blueprint $table) {
            $table->dropColumn('plantilla');
        });
    }
};
