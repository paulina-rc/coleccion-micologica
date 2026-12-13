<?php

// Configuración de la API.
//
// Este archivo es la plantilla: se copia como backend/config.php y ahí se
// ponen los valores reales. config.php está en .gitignore porque en el
// hosting lleva la contraseña de la base; nunca va al repositorio.
// Los valores de aquí son los de XAMPP recién instalado.

declare(strict_types=1);

return [
    'db' => [
        // 127.0.0.1 y no "localhost": en Windows "localhost" puede probar
        // primero IPv6 y tardar más en cada conexión.
        'host' => '127.0.0.1',
        'port' => 3306,
        'name' => 'coleccion_micologica',
        'user' => 'root',
        'pass' => '',
    ],

    'app' => [
        // 'local' agrega el detalle técnico a los errores 500.
        // En el servidor SIEMPRE 'production'.
        'env' => 'local',
        // Dirección del sitio, sin "/" al final.
        'base_url' => 'http://localhost:5173',
    ],

    'session' => [
        'name' => 'micologia_sesion',
        // La sesión se cierra tras estos minutos sin usar el sistema (8 horas).
        'lifetime_minutes' => 480,
        // true en el servidor: la cookie solo viaja por HTTPS.
        // false en local, porque npm run dev usa HTTP.
        'cookie_secure' => false,
    ],

    'paths' => [
        // Carpeta de las fotos. data/ ya está en .gitignore: las fotos
        // reales nunca van al repositorio.
        'photos_dir' => dirname(__DIR__) . '/data/fotos',
    ],
];
