<?php

// Crea una cuenta desde la consola. Sirve para la primera cuenta
// administradora, cuando todavía nadie puede entrar a crear las demás.
//
//   php database/seeds/create-admin.php correo@ejemplo.com "Nombre Completo" [admin|professor]
//
// Sin rol, crea una cuenta admin. La contraseña temporal se muestra una
// sola vez; el sistema obliga a cambiarla en el primer ingreso.

declare(strict_types=1);

use App\Db\Database;

// Si la carpeta quedara publicada por error, no se puede usar desde el navegador.
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

require dirname(__DIR__, 2) . '/backend/bootstrap.php';

function fail(string $message): never
{
    fwrite(STDERR, $message . PHP_EOL);
    exit(1);
}

// Sin 0/o, 1/l/i para que nadie se confunda al copiarla a mano.
function temporaryPassword(int $length = 14): string
{
    $letters = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ';
    $digits = '23456789';
    $alphabet = $letters . $digits;
    do {
        $password = '';
        for ($i = 0; $i < $length; $i++) {
            $password .= $alphabet[random_int(0, strlen($alphabet) - 1)];
        }
        // Se repite si salió sin letras o sin números.
    } while (strpbrk($password, $letters) === false || strpbrk($password, $digits) === false);
    return $password;
}

$email = trim($argv[1] ?? '');
$fullName = trim($argv[2] ?? '');
$role = $argv[3] ?? 'admin';

if ($email === '' || $fullName === '') {
    fail('Uso: php database/seeds/create-admin.php correo@ejemplo.com "Nombre Completo" [admin|professor]');
}
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    fail("El correo no es válido: $email");
}
if (!in_array($role, ['admin', 'professor'], true)) {
    fail("El rol debe ser admin o professor, no: $role");
}

if (Database::run('SELECT id FROM users WHERE email = ?', [$email])->fetch()) {
    fail("Ya existe una cuenta con el correo $email. No se cambió nada.");
}

$password = temporaryPassword();
Database::run(
    'INSERT INTO users (email, password_hash, full_name, role, must_change_password) VALUES (?, ?, ?, ?, 1)',
    [$email, password_hash($password, PASSWORD_DEFAULT), $fullName, $role]
);

echo "Cuenta creada: $email ($role)" . PHP_EOL;
echo "Contraseña temporal: $password" . PHP_EOL;
echo 'Cópiela ahora: no se vuelve a mostrar. El sistema pedirá cambiarla al entrar.' . PHP_EOL;
