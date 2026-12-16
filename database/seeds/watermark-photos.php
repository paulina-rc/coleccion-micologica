<?php

// Crea las copias públicas con marca de agua de las fotos que ya existen.
//
//   php database/seeds/watermark-photos.php          solo las que faltan
//   php database/seeds/watermark-photos.php --all    todas (si cambia el logo)
//
// No toca las originales ni la base. Se puede cortar y volver a correr.

declare(strict_types=1);

use App\Config;
use App\Services\Watermark;

require dirname(__DIR__, 2) . '/backend/bootstrap.php';

if (PHP_SAPI !== 'cli') {
    exit(1);
}
ini_set('memory_limit', '-1');

$originals = Config::get('paths.photos_dir');
$public = Config::get('paths.public_photos_dir');
// Con la misma carpeta, la marca quedaría sobre las originales, sin vuelta.
if (!is_dir($originals) || realpath($originals) === realpath($public)) {
    fwrite(STDERR, "Revise photos_dir y public_photos_dir en backend/config.php.\n");
    exit(1);
}

$all = in_array('--all', $argv, true);
$done = $skipped = $failed = 0;
foreach (glob("$originals/CITTED-*/*.{webp,jpg,png}", GLOB_BRACE) as $file) {
    $target = $public . substr($file, strlen($originals));
    if (!$all && is_file($target)) {
        $skipped++;
        continue;
    }
    try {
        Watermark::apply($file, $target);
        $done++;
    } catch (Throwable $e) {
        $failed++;
        echo 'Error: ', $e->getMessage(), PHP_EOL;
    }
}
echo "Listo. Creadas: $done. Ya estaban: $skipped. Con error: $failed.", PHP_EOL;
exit($failed ? 1 : 0);
