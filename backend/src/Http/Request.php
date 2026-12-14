<?php

declare(strict_types=1);

namespace App\Http;

// Petición que llegó a la API.
final class Request
{
    private const PREFIX = '/api/v1';

    public readonly string $method;
    // Ruta sin /api/v1: "/auth/login". Si no empieza con /api/v1 queda
    // vacía y el Router responde 404.
    public readonly string $path;

    public function __construct()
    {
        $this->method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');

        $path = parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH) ?: '';
        $this->path = str_starts_with($path, self::PREFIX . '/')
            ? substr($path, strlen(self::PREFIX))
            : '';
    }

    // Cuerpo JSON como arreglo.
    public function json(): array
    {
        // Exigir application/json impide que un formulario de otro sitio
        // envíe datos aquí: un <form> no puede mandar ese tipo. Importa
        // sobre todo en el ingreso, que no lleva token CSRF.
        if (!str_starts_with(strtolower($_SERVER['CONTENT_TYPE'] ?? ''), 'application/json')) {
            throw ApiError::badRequest();
        }
        $data = json_decode((string) file_get_contents('php://input'), true);
        if (!is_array($data)) {
            throw ApiError::badRequest();
        }
        return $data;
    }

    // Parámetro de la dirección (?taxon=3), o null si no viene. "?taxon[]=3"
    // llegaría como arreglo: se trata como si no viniera.
    public function query(string $name): ?string
    {
        $value = $_GET[$name] ?? null;
        return is_string($value) ? $value : null;
    }

    // Campo de texto de un formulario multipart (las fotos).
    public function form(string $name): ?string
    {
        $value = $_POST[$name] ?? null;
        return is_string($value) ? $value : null;
    }

    // Archivo subido: ['tmp_name' => …, 'size' => …, 'error' => …]. null si
    // no vino, o si vinieron varios con el mismo nombre ("full[]").
    public function file(string $name): ?array
    {
        $file = $_FILES[$name] ?? null;
        return $file !== null && is_string($file['tmp_name']) ? $file : null;
    }

    // Si la petición pasa de post_max_size, PHP no da error: entrega $_POST
    // y $_FILES vacíos. Sin revisar el tamaño, parecería que la persona no
    // llenó el formulario.
    public function exceedsPostMaxSize(): bool
    {
        $setting = trim((string) ini_get('post_max_size'));
        $limit = (int) $setting * match (strtoupper(substr($setting, -1))) {
            'G' => 1024 ** 3,
            'M' => 1024 ** 2,
            'K' => 1024,
            default => 1,
        };
        // "0" o vacío: sin límite.
        return $limit > 0 && (int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > $limit;
    }

    // header('X-CSRF-Token') → $_SERVER['HTTP_X_CSRF_TOKEN']
    public function header(string $name): ?string
    {
        return $_SERVER['HTTP_' . strtoupper(str_replace('-', '_', $name))] ?? null;
    }

    // Solo REMOTE_ADDR: X-Forwarded-For lo puede inventar quien hace la
    // petición y serviría para saltarse el límite de intentos.
    public function ip(): string
    {
        return $_SERVER['REMOTE_ADDR'] ?? '';
    }
}
