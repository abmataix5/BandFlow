<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('associations', function (Blueprint $table) {
            $table->string('type')->nullable()->after('email');             // ej: banda, orquesta, coral...
            $table->text('description')->nullable()->after('type');
            $table->unsignedSmallInteger('year_born')->nullable()->after('description');
            $table->string('address_line_1')->nullable()->after('year_born');
            $table->string('address_line_2')->nullable()->after('address_line_1');
            $table->string('city')->nullable()->after('address_line_2');
            $table->string('state')->nullable()->after('city');
            $table->string('postal_code', 20)->nullable()->after('state');
            $table->string('country', 100)->nullable()->after('postal_code');
            $table->softDeletes()->after('updated_at');                    // deleted_at
        });
    }

    public function down(): void
    {
        Schema::table('associations', function (Blueprint $table) {
            $table->dropSoftDeletes();
            $table->dropColumn([
                'type',
                'description',
                'year_born',
                'address_line_1',
                'address_line_2',
                'city',
                'state',
                'postal_code',
                'country',
            ]);
        });
    }
};
