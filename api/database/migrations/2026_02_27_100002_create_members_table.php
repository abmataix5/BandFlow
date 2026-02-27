<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('members', function (Blueprint $table) {
            $table->id();
            $table->foreignId('association_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->enum('role', ['admin', 'member'])->default('member');
            $table->string('stage_name')->nullable(); // nombre artístico
            $table->timestamp('joined_at')->nullable();
            $table->string('status', 20)->default('active'); // active, inactive, etc.
            $table->timestamps();

            $table->unique(['association_id', 'user_id']);
        });

        // Migrar datos desde association_user
        if (Schema::hasTable('association_user')) {
            $rows = DB::table('association_user')->get();
            foreach ($rows as $row) {
                DB::table('members')->insert([
                    'association_id' => $row->association_id,
                    'user_id'        => $row->user_id,
                    'role'           => $row->role,
                    'joined_at'      => $row->created_at,
                    'status'         => 'active',
                    'created_at'     => $row->created_at,
                    'updated_at'     => $row->updated_at,
                ]);
            }
            Schema::drop('association_user');
        }
    }

    public function down(): void
    {
        Schema::create('association_user', function (Blueprint $table) {
            $table->id();
            $table->foreignId('association_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->enum('role', ['admin', 'member'])->default('member');
            $table->timestamps();
            $table->unique(['association_id', 'user_id']);
        });

        foreach (DB::table('members')->get() as $m) {
            DB::table('association_user')->insert([
                'association_id' => $m->association_id,
                'user_id'       => $m->user_id,
                'role'          => $m->role,
                'created_at'    => $m->created_at,
                'updated_at'    => $m->updated_at,
            ]);
        }

        Schema::dropIfExists('members');
    }
};
