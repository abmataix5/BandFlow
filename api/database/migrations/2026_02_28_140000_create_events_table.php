<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('association_id')->constrained()->cascadeOnDelete();
            $table->string('nombre');
            $table->dateTime('fecha_hora');
            $table->string('lugar')->nullable();
            $table->string('tipo'); // ensayo, concierto, calle, personalizado
            $table->string('tipo_personalizado')->nullable();
            $table->unsignedInteger('numero_musicos')->nullable();
            $table->string('transporte')->nullable(); // bus, coche, sin
            $table->string('uniforme')->nullable(); // verano, chaqueta, completo, camiseta, personalizado
            $table->string('uniforme_personalizado')->nullable();
            $table->string('repertorio')->nullable(); // completo, personalizado
            $table->text('repertorio_personalizado')->nullable();
            $table->text('descripcion')->nullable();
            $table->timestamps();

            $table->index(['association_id', 'fecha_hora']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('events');
    }
};
