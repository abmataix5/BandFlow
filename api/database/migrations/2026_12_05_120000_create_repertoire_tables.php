<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Repertorio: biblioteca de obras con sus particellas (un PDF por papel:
 * "Trompeta 1ª", "Clarinete 2º"…) y repertorios (programas de concierto
 * con obras ordenadas) que se pueden vincular a un acto.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('works', function (Blueprint $table) {
            $table->id();
            $table->foreignId('association_id')->constrained()->cascadeOnDelete();
            $table->string('titulo');
            $table->string('compositor')->nullable();
            $table->string('arreglista')->nullable();
            $table->string('genero', 40)->nullable();
            $table->unsignedInteger('duracion_segundos')->nullable();
            $table->unsignedTinyInteger('dificultad')->nullable(); // 1–6 (grado)
            $table->string('audio_url', 500)->nullable();
            $table->text('notas')->nullable();
            $table->timestamps();

            $table->index(['association_id', 'titulo']);
        });

        Schema::create('work_parts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('work_id')->constrained()->cascadeOnDelete();
            // Sin instrumento = papel general (guion del director, letra…): lo ve todo el mundo.
            $table->foreignId('instrument_id')->nullable()->constrained()->nullOnDelete();
            $table->string('nombre');
            $table->string('path');
            $table->string('original_name');
            $table->string('mime', 100);
            $table->unsignedInteger('size');
            $table->timestamps();
        });

        Schema::create('repertoires', function (Blueprint $table) {
            $table->id();
            $table->foreignId('association_id')->constrained()->cascadeOnDelete();
            $table->string('nombre');
            $table->text('descripcion')->nullable();
            $table->timestamps();
        });

        Schema::create('repertoire_work', function (Blueprint $table) {
            $table->id();
            $table->foreignId('repertoire_id')->constrained()->cascadeOnDelete();
            $table->foreignId('work_id')->constrained()->cascadeOnDelete();
            $table->unsignedSmallInteger('orden')->default(0);

            $table->unique(['repertoire_id', 'work_id']);
        });

        Schema::table('events', function (Blueprint $table) {
            $table->foreignId('repertoire_id')->nullable()->after('repertorio_personalizado')->constrained()->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('events', function (Blueprint $table) {
            $table->dropConstrainedForeignId('repertoire_id');
        });
        Schema::dropIfExists('repertoire_work');
        Schema::dropIfExists('repertoires');
        Schema::dropIfExists('work_parts');
        Schema::dropIfExists('works');
    }
};
