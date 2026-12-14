<?php

// Único punto de entrada de la API.

declare(strict_types=1);

use App\Auth\Csrf;
use App\Auth\Session;
use App\Http\Request;
use App\Http\Router;

require dirname(__DIR__) . '/bootstrap.php';

$request = new Request();
$router = new Router();

// Cada módulo tiene su archivo en src/Routes y agrega sus rutas.
foreach (['auth', 'catalogs', 'specimens', 'photos', 'imports', 'users', 'public'] as $module) {
    (require dirname(__DIR__) . "/src/Routes/$module.php")($router);
}

Session::resume();
// Se revisa aquí y no en cada ruta: así ninguna ruta nueva se queda sin
// la protección por olvido.
Csrf::check($request);

$router->dispatch($request)->send();
