<?php

declare(strict_types=1);

namespace App\Auth;

use App\Db\Database;
use App\Http\ApiError;

// Quién puede usar una ruta. Reemplaza las políticas RLS de Supabase:
// toda ruta que no sea pública empieza llamando a una de estas funciones.
final class Guard
{
    // Devuelve la cuenta conectada (sin el hash de la contraseña).
    //
    // $allowPendingPassword solo lo usan /auth/me, /auth/password y
    // /auth/logout. Por defecto es false para que una ruta nueva quede
    // cerrada a quien todavía usa la contraseña temporal.
    public static function requireUser(bool $allowPendingPassword = false): array
    {
        $userId = Session::userId();
        if ($userId === null) {
            throw ApiError::unauthenticated();
        }

        // Se lee de la base en cada petición y no de la sesión: si se
        // desactiva una cuenta o cambia su rol, tiene efecto de inmediato.
        $user = Database::run(
            'SELECT id, email, full_name, role, is_active, must_change_password, password_hash
             FROM users WHERE id = ?',
            [$userId]
        )->fetch();

        if (!$user || !$user['is_active']) {
            Session::destroy();
            throw ApiError::unauthenticated();
        }
        // La contraseña cambió desde que se abrió esta sesión, porque la
        // persona la cambió en otro lugar o porque la administración la
        // reinició. Va antes que el cambio de contraseña pendiente: si no,
        // una sesión ajena podría usar /auth/password después de un
        // reinicio y quedarse con la cuenta sin conocer la temporal.
        if (!Session::matchesPassword($user['password_hash'])) {
            Session::destroy();
            throw ApiError::unauthenticated('Su contraseña cambió. Inicie sesión de nuevo.');
        }
        unset($user['password_hash']); // de aquí no sale: ninguna ruta lo necesita

        if ($user['must_change_password'] && !$allowPendingPassword) {
            throw new ApiError(403, 'PASSWORD_CHANGE', 'Cambie la contraseña temporal antes de continuar.');
        }
        return $user;
    }

    public static function requireRole(string $role): array
    {
        $user = self::requireUser();
        if ($user['role'] !== $role) {
            throw ApiError::forbidden();
        }
        return $user;
    }
}
