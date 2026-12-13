<?php

declare(strict_types=1);

namespace App\Http;

// Relaciona método + ruta con la función que responde.
// '/specimens/{code}' acepta cualquier valor en {code} y se lo pasa a la
// función como segundo argumento: fn (Request $request, array $params).
final class Router
{
    private array $routes = [];

    public function add(string $method, string $pattern, callable $handler): void
    {
        $regex = preg_replace('/\{(\w+)\}/', '(?<$1>[^/]+)', $pattern);
        $this->routes[] = [$method, '#^' . $regex . '$#D', $handler];
    }

    public function dispatch(Request $request): Response
    {
        foreach ($this->routes as [$method, $regex, $handler]) {
            if ($method === $request->method && preg_match($regex, $request->path, $matches)) {
                // preg_match repite cada valor con nombre y con número:
                // se dejan solo los que tienen nombre.
                $named = array_filter($matches, 'is_string', ARRAY_FILTER_USE_KEY);
                return $handler($request, array_map('rawurldecode', $named));
            }
        }
        throw ApiError::notFound();
    }
}
