<?php

namespace App\Support;

class PersonName
{
    /**
     * Divide un nombre completo en [nombre, apellidos].
     *
     * @return array{0: string, 1: string}
     */
    public static function split(?string $fullName, string $fallback = ''): array
    {
        $parts = preg_split('/\s+/', trim((string) $fullName), 2, PREG_SPLIT_NO_EMPTY) ?: [];

        return [$parts[0] ?? $fallback, $parts[1] ?? ''];
    }
}
