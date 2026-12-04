<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Transporte en coche: cuántos coches van y cuánto se paga por cada uno.
 * Ese dinero va íntegro a quien conduce (event_member.conductor).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('events', function (Blueprint $table) {
            $table->unsignedTinyInteger('num_coches')->nullable()->after('coste_transporte');
            $table->decimal('precio_coche', 8, 2)->nullable()->after('num_coches');
        });

        Schema::table('event_member', function (Blueprint $table) {
            $table->boolean('conductor')->default(false)->after('asistio');
        });
    }

    public function down(): void
    {
        Schema::table('event_member', function (Blueprint $table) {
            $table->dropColumn('conductor');
        });

        Schema::table('events', function (Blueprint $table) {
            $table->dropColumn(['num_coches', 'precio_coche']);
        });
    }
};
