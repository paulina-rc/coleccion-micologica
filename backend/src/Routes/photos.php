<?php

// Fotos de las recolectas. Las ve, sube y borra todo el personal.

declare(strict_types=1);

use App\Auth\Guard;
use App\Http\ApiError;
use App\Http\Request;
use App\Http\Response;
use App\Http\Router;
use App\Services\PhotoService;
use App\Services\SpecimenService;

return function (Router $router): void {
    // Un código mal escrito responde lo mismo que uno que no existe.
    $validCode = function (string $code): string {
        if (!preg_match(SpecimenService::CODE_PATTERN, $code)) {
            throw ApiError::notFound('No se encontró la recolecta.');
        }
        return $code;
    };

    $router->add('GET', '/specimens/{code}/photos', function (Request $request, array $params) use ($validCode): Response {
        Guard::requireUser();
        $photos = PhotoService::list($validCode($params['code']));
        if ($photos === null) {
            throw ApiError::notFound('No se encontró la recolecta.');
        }
        return Response::json($photos);
    });

    // multipart/form-data: kind (field, lab o detail), full y thumb.
    $router->add('POST', '/specimens/{code}/photos', function (Request $request, array $params) use ($validCode): Response {
        $user = Guard::requireUser();
        if ($request->exceedsPostMaxSize()) {
            throw new ApiError(413, 'TOO_LARGE', 'La foto es más grande de lo que acepta el servidor. Avise a la administración.');
        }
        $photo = PhotoService::upload(
            $validCode($params['code']),
            $request->form('kind'),
            $request->file('full'),
            $request->file('thumb'),
            $user
        );
        return Response::json($photo, 201);
    });

    // Foto original, sin marca de agua. ?size=thumb: la miniatura.
    $router->add('GET', '/photos/{id}/file', function (Request $request, array $params): Response {
        Guard::requireUser();
        $id = filter_var($params['id'], FILTER_VALIDATE_INT);
        if ($id === false) {
            throw ApiError::notFound('No se encontró la foto.');
        }
        return Response::file(PhotoService::original($id, ($_GET['size'] ?? '') === 'thumb'));
    });

    $router->add('DELETE', '/photos/{id}', function (Request $request, array $params): Response {
        $user = Guard::requireUser();
        $id = filter_var($params['id'], FILTER_VALIDATE_INT);
        if ($id === false) {
            throw ApiError::notFound('No se encontró la foto.');
        }
        PhotoService::delete($id, $user);
        return Response::noContent();
    });
};
