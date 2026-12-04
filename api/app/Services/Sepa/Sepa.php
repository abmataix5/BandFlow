<?php

namespace App\Services\Sepa;

use Illuminate\Support\Str;

/** Utilidades SEPA: validación de IBAN e identificador de acreedor, y texto permitido. */
final class Sepa
{
    public static function normalizeIban(?string $iban): string
    {
        return strtoupper(preg_replace('/[^A-Za-z0-9]/', '', (string) $iban));
    }

    /** IBAN válido: formato y dígitos de control (módulo 97 = 1). */
    public static function isValidIban(?string $iban): bool
    {
        $iban = self::normalizeIban($iban);

        if (! preg_match('/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/', $iban)) {
            return false;
        }
        if (str_starts_with($iban, 'ES') && strlen($iban) !== 24) {
            return false;
        }

        return self::mod97(substr($iban, 4).substr($iban, 0, 4)) === 1;
    }

    /**
     * Identificador de acreedor SEPA (AT-02), p. ej. ES12000G12345678:
     * país + 2 dígitos de control + sufijo (3) + NIF. Los dígitos se
     * calculan sobre NIF + país + "00" (el sufijo no cuenta).
     */
    public static function isValidCreditorId(?string $id): bool
    {
        $id = self::normalizeIban($id);

        if (! preg_match('/^([A-Z]{2})(\d{2})[A-Z0-9]{3}([A-Z0-9]{1,28})$/', $id, $m)) {
            return false;
        }

        return (98 - self::mod97($m[3].$m[1].'00')) === (int) $m[2];
    }

    public static function isValidBic(?string $bic): bool
    {
        return (bool) preg_match('/^[A-Z]{4}[A-Z]{2}[A-Z0-9]{2}([A-Z0-9]{3})?$/', strtoupper((string) $bic));
    }

    public static function maskIban(?string $iban): string
    {
        $iban = self::normalizeIban($iban);

        return $iban === '' ? '' : substr($iban, 0, 4).' •••• '.substr($iban, -4);
    }

    /**
     * Texto apto para SEPA: sin acentos ni caracteres fuera del juego
     * básico (a-z, 0-9, / - ? : ( ) . , ' + espacio) y recortado.
     */
    public static function text(?string $text, int $max): string
    {
        $text = Str::ascii((string) $text);
        $text = preg_replace("/[^A-Za-z0-9\\/\\-\\?:\\(\\)\\.,'\\+ ]/", ' ', $text);

        return mb_substr(trim(preg_replace('/\s+/', ' ', $text)), 0, $max);
    }

    /** Módulo 97 de una cadena alfanumérica (A=10 … Z=35), por trozos. */
    private static function mod97(string $value): int
    {
        $digits = '';
        foreach (str_split($value) as $char) {
            $digits .= ctype_alpha($char) ? (string) (ord($char) - 55) : $char;
        }

        $remainder = 0;
        foreach (str_split($digits, 7) as $chunk) {
            $remainder = (int) ($remainder.$chunk) % 97;
        }

        return $remainder;
    }
}
