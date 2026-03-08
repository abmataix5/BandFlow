<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('inventory_instruments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('association_id')->constrained('associations')->cascadeOnDelete();
            $table->foreignId('instrument_type_id')->nullable()->constrained('instruments')->nullOnDelete();
            $table->foreignId('assigned_member_id')->nullable()->constrained('members')->nullOnDelete();
            $table->string('name');
            $table->string('brand')->nullable();
            $table->string('number')->nullable();
            $table->string('serial_number')->nullable();
            $table->text('description')->nullable();
            $table->unsignedSmallInteger('purchase_year')->nullable();
            $table->string('assigned_custom_name')->nullable();
            $table->json('custom_attributes')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->index(['association_id', 'deleted_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('inventory_instruments');
    }
};
