<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Página pública con la agenda de actos y sus listados (sin datos económicos). */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('associations', function (Blueprint $table) {
            $table->string('public_slug', 80)->nullable()->unique()->after('slug');
            $table->boolean('public_events')->default(false)->after('public_slug');
        });
    }

    public function down(): void
    {
        Schema::table('associations', function (Blueprint $table) {
            $table->dropUnique(['public_slug']);
            $table->dropColumn(['public_slug', 'public_events']);
        });
    }
};
