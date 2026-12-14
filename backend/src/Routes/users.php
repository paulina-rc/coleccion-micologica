<?php

// Gestión de cuentas, solo para administración. Contrato: docs/api.md,
// sección "Cuentas". Las reglas están en Services/UserService.php.

declare(strict_types=1);

use App\Auth\Guard;
use App\Http\ApiError;
use App\Http\Request;
use App\Http\Response;
use App\Http\Router;
use App\Services\UserService;

return function (Router $router): void {
    // {id} acepta cualquier texto: uno que no es un número no es de ninguna cuenta.
    $userId = function (array $params): int {
        if (!ctype_digit($params['id'])) {
            throw ApiError::notFound('No se encontró la cuenta.');
        }
        return (int) $params['id'];
    };

    $router->add('GET', '/users', function (): Response {
        Guard::requireRole('admin');
        return Response::json(['users' => UserService::list()]);
    });

    $router->add('POST', '/users', function (Request $request): Response {
        Guard::requireRole('admin');
        return Response::json(UserService::create($request->json()), 201);
    });

    $router->add('PATCH', '/users/{id}', function (Request $request, array $params) use ($userId): Response {
        $admin = Guard::requireRole('admin');
        return Response::json(['user' => UserService::update($userId($params), $request->json(), $admin['id'])]);
    });

    $router->add('POST', '/users/{id}/reset-password', function (Request $request, array $params) use ($userId): Response {
        $admin = Guard::requireRole('admin');
        return Response::json(['temporary_password' => UserService::resetPassword($userId($params), $admin['id'])]);
    });
};
