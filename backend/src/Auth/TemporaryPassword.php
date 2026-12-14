<?php

declare(strict_types=1);

namespace App\Auth;

// Contraseña temporal de una cuenta nueva o reiniciada. La usan la API de
// cuentas (UserService) y database/seeds/create-admin.php.
final class TemporaryPassword
{
    // Sin 0/o, 1/l/i para que nadie se confunda al copiarla a mano.
    private const LETTERS = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ';
    private const DIGITS = '23456789';

    public static function generate(int $length = 14): string
    {
        $alphabet = self::LETTERS . self::DIGITS;
        do {
            $password = '';
            for ($i = 0; $i < $length; $i++) {
                // random_int y no rand(): rand() se puede predecir.
                $password .= $alphabet[random_int(0, strlen($alphabet) - 1)];
            }
            // Se repite si salió sin letras o sin números: cumple la misma
            // regla que se le pide a la contraseña definitiva.
        } while (strpbrk($password, self::LETTERS) === false || strpbrk($password, self::DIGITS) === false);
        return $password;
    }
}
