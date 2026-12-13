<?php

declare(strict_types=1);

namespace App\Auth;

use App\Http\ApiError;
use App\Http\Request;

// Protección CSRF: el navegador envía la cookie aunque la petición la
// provoque otro sitio. El token solo lo conoce nuestro frontend, así que
// toda petición que cambia algo tiene que traerlo en X-CSRF-Token.
final class Csrf
{
    public static function token(): string
    {
        return $_SESSION['csrf_token'];
    }

    public static function check(Request $request): void
    {
        // El ingreso no lo lleva: todavía no hay sesión de donde sacarlo.
        if ($request->method === 'GET' || $request->path === '/auth/login') {
            return;
        }
        // Primero la sesión: si venció, el mensaje útil es "inicie sesión".
        if (Session::userId() === null) {
            throw ApiError::unauthenticated();
        }
        // hash_equals tarda lo mismo acierte o no: no deja adivinar el
        // token midiendo tiempos.
        if (!hash_equals(self::token(), $request->header('X-CSRF-Token') ?? '')) {
            throw new ApiError(403, 'CSRF', 'La sesión cambió desde que abrió esta página. Recárguela e inténtelo de nuevo.');
        }
    }
}
