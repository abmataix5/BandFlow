<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('events', function (Blueprint $table) {
            $table->decimal('importe_cobrado', 10, 2)->nullable()->after('descripcion');
            $table->decimal('porcentaje_banda', 5, 2)->nullable()->after('importe_cobrado');
            $table->string('forma_pago')->nullable()->after('porcentaje_banda'); // transferencia, efectivo, personalizado
            $table->string('forma_pago_personalizado')->nullable()->after('forma_pago');
            $table->boolean('pagado')->default(false)->after('forma_pago_personalizado');
            $table->foreignId('cobrado_por_id')->nullable()->after('pagado')->constrained('members')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('events', function (Blueprint $table) {
            $table->dropForeign(['cobrado_por_id']);
            $table->dropColumn([
                'importe_cobrado',
                'porcentaje_banda',
                'forma_pago',
                'forma_pago_personalizado',
                'pagado',
                'cobrado_por_id',
            ]);
        });
    }
};
