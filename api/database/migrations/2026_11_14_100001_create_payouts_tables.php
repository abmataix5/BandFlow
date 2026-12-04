<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Pagas a los músicos: agrupan actos de calle y guardan una foto del reparto
 * en el momento de generarla, para que no cambie si después se edita el % de
 * un músico o se borra un acto.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('payouts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('association_id')->constrained()->cascadeOnDelete();
            $table->string('nombre');
            $table->text('notas')->nullable();
            $table->string('estado')->default('borrador'); // borrador, pagada
            $table->timestamp('pagada_at')->nullable();
            $table->timestamp('calculada_at')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        // Cada acto de la paga con sus cifras congeladas.
        Schema::create('payout_events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('payout_id')->constrained()->cascadeOnDelete();
            // Un acto solo puede estar en una paga. Si el acto se borra, la paga conserva la foto.
            $table->foreignId('event_id')->nullable()->unique()->constrained()->nullOnDelete();
            $table->string('evento_nombre');
            $table->dateTime('evento_fecha');
            $table->decimal('importe', 10, 2)->default(0);
            $table->decimal('transporte', 10, 2)->default(0);
            $table->string('transporte_tipo')->nullable();
            $table->decimal('porcentaje_banda', 5, 2)->default(0);
            $table->decimal('banda', 10, 2)->default(0);
            $table->decimal('bote', 10, 2)->default(0);
            $table->unsignedSmallInteger('participantes')->default(0);
            $table->decimal('cuota', 10, 2)->default(0);
            $table->decimal('repartido', 10, 2)->default(0);
            $table->decimal('coches', 10, 2)->default(0);
            $table->decimal('beneficio_banda', 10, 2)->default(0);
            $table->boolean('cobrado')->default(false);
            $table->json('avisos')->nullable();
            $table->timestamps();
        });

        // Lo que cobra cada músico en cada acto.
        Schema::create('payout_lines', function (Blueprint $table) {
            $table->id();
            $table->foreignId('payout_id')->constrained()->cascadeOnDelete();
            $table->foreignId('payout_event_id')->constrained()->cascadeOnDelete();
            $table->foreignId('member_id')->nullable()->constrained()->nullOnDelete();
            $table->string('musico_nombre');
            $table->unsignedTinyInteger('porcentaje');
            $table->boolean('participa')->default(true);
            $table->decimal('reparto', 10, 2)->default(0);
            $table->decimal('coche', 10, 2)->default(0);
            $table->decimal('total', 10, 2)->default(0);
            $table->timestamps();

            $table->index(['payout_id', 'member_id']);
        });

        // Si a cada músico ya se le ha entregado su paga.
        Schema::create('payout_member_payments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('payout_id')->constrained()->cascadeOnDelete();
            $table->foreignId('member_id')->constrained()->cascadeOnDelete();
            $table->timestamp('pagado_at');
            $table->timestamps();

            $table->unique(['payout_id', 'member_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('payout_member_payments');
        Schema::dropIfExists('payout_lines');
        Schema::dropIfExists('payout_events');
        Schema::dropIfExists('payouts');
    }
};
