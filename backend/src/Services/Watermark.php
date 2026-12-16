<?php

declare(strict_types=1);

namespace App\Services;

use GdImage;
use RuntimeException;

// Copia pública de una foto: más pequeña y con dos logos del CITTED, como lo
// pidió el equipo. Uno a color en la esquina, para dar el crédito, y otro blanco, casi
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
        $white = self::asset('watermark-white.png');
        $color = self::asset('watermark-color.png');
        if (!$photo || !$white || !$color) {
            throw new RuntimeException("No se pudo poner la marca de agua a $source");
        }

        $scale = min(1, self::MAX_SIDE / max(imagesx($photo), imagesy($photo)));
        $copy = self::resize($photo, (int) round(imagesx($photo) * $scale), (int) round(imagesy($photo) * $scale));
        $width = imagesx($copy);
        $height = imagesy($copy);

        $side = min($width, $height);

        // Centro: blanco con sombra oscura. Esquina: a color con borde blanco.
        $size = $side * self::CENTER_SIZE;
        $x = ($width - $size) / 2;
        $y = ($height - $size * self::ratio($white)) / 2;
        self::stamp($copy, $white, $x, $y, $size, self::CENTER_OPACITY, -255, [[1, 1]]);

        $size = $side * self::CORNER_SIZE;
        $x = $width - $size - $side * self::MARGIN;
        $y = $height - $size * self::ratio($color) - $side * self::MARGIN;
        self::stamp($copy, $color, $x, $y, $size, self::CORNER_OPACITY, 255, [[-1, -1], [1, -1], [-1, 1], [1, 1]]);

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

    private static function asset(string $name): GdImage|false
    {
        return @imagecreatefrompng(dirname(__DIR__, 2) . "/assets/$name");
    }

    private static function ratio(GdImage $logo): float
    {
        return imagesy($logo) / imagesx($logo);
    }

    // Pone el logo sobre una silueta de contraste, corrida hacia cada lado de
    // $sides: sin ella no se ve en fondos de su mismo color. $outline: 255,
    // silueta blanca; -255, negra.
    private static function stamp(
        GdImage $photo,
        GdImage $logo,
        float $x,
        float $y,
        float $width,
        float $opacity,
        int $outline,
        array $sides
    ): void {
        $width = max(20, (int) round($width));
        $offset = max(1, (int) round($width / 60));
        $silhouette = self::tint($logo, $width, $opacity * 0.6, $outline);
        $mark = self::tint($logo, $width, $opacity, 0);
        $layers = [...array_map(fn (array $side): array => [$silhouette, ...$side], $sides), [$mark, 0, 0]];
        foreach ($layers as [$layer, $dx, $dy]) {
            $left = (int) round($x) + $dx * $offset;
            $top = (int) round($y) + $dy * $offset;
            imagecopy($photo, $layer, $left, $top, 0, 0, imagesx($layer), imagesy($layer));
        }
    }

    // El logo con ese ancho y esa opacidad. $light: 255 lo deja blanco, -255
    // negro y 0 conserva sus colores.
    private static function tint(GdImage $logo, int $width, float $opacity, int $light): GdImage
    {
        $image = self::resize($logo, $width, (int) round($width * self::ratio($logo)));
        imagealphablending($image, false);
        // Suma transparencia sin perder la que ya trae el PNG.
        imagefilter($image, IMG_FILTER_COLORIZE, $light, $light, $light, (int) round(127 * (1 - $opacity)));
        return $image;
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
