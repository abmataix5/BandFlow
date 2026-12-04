<?php

namespace App\Services\Assistant;

use RuntimeException;

/** El modelo de IA no está disponible o ha respondido con un error. */
class AssistantUnavailableException extends RuntimeException {}
