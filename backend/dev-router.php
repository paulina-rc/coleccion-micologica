<?php

// Servidor de PHP para desarrollo: npm run api (ver backend/README.md).
// Hace en local lo que en el hosting hace Apache. No se usa en producción.

declare(strict_types=1);

$path = rawurldecode(parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) ?: '/');

if (str_starts_with($path, '/api/')) {
    require __DIR__ . '/public/index.php';
    return;
}

if (str_starts_with($path, '/fotos/')) {
    $types = ['webp' => 'image/webp', 'jpg' => 'image/jpeg', 'png' => 'image/png'];
    $type = $types[strtolower(pathinfo($path, PATHINFO_EXTENSION))] ?? null;

    $configFile = __DIR__ . '/config.php';
    $photosDir = is_file($configFile) ? realpath((require $configFile)['paths']['public_photos_dir']) : false;

    if ($type !== null && $photosDir !== false && !str_contains($path, "\0")) {
        // realpath() resuelve los "..": si el resultado no queda dentro de
        // la carpeta de fotos, alguien intenta leer otro archivo.
        $file = realpath($photosDir . '/' . substr($path, strlen('/fotos/')));
        if ($file !== false && is_file($file) && str_starts_with($file, $photosDir . DIRECTORY_SEPARATOR)) {
            header('Content-Type: ' . $type);
            header('X-Content-Type-Options: nosniff');
            // Un año: la dirección cambia con ?v= (photoUrls en photo-paths.js).
            header('Cache-Control: public, max-age=31536000');
            header('Content-Length: ' . filesize($file));
            readfile($file);
            return;
        }
    }
}

// Nunca "return false": el servidor de PHP entregaría cualquier archivo
// del proyecto.
http_response_code(404);
header('Content-Type: text/plain; charset=utf-8');
echo 'No encontrado';
