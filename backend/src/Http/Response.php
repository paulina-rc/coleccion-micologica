<?php

declare(strict_types=1);

namespace App\Http;

// Respuesta de la API. Las rutas la devuelven y public/index.php la envía.
final class Response
{
    private function __construct(
        private readonly int $status,
        private readonly ?array $body,
    ) {
    }

    public static function json(array $body, int $status = 200): self
    {
        return new self($status, $body);
    }

    // 204: salió bien y no hay nada que devolver.
    public static function noContent(): self
    {
        return new self(204, null);
    }

    public static function error(ApiError $e): self
    {
        $error = ['code' => $e->errorCode, 'message' => $e->getMessage()];
        if ($e->field !== null) {
            $error['field'] = $e->field;
        }
        return new self($e->http, ['error' => $error]);
    }

    public function send(): void
    {
        http_response_code($this->status);
        header_remove('X-Powered-By'); // no anunciar la versión de PHP
        header('X-Content-Type-Options: nosniff');
        // Son datos de una sesión: ni el navegador ni un proxy los guardan.
        header('Cache-Control: no-store');

        if ($this->body !== null) {
            header('Content-Type: application/json; charset=utf-8');
            echo json_encode(
                $this->body,
                JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR
            );
        }
    }
}
