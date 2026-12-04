<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Cuotas de socios y remesas SEPA (adeudos directos CORE): los socios
 * (toquen o no en la banda), sus cuotas y mandatos, y las remesas de
 * recibos que se envían al banco como fichero pain.008.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('associations', function (Blueprint $table) {
            $table->string('sepa_creditor_id', 35)->nullable()->after('nif');
            $table->string('sepa_iban', 34)->nullable()->after('sepa_creditor_id');
            $table->string('sepa_bic', 11)->nullable()->after('sepa_iban');
        });

        Schema::create('socios', function (Blueprint $table) {
            $table->id();
            $table->foreignId('association_id')->constrained()->cascadeOnDelete();
            $table->foreignId('member_id')->nullable()->constrained()->nullOnDelete();
            $table->unsignedInteger('numero_socio')->nullable();
            $table->string('nombre');
            $table->string('apellidos')->nullable();
            $table->string('dni', 20)->nullable();
            $table->string('email')->nullable();
            $table->string('telefono', 40)->nullable();
            $table->string('direccion')->nullable();
            $table->string('iban', 34)->nullable();
            $table->string('bic', 11)->nullable();
            $table->decimal('cuota', 8, 2)->default(0);
            $table->string('periodicidad', 12)->default('anual');
            $table->string('forma_pago', 15)->default('domiciliacion');
            $table->string('estado', 10)->default('activo');
            $table->date('fecha_alta')->nullable();
            $table->date('fecha_baja')->nullable();
            $table->string('mandato_ref', 35)->nullable();
            $table->date('mandato_fecha')->nullable();
            $table->text('notas')->nullable();
            $table->timestamps();

            $table->index(['association_id', 'estado']);
            $table->unique(['association_id', 'mandato_ref']);
        });

        Schema::create('remesas', function (Blueprint $table) {
            $table->id();
            $table->foreignId('association_id')->constrained()->cascadeOnDelete();
            $table->string('concepto', 140);
            $table->date('fecha_cobro');
            $table->string('estado', 12)->default('generada');
            $table->unsignedInteger('num_recibos')->default(0);
            $table->decimal('total', 10, 2)->default(0);
            $table->string('msg_id', 35);
            $table->foreignId('finance_movement_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('remesa_recibos', function (Blueprint $table) {
            $table->id();
            $table->foreignId('remesa_id')->constrained('remesas')->cascadeOnDelete();
            $table->foreignId('socio_id')->nullable()->constrained('socios')->nullOnDelete();
            $table->string('nombre');
            $table->string('iban', 34);
            $table->string('bic', 11)->nullable();
            $table->string('mandato_ref', 35);
            $table->date('mandato_fecha');
            $table->decimal('importe', 8, 2);
            $table->string('secuencia', 4); // FRST, RCUR
            $table->string('end_to_end_id', 35);
            $table->string('estado', 12)->default('pendiente'); // pendiente, cobrado, devuelto
            $table->string('motivo_devolucion')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('remesa_recibos');
        Schema::dropIfExists('remesas');
        Schema::dropIfExists('socios');
        Schema::table('associations', function (Blueprint $table) {
            $table->dropColumn(['sepa_creditor_id', 'sepa_iban', 'sepa_bic']);
        });
    }
};
