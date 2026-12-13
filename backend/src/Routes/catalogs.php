<?php

// Catálogos de los formularios: giras, sitios y personas.

declare(strict_types=1);

use App\Auth\Guard;
use App\Db\Database;
use App\Http\Response;
use App\Http\Router;

return function (Router $router): void {
    // De la más reciente a la más antigua: en campo casi siempre se
    // registra la gira que se acaba de hacer.
    $router->add('GET', '/trips', function (): Response {
        Guard::requireUser();
        return Response::json(Database::run(
            'SELECT id, name, started_on, ended_on FROM trips ORDER BY started_on DESC, id DESC'
        )->fetchAll());
    });

    // Solo id y nombre: los propietarios (site_owners) son datos personales.
    $router->add('GET', '/sites', function (): Response {
        Guard::requireUser();
        return Response::json(Database::run('SELECT id, name FROM sites ORDER BY name')->fetchAll());
    });

    $router->add('GET', '/people', function (): Response {
        Guard::requireUser();
        return Response::json(Database::run(
            'SELECT id, credit_name, full_name FROM people ORDER BY credit_name'
        )->fetchAll());
    });
};
