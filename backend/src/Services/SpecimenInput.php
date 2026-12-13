<?php

declare(strict_types=1);

namespace App\Services;

use App\Http\ApiError;
use DateTimeImmutable;

// Lee los datos que manda el formulario y los convierte al tipo de su
// columna. $path usa los nombres del formulario: 'substrate',
// 'field.body_shape', 'taxon.genus'. Un dato con mal formato da un error
// 422 en español con ese nombre en "field".
final class SpecimenInput
{
    // TEXT de MariaDB guarda 65 535 bytes y una letra ocupa hasta 4.
    private const TEXT_MAX = 16000;

    public function __construct(private readonly array $data)
    {
    }

    public function has(string $key): bool
    {
        return array_key_exists($key, $this->data);
    }

    // Quita espacios a los lados y convierte '' en null: un campo que se
    // borró en el formulario queda vacío, no con un texto en blanco.
    public static function clean(mixed $value): ?string
    {
        $text = trim((string) $value, ' ');
        return $text === '' ? null : $text;
    }

    public function text(string $path, int $max = self::TEXT_MAX): ?string
    {
        $value = $this->raw($path);
        if ($value === null) {
            return null;
        }
        if (is_array($value) || is_bool($value)) {
            throw ApiError::validation('Uno de los textos no tiene el formato esperado.', $path);
        }
        $text = self::clean($value);
        if ($text !== null && mb_strlen($text) > $max) {
            throw ApiError::validation("Uno de los textos es demasiado largo (máximo $max caracteres).", $path);
        }
        return $text;
    }

    public function integer(string $path): ?int
    {
        $value = $this->raw($path);
        if ($value === null) {
            return null;
        }
        $number = is_bool($value) ? false : filter_var($value, FILTER_VALIDATE_INT, [
            'options' => ['min_range' => -2147483648, 'max_range' => 2147483647], // lo que cabe en INT
        ]);
        if ($number === false) {
            throw ApiError::validation('Escriba un número entero.', $path);
        }
        return $number;
    }

    public function decimal(string $path): ?float
    {
        $value = $this->raw($path);
        if ($value === null) {
            return null;
        }
        if (!is_numeric($value)) {
            throw ApiError::validation('Escriba solo el número, por ejemplo 10.4512.', $path);
        }
        return (float) $value;
    }

    public function date(string $path): ?string
    {
        $value = $this->raw($path);
        if ($value === null) {
            return null;
        }
        // Se vuelve a escribir y se compara: PHP aceptaría "2026-02-31" y
        // lo convertiría en 3 de marzo sin avisar.
        $date = is_string($value) ? DateTimeImmutable::createFromFormat('!Y-m-d', $value) : false;
        if ($date === false || $date->format('Y-m-d') !== $value) {
            throw ApiError::validation('La fecha no es válida.', $path);
        }
        return $value;
    }

    // Siempre "HH:MM:SS", como lo devuelve la base: así se pueden comparar como texto.
    public function time(string $path): ?string
    {
        $value = $this->raw($path);
        if ($value === null) {
            return null;
        }
        if (!is_string($value) || !preg_match('/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/D', $value)) {
            throw ApiError::validation('La hora no es válida.', $path);
        }
        return strlen($value) === 5 ? "$value:00" : $value;
    }

    public function enum(string $path, array $allowed, string $default): string
    {
        $value = $this->raw($path) ?? $default;
        if (!in_array($value, $allowed, true)) {
            throw ApiError::validation('Elija una de las opciones de la lista.', $path);
        }
        return $value;
    }

    // Créditos: ['collector' => ['A. Pérez', …], …], ya sin textos vacíos.
    public function people(array $roles): array
    {
        $people = $this->raw('people') ?? [];
        $clean = [];
        foreach (is_array($people) ? $people : [null] as $role => $names) {
            if (!in_array($role, $roles, true) || !is_array($names)) {
                throw ApiError::validation('Los créditos no tienen el formato esperado.', 'people');
            }
            $clean[$role] = self::cleanNames($names, 'people');
        }
        return $clean;
    }

    // Lista de nombres: ['A. Pérez', …], ya sin textos vacíos.
    public function names(string $path): array
    {
        $names = $this->raw($path) ?? [];
        if (!is_array($names)) {
            throw ApiError::validation('La lista de nombres no tiene el formato esperado.', $path);
        }
        return self::cleanNames($names, $path);
    }

    private static function cleanNames(array $names, string $path): array
    {
        $clean = [];
        foreach ($names as $name) {
            $text = is_string($name) ? self::clean($name) : null;
            if ($text !== null && mb_strlen($text) > 150) {
                throw ApiError::validation('Uno de los nombres es demasiado largo (máximo 150 caracteres).', $path);
            }
            if ($text !== null) {
                $clean[] = $text;
            }
        }
        return $clean;
    }

    private function raw(string $path): mixed
    {
        $value = $this->data;
        foreach (explode('.', $path) as $key) {
            if (!is_array($value)) {
                return null;
            }
            $value = $value[$key] ?? null;
        }
        return $value;
    }
}
