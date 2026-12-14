<?php

// Catálogos de los formularios: giras, sitios y personas. Contrato de giras
// y sitios: docs/api.md, sección "Giras y sitios"; sus reglas están en
// Services/CatalogService.php.

declare(strict_types=1);

use App\Auth\Guard;
use App\Db\Database;
use App\Http\ApiError;
use App\Http\Request;
use App\Http\Response;
use App\Http\Router;
use App\Services\CatalogService;

return function (Router $router): void {
    // {id} acepta cualquier texto: uno que no es un número no es de ninguna
    // gira ni de ningún sitio.
    $catalogId = function (array $params, string $notFound): int {
        if (!ctype_digit($params['id'])) {
            throw ApiError::notFound($notFound);
        }
        return (int) $params['id'];
    };

    // Las listas van directas, sin una clave "trips" o "sites": así las leen
    // los formularios desde antes de que se pudieran editar.
    $router->add('GET', '/trips', function (): Response {
        Guard::requireUser();
        return Response::json(CatalogService::listTrips());
    });

    $router->add('POST', '/trips', function (Request $request): Response {
        Guard::requireUser();
        return Response::json(['trip' => CatalogService::saveTrip(null, $request->json())], 201);
    });

    $router->add('PUT', '/trips/{id}', function (Request $request, array $params) use ($catalogId): Response {
        Guard::requireUser();
        $id = $catalogId($params, 'No se encontró la gira.');
        return Response::json(['trip' => CatalogService::saveTrip($id, $request->json())]);
    });

    $router->add('GET', '/sites', function (): Response {
        Guard::requireUser();
        return Response::json(CatalogService::listSites());
    });

    // Los sitios solo los cambia la administración: guardan el permiso de la
    // finca para aparecer en la ficha pública.
    $router->add('POST', '/sites', function (Request $request): Response {
        Guard::requireRole('admin');
        return Response::json(['site' => CatalogService::saveSite(null, $request->json())], 201);
    });

    $router->add('PUT', '/sites/{id}', function (Request $request, array $params) use ($catalogId): Response {
        Guard::requireRole('admin');
        $id = $catalogId($params, 'No se encontró el sitio.');
        return Response::json(['site' => CatalogService::saveSite($id, $request->json())]);
    });

    $router->add('GET', '/people', function (): Response {
        Guard::requireUser();
        return Response::json(Database::run(
            'SELECT id, credit_name, full_name FROM people ORDER BY credit_name'
        )->fetchAll());
    });
};
