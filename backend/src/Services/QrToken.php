<?php

declare(strict_types=1);

namespace App\Services;

// Clave al azar que va en la dirección del QR ("k7f3q9"). Con el código
// forma la dirección impresa en la etiqueta (PUBLIC_KEY en src/core/paths.js).
final class QrToken
{
    // Letras y números sin 0/o, 1/l/i: nadie se confunde si tiene que
    // escribir la clave a mano. Es el mismo alfabeto de la base anterior.
    private const ALPHABET = '23456789abcdefghjkmnpqrstuvwxyz';

    public static function generate(int $length = 6): string
    {
        $token = '';
        for ($i = 0; $i < $length; $i++) {
            // random_int y no rand(): rand() se puede predecir.
            $token .= self::ALPHABET[random_int(0, strlen(self::ALPHABET) - 1)];
        }
        return $token;
    }
}
