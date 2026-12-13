<?php

// Recolectas: listado, detalle, etiquetas y guardado.

declare(strict_types=1);

use App\Auth\Guard;
use App\Http\ApiError;
use App\Http\Request;
use App\Http\Response;
use App\Http\Router;
use App\Services\SpecimenReader;
use App\Services\SpecimenService;

return function (Router $router): void {
    $maxLabels = 500;

    // Un código mal escrito responde lo mismo que uno que no existe.
    $validCode = function (string $code): string {
        if (!preg_match(SpecimenService::CODE_PATTERN, $code)) {
            throw ApiError::notFound('No se encontró la recolecta.');
        }
        return $code;
    };

    // Sin parámetros: todas. Con ?taxon={id}&except={code}: las del mismo taxón.
    $router->add('GET', '/specimens', function (Request $request) use ($validCode): Response {
        Guard::requireUser();
        $taxon = $request->query('taxon');
        if ($taxon === null) {
            return Response::json(SpecimenReader::all());
        }
        $taxonId = filter_var($taxon, FILTER_VALIDATE_INT);
        if ($taxonId === false) {
            throw ApiError::badRequest();
        }
        return Response::json(SpecimenReader::byTaxon($taxonId, $validCode($request->query('except') ?? '')));
    });

    // Va antes de /specimens/{code}: si no, "labels" se tomaría como un código.
    $router->add('GET', '/specimens/labels', function (Request $request) use ($maxLabels): Response {
        Guard::requireUser();
        $codes = array_unique(explode(',', $request->query('c') ?? ''));
        if (count($codes) > $maxLabels) {
            throw ApiError::badRequest("Se pueden pedir como máximo $maxLabels etiquetas a la vez.");
        }
        // Un código inválido se ignora, igual que uno que no existe.
        return Response::json(SpecimenReader::details(array_values(preg_grep(SpecimenService::CODE_PATTERN, $codes))));
    });

    // ?view=edit: forma del formulario. ?view=detail (o sin view): la ficha.
    $router->add('GET', '/specimens/{code}', function (Request $request, array $params) use ($validCode): Response {
        $user = Guard::requireUser();
        $code = $validCode($params['code']);
        $view = $request->query('view') ?? 'detail';
        if (!in_array($view, ['edit', 'detail'], true)) {
            throw ApiError::badRequest();
        }

        $specimen = $view === 'edit'
            ? SpecimenReader::forEdit($code)
            : (SpecimenReader::details([$code])[0] ?? null);
        if ($specimen === null) {
            throw ApiError::notFound('No se encontró la recolecta.');
        }
        // Propietarios: solo la administración (antes lo hacía RLS). Para los
        // demás la clave ni aparece.
        if ($view === 'detail' && $user['role'] === 'admin') {
            $specimen['site_owners'] = SpecimenReader::siteOwners($code);
        }
        return Response::json($specimen);
    });

    $router->add('POST', '/specimens', function (Request $request): Response {
        $user = Guard::requireUser();
        return Response::json(['code' => SpecimenService::save(null, $request->json(), $user)], 201);
    });

    $router->add('PUT', '/specimens/{code}', function (Request $request, array $params) use ($validCode): Response {
        $user = Guard::requireUser();
        $code = $validCode($params['code']);
        return Response::json(['code' => SpecimenService::save($code, $request->json(), $user)]);
    });
};
