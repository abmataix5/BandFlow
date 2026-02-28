<?php

namespace App\Console\Commands;

use App\Models\AssociationUser;
use Illuminate\Console\Command;

class MoveMembersToAssociationCommand extends Command
{
    protected $signature = 'members:move-to-association {associationId=1}';

    protected $description = 'Mueve todos los miembros de ejemplo (miembro*@flowband-demo.com) a la asociación indicada';

    public function handle(): int
    {
        $associationId = (int) $this->argument('associationId');

        $userIds = \App\Models\User::where('email', 'like', 'miembro%@flowband-demo.com')
            ->pluck('id')
            ->toArray();

        if (empty($userIds)) {
            $this->warn('No se encontraron usuarios miembro*@flowband-demo.com');

            return 1;
        }

        $updated = AssociationUser::whereIn('user_id', $userIds)
            ->where('association_id', '!=', $associationId)
            ->update(['association_id' => $associationId]);

        $this->info("Actualizados {$updated} registros a la asociación {$associationId}.");

        return 0;
    }
}
