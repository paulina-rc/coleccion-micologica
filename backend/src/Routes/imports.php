<?php

// Importación del Excel del equipo. Solo la administración.

declare(strict_types=1);

use App\Auth\Guard;
use App\Http\ApiError;
use App\Http\Request;
use App\Http\Response;
use App\Http\Router;
use App\Services\ImportService;

return function (Router $router): void {
    // { codes: ['CITTED-0001', …] } → { existing: ['CITTED-0001'] }
    // Es POST aunque solo consulta: cientos de códigos no caben en la dirección.
    $router->add('POST', '/imports/check-codes', function (Request $request): Response {
        Guard::requireRole('admin');
        $codes = $request->json()['codes'] ?? null;
        if (!is_array($codes)) {
            throw ApiError::badRequest();
        }
        return Response::json(['existing' => ImportService::existingCodes(array_filter($codes, 'is_string'))]);
    });

    // { file_name, rows, publish } → { import_id, imported, skipped }
    $router->add('POST', '/imports', function (Request $request): Response {
        $user = Guard::requireRole('admin');
        $data = $request->json();
        $publish = $data['publish'] ?? false;
        // Tiene que ser true o false de verdad: un texto como "false"
        // contaría como verdadero y publicaría todo.
        if (!is_bool($publish)) {
            throw ApiError::badRequest();
        }
        return Response::json(
            ImportService::import($data['file_name'] ?? null, $data['rows'] ?? null, $publish, $user)
        );
    });
};
