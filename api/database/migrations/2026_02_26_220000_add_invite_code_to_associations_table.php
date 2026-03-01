<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('associations', function (Blueprint $table) {
            $table->string('invite_code', 12)->nullable()->unique()->after('slug');
        });

        $used = [];
        foreach (DB::table('associations')->whereNull('invite_code')->get() as $association) {
            $code = $this->generateCode($used);
            $used[] = $code;
            DB::table('associations')->where('id', $association->id)->update(['invite_code' => $code]);
        }
    }

    public function down(): void
    {
        Schema::table('associations', function (Blueprint $table) {
            $table->dropColumn('invite_code');
        });
    }

    private function generateCode(array &$used): string
    {
        $chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        do {
            $code = '';
            for ($i = 0; $i < 6; $i++) {
                $code .= $chars[random_int(0, strlen($chars) - 1)];
            }
        } while (in_array($code, $used, true));

        return $code;
    }
};
