<?php

// Arranque común: lo cargan public/index.php y los scripts de consola.
// Deja listos el autoload, la zona horaria, los errores y la configuración.

declare(strict_types=1);

use App\Config;
use App\Http\ApiError;
use App\Http\Response;

// Autoload PSR-4 propio (sin Composer): App\Http\Router → src/Http/Router.php
spl_autoload_register(function (string $class): void {
    if (!str_starts_with($class, 'App\\')) {
        return;
    }
    $file = __DIR__ . '/src/' . str_replace('\\', '/', substr($class, 4)) . '.php';
    if (is_file($file)) {
        require $file;
    }
});

// Todo el sistema guarda y compara horas en UTC; el navegador las muestra
// en la hora de Costa Rica.
date_default_timezone_set('UTC');

// Los errores van al registro del servidor, nunca a la respuesta: el texto
// de PHP rompería el JSON y mostraría rutas internas.
error_reporting(E_ALL);
ini_set('display_errors', '0');
ini_set('log_errors', '1');

// Una advertencia de PHP se trata como error para no seguir con datos a
// medias. Las de "deprecated" solo se registran: el hosting tiene una
// versión de PHP más nueva que la local y no deben tumbar el sistema.
set_error_handler(function (int $level, string $message, string $file, int $line): bool {
    if (!(error_reporting() & $level)) {
        return true; // silenciado con @
    }
    if ($level === E_DEPRECATED || $level === E_USER_DEPRECATED) {
        error_log("Deprecated: $message en $file:$line");
        return true;
    }
    throw new ErrorException($message, 0, $level, $file, $line);
});

set_exception_handler(function (Throwable $e): void {
    // ApiError es un error previsto (validación, permisos…): ya trae el
    // mensaje para la persona y no se registra.
    if ($e instanceof ApiError) {
        Response::error($e)->send();
        return;
    }

    if (PHP_SAPI === 'cli') {
        fwrite(STDERR, 'Error: ' . $e->getMessage() . PHP_EOL);
        exit(1);
    }

    error_log((string) $e);

    $body = ['error' => [
        'code' => 'SERVER',
        'message' => 'Ocurrió un error inesperado. Inténtelo de nuevo.',
    ]];
    if (Config::get('app.env') === 'local') {
        $body['debug'] = $e->getMessage() . ' (' . basename($e->getFile()) . ':' . $e->getLine() . ')';
    }
    Response::json($body, 500)->send();
});

$configFile = __DIR__ . '/config.php';
if (!is_file($configFile)) {
    throw new RuntimeException('Falta backend/config.php: copie backend/config.example.php con ese nombre.');
}
Config::load(require $configFile);
