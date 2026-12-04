<?php

namespace App\Console\Commands;

use App\Services\EventResponseService;
use Illuminate\Console\Command;

/** Confirma las convocatorias sin responder de los actos de las próximas 48 horas. */
class AutoConfirmEventResponses extends Command
{
    protected $signature = 'events:auto-confirm';

    protected $description = 'Confirma automáticamente a los músicos que no han respondido 48 horas antes del acto';

    public function handle(EventResponseService $responses): int
    {
        $count = $responses->autoConfirmDue();
        $this->info("Convocatorias confirmadas automáticamente: {$count}");

        return self::SUCCESS;
    }
}
