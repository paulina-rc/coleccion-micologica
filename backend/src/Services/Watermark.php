<?php

declare(strict_types=1);

namespace App\Services;

use GdImage;
use RuntimeException;

// Copia pública de una foto: más pequeña y con dos logos blancos del CITTED, como lo
// pidió el equipo. Uno visible en la esquina, para dar el crédito, y otro casi
// transparente en el centro: no estorba al estudiar el hongo, pero al acercar
// la foto se nota, y prueba de dónde salió aunque recorten la esquina.
final class Watermark
{
    private const MAX_SIDE = 1200; // basta para la ficha; la original tiene 1600
    private const QUALITY = 78;
    // Tamaños: parte del lado corto. Opacidad: 0 no se ve; 1 tapa la foto.
    private const CORNER_SIZE = 0.13;
    private const CORNER_OPACITY = 0.9;
    private const CENTER_SIZE = 0.12;
    private const CENTER_OPACITY = 0.1;
    private const MARGIN = 0.035; // de la esquina a la orilla

    // Crea $target a partir de $source. El formato de salida es el de $target.
    public static function apply(string $source, string $target): void
    {
        $photo = @imagecreatefromstring((string) file_get_contents($source));
        $logo = @imagecreatefrompng(dirname(__DIR__, 2) . '/assets/watermark.png');
        if (!$photo || !$logo) {
            throw new RuntimeException("No se pudo poner la marca de agua a $source");
        }

        $scale = min(1, self::MAX_SIDE / max(imagesx($photo), imagesy($photo)));
        $copy = self::resize($photo, (int) round(imagesx($photo) * $scale), (int) round(imagesy($photo) * $scale));
        $width = imagesx($copy);
        $height = imagesy($copy);

        $side = min($width, $height);

        $logoHeight = imagesy($logo) / imagesx($logo);

        $size = $side * self::CENTER_SIZE;
        self::stamp($copy, $logo, ($width - $size) / 2, ($height - $size * $logoHeight) / 2, $size, self::CENTER_OPACITY);

        $size = $side * self::CORNER_SIZE;
        $margin = $side * self::MARGIN;
        self::stamp($copy, $logo, $width - $size - $margin, $height - $size * $logoHeight - $margin, $size, self::CORNER_OPACITY);

        if (!is_dir(dirname($target))) {
            mkdir(dirname($target), 0755, true);
        }
        $saved = match (strtolower(pathinfo($target, PATHINFO_EXTENSION))) {
            'webp' => imagewebp($copy, $target, self::QUALITY),
            'jpg' => imagejpeg($copy, $target, self::QUALITY),
            'png' => imagepng($copy, $target),
        };
        if (!$saved) {
            throw new RuntimeException("No se pudo guardar $target");
        }
    }

    // Pone el logo blanco con una sombra oscura: sin ella no se ve sobre un
    // hongo o un fondo claros.
    private static function stamp(GdImage $photo, GdImage $logo, float $x, float $y, float $width, float $opacity): void
    {
        $width = max(20, (int) round($width));
        $shadow = max(1, (int) round($width / 60));
        foreach ([[$shadow, -255, $opacity * 0.6], [0, 0, $opacity]] as [$offset, $light, $alpha]) {
            $mark = self::resize($logo, $width, (int) round($width * imagesy($logo) / imagesx($logo)));
            imagealphablending($mark, false);
            // Suma transparencia sin perder la que ya trae el PNG; -255 deja
            // el logo negro, para la sombra.
            imagefilter($mark, IMG_FILTER_COLORIZE, $light, $light, $light, (int) round(127 * (1 - $alpha)));
            imagecopy($photo, $mark, (int) round($x) + $offset, (int) round($y) + $offset, 0, 0, imagesx($mark), imagesy($mark));
        }
    }

    private static function resize(GdImage $source, int $width, int $height): GdImage
    {
        $image = imagecreatetruecolor($width, $height);
        // Conserva la transparencia del logo al cambiarle el tamaño.
        imagealphablending($image, false);
        imagesavealpha($image, true);
        imagecopyresampled($image, $source, 0, 0, 0, 0, $width, $height, imagesx($source), imagesy($source));
        imagealphablending($image, true);
        return $image;
    }
}
