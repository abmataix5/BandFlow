<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Contratación de actuaciones: clientes (comisiones de fiestas,
 * ayuntamientos…) y presupuestos, que se imprimen como presupuesto o
 * contrato y, al aceptarse, se convierten en un acto.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('associations', function (Blueprint $table) {
            $table->string('nif', 20)->nullable()->after('email');
        });

        Schema::create('clients', function (Blueprint $table) {
            $table->id();
            $table->foreignId('association_id')->constrained()->cascadeOnDelete();
            $table->string('nombre');
            $table->string('tipo', 30)->default('otro');
            $table->string('nif', 20)->nullable();
            $table->string('contacto')->nullable();
            $table->string('email')->nullable();
            $table->string('telefono', 40)->nullable();
            $table->string('direccion')->nullable();
            $table->text('notas')->nullable();
            $table->timestamps();

            $table->index(['association_id', 'nombre']);
        });

        Schema::create('quotes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('association_id')->constrained()->cascadeOnDelete();
            $table->foreignId('client_id')->nullable()->constrained()->nullOnDelete();
            $table->string('numero', 20);
            $table->string('titulo');
            $table->dateTime('fecha_evento')->nullable();
            $table->string('lugar')->nullable();
            $table->string('tipo_evento', 20)->nullable();
            $table->unsignedSmallInteger('num_musicos')->nullable();
            $table->json('lineas');
            $table->decimal('iva_pct', 5, 2)->default(0);
            $table->decimal('subtotal', 10, 2)->default(0);
            $table->decimal('total', 10, 2)->default(0);
            $table->text('condiciones')->nullable();
            $table->text('notas')->nullable();
            $table->string('estado', 20)->default('borrador');
            $table->date('valido_hasta')->nullable();
            $table->foreignId('event_id')->nullable()->constrained()->nullOnDelete();
            $table->timestamp('enviado_at')->nullable();
            $table->timestamp('respondido_at')->nullable();
            $table->timestamps();

            $table->unique(['association_id', 'numero']);
            $table->index(['association_id', 'estado']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('quotes');
        Schema::dropIfExists('clients');
        Schema::table('associations', function (Blueprint $table) {
            $table->dropColumn('nif');
        });
    }
};
