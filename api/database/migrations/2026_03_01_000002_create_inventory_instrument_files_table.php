<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('inventory_instrument_files', function (Blueprint $table) {
            $table->id();
            $table->foreignId('inventory_instrument_id')
                ->constrained('inventory_instruments')
                ->cascadeOnDelete();
            $table->enum('type', ['photo', 'file'])->default('photo');
            $table->string('path');
            $table->string('original_name');
            $table->unsignedBigInteger('size')->nullable();
            $table->string('mime_type')->nullable();
            $table->unsignedSmallInteger('sort_order')->default(0);
            $table->timestamps();

            $table->index('inventory_instrument_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('inventory_instrument_files');
    }
};
