<?php

declare(strict_types=1);

namespace App;

// Valores de backend/config.php, disponibles en cualquier clase.
final class Config
{
    private static array $values = [];

    public static function load(array $values): void
    {
        self::$values = $values;
    }

    // Config::get('db.host') lee ['db']['host']. Devuelve null si no existe.
    public static function get(string $key): mixed
    {
        $value = self::$values;
        foreach (explode('.', $key) as $part) {
            if (!is_array($value) || !array_key_exists($part, $value)) {
                return null;
            }
            $value = $value[$part];
        }
        return $value;
    }
}
