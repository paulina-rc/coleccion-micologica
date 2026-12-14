<?php

declare(strict_types=1);

namespace App\Http;

use RuntimeException;

// Error previsto de la API. Se lanza desde cualquier parte y bootstrap.php
// lo convierte en la respuesta JSON de docs/api.md.
// $message va en español: el frontend lo muestra tal cual.
final class ApiError extends RuntimeException
{
    public function __construct(
        public readonly int $http,
        public readonly string $errorCode, // "code" ya existe en Exception y es un número
        string $message,
        public readonly ?string $field = null,
    ) {
        parent::__construct($message);
    }

    public static function badRequest(string $message = 'La petición no es válida.'): self
    {
        return new self(400, 'BAD_REQUEST', $message);
    }

    public static function unauthenticated(string $message = 'Inicie sesión para continuar.'): self
    {
        return new self(401, 'UNAUTHENTICATED', $message);
    }

    public static function forbidden(): self
    {
        return new self(403, 'FORBIDDEN', 'Su cuenta no tiene permiso para hacer esto.');
    }

    public static function notFound(string $message = 'No se encontró lo que busca.'): self
    {
        return new self(404, 'NOT_FOUND', $message);
    }

    // El dato ya existe. $field: el campo del formulario que se repite.
    public static function conflict(string $message, ?string $field = null): self
    {
        return new self(409, 'CONFLICT', $message, $field);
    }

    public static function validation(string $message, ?string $field = null): self
    {
        return new self(422, 'VALIDATION', $message, $field);
    }
}
