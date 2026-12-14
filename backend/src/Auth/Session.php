<?php

declare(strict_types=1);

namespace App\Auth;

use App\Config;

// Sesión de la persona: una cookie con un identificador al azar. Los datos
// (quién es, último uso, token CSRF, huella de la contraseña) quedan en el
// servidor.
final class Session
{
    // Retoma la sesión si el navegador trajo la cookie. A una visita sin
    // cookie no se le crea ninguna: solo se crea al ingresar.
    public static function resume(): void
    {
        self::configure();
        if (!isset($_COOKIE[session_name()])) {
            return;
        }
        session_start();

        $lastSeen = $_SESSION['last_seen'] ?? 0;
        if (time() - $lastSeen > self::lifetimeSeconds()) {
            self::destroy(); // venció por inactividad, o la cookie no era de una sesión real
            return;
        }
        $_SESSION['last_seen'] = time();
    }

    // $passwordHash: el de la base, para reconocer después si cambió.
    public static function start(int $userId, string $passwordHash): void
    {
        if (session_status() !== PHP_SESSION_ACTIVE) {
            session_start();
        }
        // Identificador nuevo al ingresar: si alguien conocía el anterior,
        // ya no le sirve (fijación de sesión).
        session_regenerate_id(true);
        $_SESSION = [
            'user_id' => $userId,
            'last_seen' => time(),
            'csrf_token' => bin2hex(random_bytes(32)),
            'password_print' => self::fingerprint($passwordHash),
        ];
    }

    public static function userId(): ?int
    {
        return $_SESSION['user_id'] ?? null;
    }

    // ¿La contraseña sigue siendo la misma que cuando se abrió la sesión?
    // Las sesiones anteriores a esta revisión no tienen huella: se toman
    // como cambiadas y se cierran una sola vez.
    public static function matchesPassword(string $passwordHash): bool
    {
        return hash_equals(self::fingerprint($passwordHash), $_SESSION['password_print'] ?? '');
    }

    // Quien acaba de cambiar su contraseña sigue dentro, con identificador
    // nuevo. Sus otras sesiones conservan la huella vieja y Guard las cierra.
    public static function passwordChanged(string $passwordHash): void
    {
        session_regenerate_id(true);
        $_SESSION['password_print'] = self::fingerprint($passwordHash);
    }

    // Borra la sesión en el servidor y la cookie en el navegador.
    public static function destroy(): void
    {
        if (session_status() !== PHP_SESSION_ACTIVE) {
            return;
        }
        $_SESSION = [];
        session_destroy();
        setcookie(session_name(), '', ['expires' => 1] + self::cookieOptions());
    }

    // Se guarda una huella y nunca el hash mismo: los archivos de sesión no
    // deben servir para intentar adivinar la contraseña.
    private static function fingerprint(string $passwordHash): string
    {
        return hash('sha256', $passwordHash);
    }

    private static function configure(): void
    {
        session_name(Config::get('session.name'));
        // PHP borra las sesiones del disco según este valor (24 minutos
        // por defecto): tiene que durar lo mismo que la nuestra.
        ini_set('session.gc_maxlifetime', (string) self::lifetimeSeconds());
        // No aceptar un identificador que el servidor no haya creado.
        ini_set('session.use_strict_mode', '1');
        session_cache_limiter(''); // Cache-Control lo pone Response
        // lifetime 0: la cookie se borra al cerrar el navegador.
        session_set_cookie_params(['lifetime' => 0] + self::cookieOptions());
    }

    private static function cookieOptions(): array
    {
        return [
            'path' => '/',
            'secure' => (bool) Config::get('session.cookie_secure'),
            'httponly' => true, // JavaScript no la puede leer
            'samesite' => 'Lax',
        ];
    }

    private static function lifetimeSeconds(): int
    {
        return (int) Config::get('session.lifetime_minutes') * 60;
    }
}
