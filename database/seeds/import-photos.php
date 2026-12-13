<?php

// Carga por lotes las fotos que el equipo tenía en Drive, ya descargadas en
// una carpeta (con subcarpetas). Cada foto se asigna a su recolecta por el
// código que trae el nombre del archivo.
//
//   php database/seeds/import-photos.php "C:\ruta\FOTOS"         modo prueba: no escribe nada
//   php database/seeds/import-photos.php "C:\ruta\FOTOS" --run   hace la carga
//
// Se puede volver a correr: una recolecta que ya tiene fotos se salta entera.

declare(strict_types=1);

use App\Db\Database;
use App\Services\PhotoService;

// Si la carpeta quedara publicada por error, no se puede usar desde el navegador.
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

require dirname(__DIR__, 2) . '/backend/bootstrap.php';

// Los mismos valores de src/photos/compress-photo.js: una foto cargada aquí
// queda igual que una subida desde la página. Si cambian allá, cambiar aquí.
const FULL_SIDE = 1600;
const THUMB_SIDE = 480;
const QUALITIES = [80, 70, 60]; // se baja solo si pasa de MAX_BYTES
const MAX_BYTES = 2 * 1024 * 1024;
const MAX_INPUT_BYTES = 30 * 1024 * 1024;

// Fotos que se comprimen en modo prueba para calcular el espacio. Comprimir
// todas tardaría lo mismo que la carga real.
const SAMPLE_SIZE = 20;

function fail(string $message): never
{
    fwrite(STDERR, $message . PHP_EOL);
    exit(1);
}

function line(string $text = ''): void
{
    echo $text . PHP_EOL;
}

// ---------- Reconocer los archivos ----------

// "CITTED 0054 Mycena sp (4).jpg" → "CITTED-0054" · "CITTED-025P.jpg" → "CITTED-0025"
// "CITTED (195).jpg" → null: el número entre paréntesis lo puso Windows o
// Drive al copiar, no es el código de la recolecta.
function codeFromName(string $name): ?string
{
    return preg_match('/^CITTED[\s_-]*0*(\d{1,4})(?=[^\d]|$)/i', $name, $match)
        ? sprintf('CITTED-%04d', $match[1])
        : null;
}

// Motivo para saltar el archivo, o null si se puede cargar.
// $relative: ruta dentro de la carpeta elegida, con "/".
function skipReason(string $relative, int $bytes): ?string
{
    $name = basename($relative);
    $folders = mb_strtolower(substr($relative, 0, -strlen($name)));

    return match (true) {
        str_contains($folders, 'evidencia') => 'Está en una carpeta de evidencia',
        str_contains($folders, 'no en colecci') => 'Está en una carpeta "no en colección"',
        str_contains(mb_strtolower($name), 'descarte') => 'El nombre dice "descarte"',
        !preg_match('/\.(jpe?g|png|webp)$/i', $name) => 'No es una foto JPG, PNG o WebP',
        stripos($name, 'CITTED') === false => 'El nombre no trae CITTED',
        codeFromName($name) === null => 'El nombre trae CITTED pero no un código',
        $bytes > MAX_INPUT_BYTES => 'Pesa más de 30 MB',
        default => null,
    };
}

// ---------- Comprimir ----------

// Dibuja la foto con el lado más largo = $maxSide (nunca la agranda), sobre
// blanco por si es un PNG con transparencia.
function scaled(GdImage $source, int $maxSide): GdImage
{
    $width = imagesx($source);
    $height = imagesy($source);
    $scale = min(1, $maxSide / max($width, $height));
    $newWidth = max(1, (int) round($width * $scale));
    $newHeight = max(1, (int) round($height * $scale));

    $image = imagecreatetruecolor($newWidth, $newHeight);
    imagefill($image, 0, 0, imagecolorallocate($image, 255, 255, 255));
    imagecopyresampled($image, $source, 0, 0, 0, 0, $newWidth, $newHeight, $width, $height);
    return $image;
}

// El celular guarda la foto acostada y anota en el EXIF cómo girarla. Como
// el archivo nuevo no lleva EXIF, hay que girarla de verdad.
// 1 = derecha; imagerotate() gira en contra de las agujas del reloj.
function oriented(GdImage $image, int $orientation): GdImage
{
    if (in_array($orientation, [2, 5, 7], true)) {
        imageflip($image, IMG_FLIP_HORIZONTAL);
    } elseif ($orientation === 4) {
        imageflip($image, IMG_FLIP_VERTICAL);
    }
    $angle = [3 => 180, 5 => 90, 6 => -90, 7 => -90, 8 => 90][$orientation] ?? 0;
    return $angle === 0 ? $image : imagerotate($image, $angle, 0);
}

function webp(GdImage $image): string
{
    foreach (QUALITIES as $quality) {
        ob_start();
        $saved = imagewebp($image, null, $quality);
        $bytes = (string) ob_get_clean();
        if ($saved && $bytes !== '' && strlen($bytes) <= MAX_BYTES) {
            return $bytes;
        }
    }
    throw new RuntimeException('no se pudo comprimir a menos de 2 MB');
}

// Devuelve ['full' => ..., 'thumb' => ...] con el contenido de los dos WebP.
//
// GD solo conserva los puntos de la imagen: el archivo nuevo sale sin los
// metadatos de la cámara. Eso importa, porque el EXIF de un celular trae las
// coordenadas GPS exactas y en fincas privadas no se publican.
function compress(string $file): array
{
    // @: con un archivo dañado GD avisa y devuelve false; basta con el false.
    $source = @imagecreatefromstring(file_get_contents($file));
    if ($source === false) {
        throw new RuntimeException('no se pudo leer la imagen');
    }

    $orientation = 1;
    if (function_exists('exif_read_data') && @exif_imagetype($file) === IMAGETYPE_JPEG) {
        $exif = @exif_read_data($file);
        $orientation = (int) ($exif['Orientation'] ?? 1);
    }

    // Se gira después de reducir: girar la original necesita el doble de memoria.
    return [
        'full' => webp(oriented(scaled($source, FULL_SIDE), $orientation)),
        'thumb' => webp(oriented(scaled($source, THUMB_SIDE), $orientation)),
    ];
}

// ---------- Guardar ----------

// Todas las fotos de una recolecta en una sola transacción. Si el script se
// corta a la mitad, esa recolecta queda sin fotos y la próxima corrida la
// vuelve a hacer; con la mitad guardada, se saltaría y faltarían las demás.
// Devuelve false si alguien le subió fotos mientras tanto.
function savePhotos(string $code, array $photos, array $user): bool
{
    $write = fn (string $bytes, string $target): bool => file_put_contents($target, $bytes) === strlen($bytes);
    $saved = [];
    try {
        return Database::transaction(function () use ($code, $photos, $user, $write, &$saved): bool {
            $specimen = Database::run('SELECT * FROM specimens WHERE code = ? FOR UPDATE', [$code])->fetch();
            if (!$specimen || Database::run('SELECT id FROM photos WHERE specimen_id = ?', [$specimen['id']])->fetch()) {
                return false;
            }
            foreach ($photos as $photo) {
                $row = PhotoService::save($specimen, 'field', 'webp', $photo['full'], $photo['thumb'], $write, $user);
                $saved[] = $row['storage_path'];
            }
            return true;
        });
    } catch (Throwable $e) {
        // La base deshizo las filas; los archivos hay que quitarlos aparte.
        array_map(PhotoService::removeFiles(...), $saved);
        throw $e;
    }
}

// ---------- Reporte ----------

function megabytes(int|float $bytes): string
{
    return number_format($bytes / 1024 / 1024, 1, ',', '.') . ' MB';
}

// ['motivo' => ['ruta', ...]] → cada motivo con su total y tres ejemplos.
function printGroups(array $groups): void
{
    uasort($groups, fn (array $a, array $b): int => count($b) <=> count($a));
    foreach ($groups as $reason => $files) {
        line('  ' . $reason . ': ' . count($files));
        foreach (array_slice($files, 0, 3) as $file) {
            line("      $file");
        }
        if (count($files) > 3) {
            line('      … y ' . (count($files) - 3) . ' más');
        }
    }
}

// Varios textos cortos por línea, para que 106 recolectas quepan en pantalla.
function printColumns(array $items): void
{
    foreach (array_chunk($items, 5) as $row) {
        line('  ' . rtrim(implode('', array_map(fn (string $item): string => str_pad($item, 18), $row))));
    }
}

// ---------- Inicio ----------

$arguments = array_slice($argv, 1);
$run = in_array('--run', $arguments, true);
$paths = array_values(array_diff($arguments, ['--run']));
if (count($paths) !== 1 || str_starts_with($paths[0], '--')) {
    fail('Uso: php database/seeds/import-photos.php "C:\ruta\FOTOS" [--run]');
}
// En Windows, "C:\FOTOS\" entre comillas llega con una comilla pegada al final.
$root = realpath(rtrim($paths[0], '"\\/') . '/');
if ($root === false || !is_dir($root)) {
    fail("No se encontró la carpeta: {$paths[0]}");
}
if (!function_exists('imagewebp')) {
    fail('Este PHP no puede crear imágenes WebP. Active la extensión gd en php.ini (extension=gd) y vuelva a intentarlo.');
}
if (!function_exists('exif_read_data')) {
    line('Aviso: la extensión exif no está activa. Las fotos tomadas con el celular vertical pueden quedar acostadas.');
    line('       Para corregirlo, active extension=exif en php.ini.');
    line();
}
// Una foto abierta ocupa en memoria mucho más que el
// archivo. Es un script que se corre a mano: no hace falta un límite.
ini_set('memory_limit', '-1');

// Las fotos quedan registradas a nombre de la primera cuenta administradora.
$user = Database::run("SELECT * FROM users WHERE role = 'admin' AND is_active = 1 ORDER BY id LIMIT 1")->fetch();
if (!$user) {
    fail('No hay ninguna cuenta administradora activa.');
}

// Código → ¿ya tiene fotos? (0 o 1)
$specimens = Database::run(
    'SELECT code, EXISTS (SELECT 1 FROM photos WHERE specimen_id = specimens.id) FROM specimens ORDER BY code'
)->fetchAll(PDO::FETCH_KEY_PAIR);

$total = 0;
$skipped = [];
$photos = []; // código → rutas dentro de la carpeta
$files = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($root, FilesystemIterator::SKIP_DOTS));
foreach ($files as $file) {
    $total++;
    $relative = str_replace('\\', '/', substr($file->getPathname(), strlen($root) + 1));
    $reason = skipReason($relative, $file->getSize());
    $code = codeFromName(basename($relative));
    if ($reason === null && !isset($specimens[$code])) {
        $reason = 'El código no existe en la base';
    } elseif ($reason === null && $specimens[$code]) {
        $reason = 'La recolecta ya tiene fotos';
    }

    if ($reason !== null) {
        $skipped[$reason][] = $relative;
    } else {
        $photos[$code][] = $relative;
    }
}
ksort($photos);
foreach ($photos as &$list) {
    // Orden natural: "(2)" antes que "(10)". A igual nombre, por carpeta.
    usort($list, fn (string $a, string $b): int => strnatcasecmp(basename($a), basename($b)) ?: strcmp($a, $b));
}
unset($list);

$planned = array_sum(array_map('count', $photos));
line($run ? 'CARGA DE FOTOS' : 'MODO PRUEBA: no se escribe nada. Para hacer la carga, agregue --run.');
line("Carpeta: $root");
line();

$failed = [];
$bytes = 0;
$counts = array_map('count', $photos);

if ($run) {
    $counts = [];
    $done = 0;
    foreach ($photos as $code => $list) {
        $compressed = [];
        foreach ($list as $relative) {
            try {
                $compressed[] = compress("$root/$relative");
            } catch (Throwable $e) {
                $failed[$e->getMessage()][] = $relative;
            }
            if (++$done % 25 === 0) {
                line("  $done de $planned fotos…");
            }
        }
        if (!$compressed) {
            continue;
        }
        if (!savePhotos($code, $compressed, $user)) {
            $skipped['La recolecta ya tiene fotos'] = [...$skipped['La recolecta ya tiene fotos'] ?? [], ...$list];
            $specimens[$code] = 1;
            continue;
        }
        $counts[$code] = count($compressed);
        foreach ($compressed as $photo) {
            $bytes += strlen($photo['full']) + strlen($photo['thumb']);
        }
    }
    line();
} elseif ($planned > 0) {
    // Muestra repartida entre todas las fotos, no solo las primeras.
    $all = array_merge(...array_values($photos));
    $size = min(SAMPLE_SIZE, $planned);
    $measured = 0;
    for ($i = 0; $i < $size; $i++) {
        $relative = $all[intdiv($i * $planned, $size)];
        try {
            $photo = compress("$root/$relative");
            $bytes += strlen($photo['full']) + strlen($photo['thumb']);
            $measured++;
        } catch (Throwable $e) {
            $failed[$e->getMessage()][] = $relative;
        }
    }
    $bytes = $measured ? $bytes / $measured * $planned : 0;
}

$without = array_keys(array_filter($specimens, fn ($has, $code) => !$has && !isset($counts[$code]), ARRAY_FILTER_USE_BOTH));
$loaded = array_sum($counts);

line("Archivos en la carpeta: $total");
line(($run ? 'Fotos cargadas: ' : 'Fotos que se cargarían: ') . $loaded . ' en ' . count($counts) . ' recolectas');
line('Archivos saltados: ' . array_sum(array_map('count', $skipped)));
if ($run) {
    line('Espacio que ocupan (fotos y miniaturas): ' . megabytes($bytes));
} else {
    line('Espacio aproximado (fotos y miniaturas): ' . megabytes($bytes) . ', calculado con ' . ($measured ?? 0) . ' fotos');
}

line();
line('Fotos por recolecta:');
printColumns(array_map(fn (string $code, int $count): string => "$code: $count", array_keys($counts), $counts));

line();
line('Recolectas sin ninguna foto: ' . count($without));
printColumns($without);

if ($skipped) {
    line();
    line('Archivos saltados, por motivo:');
    printGroups($skipped);
}
if ($failed) {
    line();
    line($run ? 'Fotos que NO se cargaron (súbalas a mano desde la página de la recolecta):' : 'Fotos de la muestra con problemas:');
    printGroups($failed);
}
