<?php

declare(strict_types=1);

namespace App\Services;

use App\Auth\RateLimiter;
use App\Auth\TemporaryPassword;
use App\Db\Database;
use App\Http\ApiError;
use PDO;
use PDOException;

// Cuentas del sistema. Contrato: docs/api.md, sección "Cuentas".
//
// Desactivar o reiniciar una cuenta cierra sus sesiones abiertas sin tener
// que buscarlas: Guard lee la cuenta de la base en cada petición. Una cuenta
// desactivada queda fuera en su siguiente clic. Una con la contraseña
// reiniciada también: la huella que guarda la sesión ya no coincide con el
// hash de la base (Session::matchesPassword) y hay que entrar con la temporal.
final class UserService
{
    // Sin password_hash: ninguna respuesta lo debe llevar.
    private const COLUMNS = 'id, email, full_name, role, is_active, must_change_password, last_login_at, created_at';
    private const ROLES = ['admin', 'professor'];
    private const DUPLICATE_KEY = 1062; // código de MariaDB: clave única repetida

    public static function list(): array
    {
        $rows = Database::run(
            'SELECT ' . self::COLUMNS . ' FROM users ORDER BY is_active DESC, full_name, id'
        )->fetchAll();
        return array_map(self::format(...), $rows);
    }

    // La contraseña temporal solo sale en esta respuesta: en la base queda
    // el hash y no se escribe en ningún registro.
    public static function create(array $data): array
    {
        $email = self::email($data['email'] ?? null);
        $fullName = self::fullName($data['full_name'] ?? null);
        $role = self::role($data['role'] ?? null);

        if (Database::run('SELECT id FROM users WHERE email = ?', [$email])->fetch()) {
            throw self::emailTaken();
        }

        $password = TemporaryPassword::generate();
        try {
            Database::run(
                'INSERT INTO users (email, password_hash, full_name, role, is_active, must_change_password)
                 VALUES (?, ?, ?, ?, 1, 1)',
                [$email, password_hash($password, PASSWORD_DEFAULT), $fullName, $role]
            );
        } catch (PDOException $e) {
            // Otra persona creó el mismo correo entre la revisión de arriba
            // y este INSERT: la clave única de la base lo detiene.
            if (($e->errorInfo[1] ?? null) === self::DUPLICATE_KEY) {
                throw self::emailTaken();
            }
            throw $e;
        }

        $user = self::find((int) Database::pdo()->lastInsertId());
        return ['user' => self::format($user), 'temporary_password' => $password];
    }

    // $currentUserId: quien hace el cambio.
    public static function update(int $id, array $data, int $currentUserId): array
    {
        $changes = [];
        if (array_key_exists('full_name', $data)) {
            $changes['full_name'] = self::fullName($data['full_name']);
        }
        if (array_key_exists('role', $data)) {
            $changes['role'] = self::role($data['role']);
        }
        if (array_key_exists('is_active', $data)) {
            if (!is_bool($data['is_active'])) {
                throw ApiError::validation('Indique si la cuenta está activa o desactivada.', 'is_active');
            }
            $changes['is_active'] = (int) $data['is_active'];
        }
        if (!$changes) {
            throw ApiError::badRequest('No hay ningún cambio que guardar.');
        }

        return Database::transaction(function () use ($id, $changes, $currentUserId): array {
            // FOR UPDATE: si dos cuentas admin se quitan el rol una a la
            // otra al mismo tiempo, la segunda petición espera aquí a que
            // termine la primera y lee la lista ya cambiada. Sin el bloqueo,
            // las dos verían "quedan dos" y el sistema quedaría sin nadie
            // que pueda administrarlo.
            // Va antes de leer la cuenta: así todas las peticiones bloquean
            // en el mismo orden y no se traban entre sí.
            $activeAdmins = Database::run(
                "SELECT id FROM users WHERE role = 'admin' AND is_active = 1 ORDER BY id FOR UPDATE"
            )->fetchAll(PDO::FETCH_COLUMN);

            $user = self::find($id, forUpdate: true);
            $after = array_merge($user, $changes);
            $staysAdmin = $after['role'] === 'admin' && $after['is_active'];

            if ($id === $currentUserId && !$staysAdmin) {
                throw ApiError::validation('No puede quitarse la administración ni desactivar su propia cuenta.');
            }
            // Solo importa si la cuenta que cambia es la única de la lista.
            if (!$staysAdmin && $activeAdmins === [$id]) {
                throw ApiError::validation('Debe quedar al menos una cuenta de administración activa.');
            }

            // Los nombres de columna salen de las claves escritas arriba,
            // nunca de la petición.
            $set = implode(', ', array_map(fn (string $column): string => "$column = ?", array_keys($changes)));
            Database::run("UPDATE users SET $set WHERE id = ?", [...array_values($changes), $id]);
            return self::format(self::find($id));
        });
    }

    // Devuelve la contraseña temporal nueva, que no se vuelve a mostrar.
    public static function resetPassword(int $id, int $currentUserId): string
    {
        $user = self::find($id);
        if ($id === $currentUserId) {
            throw ApiError::validation('Para su propia contraseña use Cambiar contraseña.');
        }

        $password = TemporaryPassword::generate();
        $hash = password_hash($password, PASSWORD_DEFAULT);
        Database::transaction(function () use ($id, $hash, $user): void {
            Database::run('UPDATE users SET password_hash = ?, must_change_password = 1 WHERE id = ?', [$hash, $id]);
            // Quien olvidó la contraseña suele haber fallado varias veces:
            // sin esto, seguiría bloqueado con la contraseña nueva.
            RateLimiter::clear($user['email']);
        });
        return $password;
    }

    private static function find(int $id, bool $forUpdate = false): array
    {
        $user = Database::run(
            'SELECT ' . self::COLUMNS . ' FROM users WHERE id = ?' . ($forUpdate ? ' FOR UPDATE' : ''),
            [$id]
        )->fetch();
        if (!$user) {
            throw ApiError::notFound('No se encontró la cuenta.');
        }
        return $user;
    }

    // La fila de la base con la forma de docs/api.md.
    private static function format(array $user): array
    {
        // MariaDB guarda los booleanos como 0 y 1, y las horas (en UTC) sin
        // la marca de zona.
        $user['is_active'] = (bool) $user['is_active'];
        $user['must_change_password'] = (bool) $user['must_change_password'];
        foreach (['last_login_at', 'created_at'] as $column) {
            if ($user[$column] !== null) {
                $user[$column] = str_replace(' ', 'T', $user[$column]) . 'Z';
            }
        }
        return $user;
    }

    private static function email(mixed $value): string
    {
        // En minúsculas: en la lista se ve igual, sin importar cómo se escribió.
        $email = is_string($value) ? strtolower(trim($value)) : '';
        if ($email === '') {
            throw ApiError::validation('Escriba el correo.', 'email');
        }
        // 254: el largo de la columna y el máximo de un correo real.
        if (strlen($email) > 254 || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            throw ApiError::validation('El correo no es válido.', 'email');
        }
        return $email;
    }

    private static function fullName(mixed $value): string
    {
        $fullName = is_string($value) ? trim($value) : '';
        if ($fullName === '') {
            throw ApiError::validation('Escriba el nombre completo.', 'full_name');
        }
        if (mb_strlen($fullName) > 150) {
            throw ApiError::validation('El nombre no puede tener más de 150 caracteres.', 'full_name');
        }
        return $fullName;
    }

    private static function role(mixed $value): string
    {
        if (!in_array($value, self::ROLES, true)) {
            throw ApiError::validation('El rol debe ser Profesor o Administración.', 'role');
        }
        return $value;
    }

    private static function emailTaken(): ApiError
    {
        return ApiError::conflict('Ya existe una cuenta con ese correo.', 'email');
    }
}
