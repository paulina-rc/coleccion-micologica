<?php

// Rutas de sesión. Contrato: docs/api.md, sección "Sesión".

declare(strict_types=1);

use App\Auth\Csrf;
use App\Auth\Guard;
use App\Auth\RateLimiter;
use App\Auth\Session;
use App\Db\Database;
use App\Http\ApiError;
use App\Http\Request;
use App\Http\Response;
use App\Http\Router;

return function (Router $router): void {
    // Respuesta de /auth/me y /auth/login: la misma forma que devuelve
    // getCurrentAccount() en src/api/auth.js, más el token CSRF.
    $account = fn (array $user): Response => Response::json([
        'user' => ['id' => $user['id'], 'email' => $user['email']],
        'profile' => [
            'id' => $user['id'],
            'full_name' => $user['full_name'],
            'role' => $user['role'],
            // MariaDB guarda los booleanos como 0 y 1.
            'is_active' => (bool) $user['is_active'],
            'must_change_password' => (bool) $user['must_change_password'],
        ],
        'csrf_token' => Csrf::token(),
    ]);

    $router->add('POST', '/auth/login', function (Request $request) use ($account): Response {
        $data = $request->json();
        $email = is_string($data['email'] ?? null) ? trim($data['email']) : '';
        $password = is_string($data['password'] ?? null) ? $data['password'] : '';
        // 254: el largo de la columna y el máximo de un correo real.
        if ($email === '' || $password === '' || mb_strlen($email) > 254) {
            throw ApiError::badRequest('Escriba su correo y su contraseña.');
        }

        RateLimiter::check($email, $request->ip());

        $user = Database::run('SELECT * FROM users WHERE email = ?', [$email])->fetch();
        if ($user) {
            $valid = password_verify($password, $user['password_hash']);
        } else {
            // Calcular un hash tarda lo mismo que verificarlo. Sin esto, una
            // respuesta más rápida revelaría que el correo no tiene cuenta.
            password_hash('sin-cuenta', PASSWORD_DEFAULT);
            $valid = false;
        }

        if (!$valid) {
            RateLimiter::recordFailure($email, $request->ip());
            throw ApiError::unauthenticated('El correo o la contraseña no son correctos.');
        }
        // Después de revisar la contraseña: solo quien la conoce se entera
        // de que la cuenta está desactivada.
        if (!$user['is_active']) {
            throw ApiError::unauthenticated('Esta cuenta no está activa. Consulte con la persona administradora.');
        }

        RateLimiter::clear($email);
        Database::run('UPDATE users SET last_login_at = ? WHERE id = ?', [gmdate('Y-m-d H:i:s'), $user['id']]);
        Session::start($user['id'], $user['password_hash']);
        return $account($user);
    });

    $router->add('GET', '/auth/me', fn (): Response => $account(Guard::requireUser(allowPendingPassword: true)));

    $router->add('POST', '/auth/logout', function (): Response {
        Guard::requireUser(allowPendingPassword: true);
        Session::destroy();
        return Response::noContent();
    });

    $router->add('POST', '/auth/password', function (Request $request): Response {
        $user = Guard::requireUser(allowPendingPassword: true);
        $password = $request->json()['password'] ?? null;
        if (!is_string($password)) {
            throw ApiError::badRequest('Escriba la contraseña nueva.');
        }

        // Las mismas reglas que revisa src/pages/cambiar-contrasena.js.
        if (mb_strlen($password) < 10) {
            throw ApiError::validation('La contraseña debe tener al menos 10 caracteres.', 'password');
        }
        if (!preg_match('/[a-zA-Z]/', $password) || !preg_match('/[0-9]/', $password)) {
            throw ApiError::validation('La contraseña debe tener letras y números.', 'password');
        }
        $currentHash = Database::run('SELECT password_hash FROM users WHERE id = ?', [$user['id']])->fetchColumn();
        if (password_verify($password, $currentHash)) {
            throw ApiError::validation('La contraseña nueva debe ser distinta de la anterior.', 'password');
        }

        $newHash = password_hash($password, PASSWORD_DEFAULT);
        // Un solo UPDATE: no puede quedar la contraseña cambiada y la marca sin quitar.
        Database::run(
            'UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?',
            [$newHash, $user['id']]
        );
        // Esta sesión sigue; las demás de la misma cuenta se cierran.
        Session::passwordChanged($newHash);
        return Response::noContent();
    });
};
