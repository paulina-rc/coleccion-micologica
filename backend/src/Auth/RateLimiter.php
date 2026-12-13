<?php

declare(strict_types=1);

namespace App\Auth;

use App\Db\Database;
use App\Http\ApiError;

// Freno a quien prueba contraseñas: 5 fallos por correo e IP en 15 minutos.
// Se cuenta el par y no solo el correo: si fuera solo el correo, cualquiera
// podría dejar a otra persona sin poder entrar.
final class RateLimiter
{
    private const MAX_FAILURES = 5;
    private const WINDOW_MINUTES = 15;

    public static function check(string $email, string $ip): void
    {
        $failures = Database::run(
            'SELECT COUNT(*) FROM login_attempts WHERE email = ? AND ip = ? AND created_at > ?',
            [$email, $ip, self::windowStart()]
        )->fetchColumn();

        if ($failures >= self::MAX_FAILURES) {
            throw new ApiError(
                429,
                'RATE_LIMITED',
                'Demasiados intentos seguidos. Espere unos minutos y vuelva a intentarlo.'
            );
        }
    }

    public static function recordFailure(string $email, string $ip): void
    {
        // Los intentos viejos ya no cuentan: se borran para no acumular
        // correos e IP (datos personales) ni hacer crecer la tabla.
        Database::run('DELETE FROM login_attempts WHERE created_at <= ?', [self::windowStart()]);
        Database::run(
            'INSERT INTO login_attempts (email, ip, created_at) VALUES (?, ?, ?)',
            [$email, $ip, gmdate('Y-m-d H:i:s')]
        );
    }

    public static function clear(string $email): void
    {
        Database::run('DELETE FROM login_attempts WHERE email = ?', [$email]);
    }

    private static function windowStart(): string
    {
        return gmdate('Y-m-d H:i:s', time() - self::WINDOW_MINUTES * 60);
    }
}
