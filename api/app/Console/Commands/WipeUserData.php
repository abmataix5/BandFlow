<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class WipeUserData extends Command
{
    protected $signature = 'db:wipe-user-data {--force : Saltar confirmación}';

    protected $description = 'Borra todos los usuarios, asociaciones y datos relacionados';

    public function handle(): int
    {
        if (! $this->option('force') && ! $this->confirm('¿Borrar TODOS los usuarios y asociaciones? Esta acción no se puede deshacer.')) {
            $this->info('Operación cancelada.');

            return 0;
        }

        Schema::disableForeignKeyConstraints();

        $tables = [
            'personal_access_tokens',
            'member_instrument',
            'association_join_requests',
            'members',
            'association_user',
            'associations',
            'users',
        ];

        foreach ($tables as $table) {
            if (Schema::hasTable($table)) {
                DB::table($table)->truncate();
                $this->info("Tabla {$table} vaciada.");
            }
        }

        Schema::enableForeignKeyConstraints();

        $this->info('Datos de usuarios y asociaciones borrados correctamente.');

        return 0;
    }
}
