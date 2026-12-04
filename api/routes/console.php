<?php

use Illuminate\Support\Facades\Schedule;

// Limpia los tokens de acceso caducados (ver SANCTUM_TOKEN_EXPIRATION).
Schedule::command('sanctum:prune-expired --hours=24')->daily();

// Quien no responde a una convocatoria queda confirmado 48 h antes del acto.
// (También se aplica al cargar los actos, por si el programador no está activo.)
Schedule::command('events:auto-confirm')->everyFifteenMinutes()->withoutOverlapping();
