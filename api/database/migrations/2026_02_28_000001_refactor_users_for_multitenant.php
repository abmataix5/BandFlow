<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('users', 'first_name')) {
            Schema::table('users', function (Blueprint $table) {
                $table->string('first_name')->nullable()->after('id');
                $table->string('last_name')->nullable()->after('first_name');
            });
        }

        // Migrar name -> first_name, last_name (antes de borrar name)
        if (Schema::hasColumn('users', 'name')) {
            foreach (DB::table('users')->get() as $user) {
                $parts = preg_split('/\s+/', trim($user->name ?? ''), 2);
                $firstName = $parts[0] ?? 'User';
                $lastName = $parts[1] ?? '';
                DB::table('users')->where('id', $user->id)->update([
                    'first_name' => $firstName,
                    'last_name'  => $lastName,
                ]);
            }

            Schema::table('users', function (Blueprint $table) {
                $table->string('first_name')->nullable(false)->change();
                $table->string('last_name')->nullable(false)->change();
                $table->dropColumn('name');
            });
        }

        if (! Schema::hasColumn('users', 'avatar')) {
            Schema::table('users', function (Blueprint $table) {
                $table->string('avatar')->nullable()->after('phone');
                $table->string('locale', 10)->nullable()->after('avatar');
                $table->string('timezone', 50)->nullable()->after('locale');
                $table->boolean('is_super_admin')->default(false)->after('timezone');
                $table->boolean('is_active')->default(true)->after('is_super_admin');
                $table->timestamp('last_login_at')->nullable()->after('is_active');
                $table->string('last_login_ip', 45)->nullable()->after('last_login_at');
                $table->softDeletes();
            });
        }

        // Marcar como super_admin a los que tenían role=admin (dueño del SaaS)
        if (Schema::hasColumn('users', 'role')) {
            DB::table('users')->where('role', 'admin')->update(['is_super_admin' => true]);
            Schema::table('users', function (Blueprint $table) {
                $table->dropColumn('role');
            });
        }
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('name')->nullable()->after('id');
        });

        foreach (DB::table('users')->get() as $user) {
            $name = trim(($user->first_name ?? '') . ' ' . ($user->last_name ?? ''));
            DB::table('users')->where('id', $user->id)->update(['name' => $name ?: 'User']);
        }

        Schema::table('users', function (Blueprint $table) {
            $table->string('name')->nullable(false)->change();
            $table->enum('role', ['admin', 'user'])->default('user')->after('phone');
        });

        DB::table('users')->where('is_super_admin', true)->update(['role' => 'admin']);
        DB::table('users')->where('is_super_admin', false)->update(['role' => 'user']);

        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn([
                'first_name', 'last_name', 'avatar', 'locale', 'timezone',
                'is_super_admin', 'is_active', 'last_login_at', 'last_login_ip',
            ]);
            $table->dropSoftDeletes();
        });
    }
};
