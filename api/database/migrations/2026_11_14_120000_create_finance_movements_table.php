<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Ingresos y gastos de la banda que no son actos de calle: cuotas de socios,
 * subvenciones, compras de material, reparaciones…
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('finance_movements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('association_id')->constrained()->cascadeOnDelete();
            $table->string('tipo'); // ingreso, gasto
            $table->string('categoria');
            $table->string('concepto');
            $table->decimal('importe', 10, 2);
            $table->date('fecha');
            $table->string('metodo')->nullable(); // efectivo, transferencia, tarjeta, bizum, otro
            $table->text('notas')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['association_id', 'fecha']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('finance_movements');
    }
};
