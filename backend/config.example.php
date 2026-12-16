<?php

// Configuración de la API.
//
// Este archivo es la plantilla: se copia como backend/config.php y ahí se
// ponen los valores reales. config.php está en .gitignore porque en el
// hosting lleva la contraseña de la base; nunca va al repositorio.
// Los valores de aquí son los de XAMPP recién instalado.
//
// En el hosting va en ~/coleccion/backend/config.php, fuera de public_html,
// con permisos 600. "Hosting:" marca cada valor que cambia allá; USUARIO es
// el usuario de cPanel (pasos completos en docs/despliegue.md).

declare(strict_types=1);

return [
    'db' => [
        // 127.0.0.1 y no "localhost": en Windows "localhost" puede probar
        // primero IPv6 y tardar más en cada conexión.
        // Hosting: 'localhost', porque cPanel da los permisos a ese nombre.
        'host' => '127.0.0.1',
        'port' => 3306,
        'name' => 'coleccion_micologica', // Hosting: 'USUARIO_…', como sale en cPanel
        'user' => 'root', // Hosting: 'USUARIO_…'
        'pass' => '', // Hosting: la contraseña de ese usuario
    ],

    'app' => [
        // 'local' agrega el detalle técnico a los errores 500.
        // Hosting: SIEMPRE 'production'.
        'env' => 'local',
    ],

    'session' => [
        'name' => 'micologia_sesion',
        // La sesión se cierra tras estos minutos sin usar el sistema (8 horas).
        'lifetime_minutes' => 480,
        // Hosting: true. La cookie solo viaja por HTTPS.
        // false en local, porque npm run dev usa HTTP.
        'cookie_secure' => false,
    ],

    'paths' => [
        // Fotos originales: fuera de la carpeta pública, la API las entrega
        // solo con sesión. data/ ya está en .gitignore: las fotos
        // reales nunca van al repositorio.
        // Hosting: '/home/USUARIO/coleccion/fotos'.
        'photos_dir' => dirname(__DIR__) . '/data/fotos',
        // Copias con marca de agua, las que ve el público (/fotos/…).
        // Hosting: '/home/USUARIO/public_html/fotos'.
        'public_photos_dir' => dirname(__DIR__) . '/data/fotos-publicas',
    ],
];
