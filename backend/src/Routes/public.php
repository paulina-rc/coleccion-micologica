<?php

// Rutas sin sesión: lo único que puede ver un visitante sin cuenta.

declare(strict_types=1);

use App\Http\ApiError;
use App\Http\Request;
use App\Http\Response;
use App\Http\Router;
use App\Services\PublicCatalogService;
use App\Services\PublicSpecimenService;

return function (Router $router): void {
    // {key} es código + clave del QR: "CITTED-0077-k7f3q9".
    $router->add('GET', '/public/specimens/{key}', function (Request $request, array $params): Response {
        $specimen = PublicSpecimenService::find($params['key']);
        if ($specimen === null) {
            throw ApiError::notFound('Ficha no disponible.');
        }
        return Response::json($specimen);
    });

    // Todas las publicadas, para la portada y el catálogo.
    $router->add('GET', '/public/catalog', function (): Response {
        $catalog = PublicCatalogService::all();
        // Es igual para todos y cambia poco: el navegador lo guarda 5 minutos,
        // así ir de la portada al catálogo no lo vuelve a pedir. Response
        // siempre manda no-store; esto lo reemplaza justo antes de enviar.
        header_register_callback(function (): void {
            header('Cache-Control: public, max-age=300');
        });
        return Response::json($catalog);
    });
};
