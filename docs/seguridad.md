# Seguridad

Cómo se protegen los datos del sistema.

## Dónde está la seguridad

El navegador nunca habla con la base de datos: todo pasa por la API (`/api/v1`), que corre en el mismo servidor. Cada ruta revisa en el servidor quién hace la petición y qué rol tiene, y vuelve a validar los datos. Lo que hace el JavaScript, como ocultar un botón, es solo comodidad: la decisión la toma la API.

La base solo acepta conexiones del propio servidor, con un usuario que puede leer y escribir datos, pero no crear ni cambiar tablas.

## Qué protege el sistema

| Medida                   | Dónde                                                                    | Qué hace                                                                                                                                                                                  |
| ------------------------ | ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ingreso                  | `Routes/auth.php`                                                        | El mensaje es el mismo si el correo no existe o si la contraseña está mal, para no revelar qué correos tienen cuenta                                                                      |
| Límite de intentos       | `Auth/RateLimiter.php`                                                   | 5 intentos fallidos por correo e IP en 15 minutos. Después hay que esperar                                                                                                                |
| Contraseñas              | `password_hash()` de PHP                                                 | Nunca se guardan en texto. Mínimo 10 caracteres, con letras y números. La contraseña temporal se cambia en el primer ingreso                                                              |
| Registro abierto         | —                                                                        | No existe: las cuentas las crea la administración en la página Cuentas                                                                                                                    |
| Sesión                   | `Auth/Session.php`                                                       | Cookie `HttpOnly`, `Secure` y `SameSite=Lax`. Identificador nuevo al ingresar. Se cierra tras 8 horas sin uso                                                                             |
| Contraseña cambiada      | `Auth/Guard.php`                                                         | Si la persona cambia su contraseña o la administración la reinicia, las demás sesiones de esa cuenta se cierran                                                                           |
| CSRF                     | `Auth/Csrf.php`                                                          | Toda petición que cambia algo trae el token `X-CSRF-Token`, que solo conoce la página del sistema                                                                                         |
| Roles                    | `Auth/Guard.php`                                                         | `admin` y `professor`; tabla completa en [api.md](api.md). Desactivar una cuenta o cambiarle el rol tiene efecto en su siguiente petición                                                 |
| Consultas                | `Db/Database.php`                                                        | Siempre preparadas, sin emulación: el texto que escribe la persona nunca forma parte del SQL                                                                                              |
| Propietarios de fincas   | `Routes/specimens.php`                                                   | Solo la administración los recibe                                                                                                                                                         |
| Ficha pública y catálogo | `PublicSpecimenService.php`, `PublicCatalogService.php`                  | Lista blanca de campos y solo recolectas publicadas. Nunca coordenadas exactas (el mapa usa un punto redondeado en el servidor), localidad exacta, propietarios ni observaciones internas |
| Respuesta igual          | `Routes/public.php`                                                      | Si la recolecta no está publicada, la clave no coincide o el código no existe, la respuesta es la misma, para no revelar qué códigos hay                                                  |
| Clave del QR             | `qr_token`                                                               | La dirección lleva código y clave: no basta con adivinar el código                                                                                                                        |
| Código y clave fijos     | `SpecimenService.php`                                                    | El guardado nunca cambia el código ni la clave, porque forman la dirección impresa en la etiqueta                                                                                         |
| Validación               | `SpecimenInput.php`, `SpecimenService.php`                               | Todo se valida en la API, aunque la página ya lo haya revisado                                                                                                                            |
| Fotos subidas            | `PhotoService.php`                                                       | Se revisa el tipo real por el contenido del archivo, máximo 2 MB. El nombre lo pone el servidor, nunca el del archivo subido                                                              |
| Metadatos de las fotos   | `src/photos/compress-photo.js`                                           | La foto se vuelve a dibujar en el navegador antes de subirla: el archivo no lleva los datos EXIF, que en un celular incluyen el GPS                                                       |
| Carpeta de fotos         | `public/.htaccess`                                                       | No se puede listar, y ningún archivo PHP de esa carpeta se ejecuta                                                                                                                        |
| Errores                  | `backend/bootstrap.php`                                                  | La persona ve un mensaje en español; el detalle técnico queda solo en el registro del servidor                                                                                            |
| Configuración            | `backend/config.php`                                                     | Fuera de la carpeta pública, con permisos `600`, y nunca en el repositorio                                                                                                                |
| Cabeceras                | `public/.htaccess`                                                       | HTTPS obligatorio, HSTS, `nosniff`, `Referrer-Policy`, `frame-ancestors` y archivos ocultos bloqueados                                                                                    |
| Buscadores               | `noindex` en cada página y cabecera `X-Robots-Tag` en `public/.htaccess` | El sitio y las fotos no aparecen en buscadores. `robots.txt` no bloquea la entrada a propósito: si lo hiciera, no podrían leer el `noindex`                                               |
| Copia de fotos y fichas  | `body.is-protected`, `src/photos/protect-photos.js`                      | Sin sesión no se descarga el PDF ni se guardan las fotos con el menú. Dificulta la copia, no la impide                                                                                    |
| Historial                | `Services/ChangeLog.php`                                                 | Cada cambio en una recolecta (datos, créditos y fotos) queda anotado: quién, qué, cuándo, antes y después                                                                                 |
| Repositorio              | GitHub                                                                   | `main` protegida, protección contra secretos en los push y alertas de Dependabot                                                                                                          |

## Cookies

El sistema usa una sola cookie, la de sesión, y solo después de ingresar. Es estrictamente necesaria para que el sistema funcione, así que no lleva banner de cookies. Las páginas públicas no crean ninguna. El inventario completo está en [privacidad.md](privacidad.md).

## Al agregar algo nuevo

- Toda ruta nueva empieza con `Guard::requireUser()` o `Guard::requireRole('admin')`. Las únicas sin sesión son las de `/public/…`, que son listas blancas.
- Toda consulta va con `Database::run()` y parámetros.
- Ningún dato sensible se agrega a una ruta pública.
- Todo dato que llega de la API entra a la página con `textContent`.
- Ningún dato real (Excel, fotos, volcados de la base) se sube al repositorio.
