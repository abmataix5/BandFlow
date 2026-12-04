<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('association_user')) {
            Schema::create('association_user', function (Blueprint $table) {
                $table->id();
                $table->foreignId('association_id')->constrained()->cascadeOnDelete();
                $table->foreignId('user_id')->constrained()->cascadeOnDelete();
                $table->string('role', 20)->default('member'); // owner, admin, member, treasurer, director
                $table->string('status', 20)->default('active'); // active, invited, suspended
                $table->timestamp('joined_at')->nullable();
                $table->timestamps();

                $table->unique(['association_id', 'user_id']);
            });
        }

        // Migrar datos desde members (solo si association_user está vacío)
        if (DB::table('association_user')->count() === 0) {
            $processed = [];
            foreach (DB::table('members')->orderBy('association_id')->orderBy('joined_at')->orderBy('created_at')->get() as $member) {
                $key = $member->association_id.'-'.$member->user_id;
                if (isset($processed[$member->association_id])) {
                    $role = $member->role;
                } else {
                    $processed[$member->association_id] = true;
                    $role = ($member->role === 'admin') ? 'owner' : $member->role;
                }
                DB::table('association_user')->insert([
                    'association_id' => $member->association_id,
                    'user_id'        => $member->user_id,
                    'role'           => $role,
                    'status'         => $member->status ?? 'active',
                    'joined_at'      => $member->joined_at,
                    'created_at'     => $member->created_at,
                    'updated_at'     => $member->updated_at,
                ]);
            }
        }

        // Añadir association_user_id a members y migrar
        if (! Schema::hasColumn('members', 'association_user_id')) {
            Schema::table('members', function (Blueprint $table) {
                $table->foreignId('association_user_id')->nullable()->after('id')->constrained('association_user')->cascadeOnDelete();
            });
        }

        foreach (DB::table('members')->get() as $member) {
            $au = DB::table('association_user')
                ->where('association_id', $member->association_id)
                ->where('user_id', $member->user_id)
                ->first();
            if ($au) {
                DB::table('members')->where('id', $member->id)->update(['association_user_id' => $au->id]);
            }
        }

        if (Schema::hasColumn('members', 'association_id')) {
            Schema::table('members', function (Blueprint $table) {
                $table->foreignId('association_user_id')->nullable(false)->change();
            });
            Schema::table('members', function (Blueprint $table) {
                $table->dropForeign(['association_id']);
                $table->dropForeign(['user_id']);
            });
            Schema::table('members', function (Blueprint $table) {
                $table->dropUnique(['association_id', 'user_id']);
                $table->dropColumn(['association_id', 'user_id', 'role', 'joined_at']);
            });
        }
    }

    public function down(): void
    {
        Schema::table('members', function (Blueprint $table) {
            $table->foreignId('association_id')->nullable()->after('association_user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->after('association_id')->constrained()->cascadeOnDelete();
            $table->enum('role', ['admin', 'member'])->default('member')->after('user_id');
            $table->timestamp('joined_at')->nullable()->after('stage_name');
        });

        foreach (DB::table('members')->get() as $member) {
            $au = DB::table('association_user')->find($member->association_user_id);
            if ($au) {
                DB::table('members')->where('id', $member->id)->update([
                    'association_id' => $au->association_id,
                    'user_id'        => $au->user_id,
                    'role'           => $au->role,
                    'joined_at'      => $au->joined_at,
                ]);
            }
        }

        Schema::table('members', function (Blueprint $table) {
            $table->unique(['association_id', 'user_id']);
            $table->dropForeign(['association_user_id']);
            $table->dropColumn('association_user_id');
        });

        Schema::dropIfExists('association_user');
    }
};
