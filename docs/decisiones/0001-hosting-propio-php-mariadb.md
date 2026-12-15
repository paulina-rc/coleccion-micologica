# 0001. Hosting propio con API en PHP y MariaDB

- **Estado:** aceptada
- **Fecha:** 2026-12-10
- **Reemplaza:** la arquitectura de GitHub Pages + Supabase (versiones 0.1.0 y 0.2.0)

## Contexto

Hasta la versión 0.2.0 el sistema se publica en GitHub Pages y usa Supabase para la base de datos, el inicio de sesión, los permisos (políticas RLS) y las fotos. Se eligió así porque no había un hosting disponible.

Ahora hay un hosting donado por un año, con cPanel:

- PHP 8.5, con `pdo_mysql`, `gd`, `intl`, `mbstring` y `sodium`.
- MariaDB 10.3 y PostgreSQL 9.2.24.
- Sin Node.js en el servidor (cPanel no ofrece "Setup Node.js App").
- SSH, tareas programadas (cron), AutoSSL y 1 GB de disco [POR CONFIRMAR: disco de la cuenta del sistema].

El sistema debe dejar de depender de un servicio gratuito externo y tener su propia base de datos.

## Decisión

1. **El frontend no cambia:** HTML, CSS y JavaScript compilados con Vite, servidos como archivos estáticos.
2. **API propia en PHP 8, sin framework**, con PDO y consultas preparadas. Rutas bajo `/api/v1`, contrato en [api.md](../api.md).
3. **Base de datos MariaDB**, con el SQL escrito para la versión 10.3.
4. **Las reglas van en PHP, no en la base.** Los permisos por rol, la validación del guardado, el código del espécimen y el historial los hace la API. La base guarda los datos con sus restricciones (`not null`, `unique`, llaves foráneas).
5. **Fotos en una carpeta del servidor**, con la misma regla de nombres de hoy ([photos.md](../photos.md)).
6. **Todo en un solo dominio:** frontend, `/api/v1` y fotos. La dirección de los QR será un subdominio de la UNED que apunte al hosting [POR CONFIRMAR: nombre del subdominio].
7. **No se migran los datos de Supabase.** Se recrean las cuentas y se importa el Excel del equipo.

## Alternativas descartadas

| Alternativa                     | Por qué no                                                                                                                              |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Seguir con Supabase             | El plan gratuito pausa la base sin uso, limita el espacio y deja el sistema en manos de un proveedor externo.                           |
| API en Node.js                  | El hosting no tiene Node.js.                                                                                                            |
| Laravel u otro framework de PHP | Son unas 15 rutas. Un framework agrega dependencias que hay que actualizar durante años.                                                |
| PostgreSQL del hosting          | La versión 9.2 no tiene soporte desde 2017.                                                                                             |
| Reglas en procedimientos de SQL | Los permisos tienen que estar en la API de todos modos. Con todo en PHP, las reglas quedan en un solo lugar y la base se puede cambiar. |

## Consecuencias

- Se reescribe `src/api/`; las páginas no cambian (todas las consultas ya pasan por esa carpeta).
- Hay más código propio que mantener: sesiones, permisos, subida de fotos y validaciones.
- El sistema usa una cookie de sesión. Es estrictamente necesaria, así que no lleva banner de cookies; los avisos dicen "cookie de sesión".
- Con `.htaccess` se pueden poner las cabeceras de seguridad que GitHub Pages no permitía.
- El desarrollo local necesita PHP y MariaDB (XAMPP).
- MariaDB 10.3 y el sistema del servidor están fuera de soporte. Si el proveedor no los actualiza, el sistema se puede mover a otro hosting con un volcado de la base y una copia de la carpeta de fotos.
- `keep-alive.yml`, la publicación en GitHub Pages y `supabase-js` se eliminan cuando el sistema nuevo esté en producción.

## Actualización: 15 de diciembre de 2026

El sistema está publicado desde el 14 de diciembre. Lo que quedó distinto de lo escrito arriba:

- **Dirección:** un dominio propio, `https://coleccion-micologica-citted.com`, y no un subdominio de la UNED.
- **Cuenta del hosting:** 500 MB de disco y sin SSH. Lo que se haría por SSH se hace con trabajos de cron ([despliegue.md](../despliegue.md), "El servidor actual").
- **Versión anterior:** GitHub Pages y Supabase se apagaron. `keep-alive.yml` y la carpeta `supabase/` salieron del repositorio y quedan en el historial de git.
