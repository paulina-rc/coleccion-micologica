# Seguridad

Cómo se protegen los datos del sistema.

## Por qué la seguridad está en la base de datos

El sitio es estático: GitHub Pages solo entrega HTML, CSS y JavaScript, y no hay un servidor propio. El navegador habla directo con Supabase usando la clave pública de `src/config.js`, que cualquiera puede ver. Por eso la protección no puede depender del JavaScript: está en PostgreSQL, con políticas RLS, triggers y funciones.

## Qué protege el sistema

| Medida                    | Dónde                      | Qué hace                                                                                                                |
| ------------------------- | -------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| RLS en todas las tablas   | `01_schema.sql`            | Solo las cuentas con perfil activo leen y escriben                                                                      |
| Roles                     | `02_security.sql`          | `admin` y `professor`. Algunas acciones son solo de administración, como la importación                                 |
| Propietarios de fincas    | Tabla `site_owners`        | Solo la cuenta de administración la puede leer                                                                          |
| Ficha pública del QR      | `public_specimen`          | Devuelve solo los campos permitidos, sin propietario ni coordenadas, y solo si la recolecta está publicada              |
| Clave del QR              | `qr_token`                 | La dirección lleva código y clave: no basta con adivinar el código                                                      |
| Código y clave fijos      | Trigger `protect_specimen` | Ni el código ni la clave se pueden cambiar después de creados, porque forman la URL impresa                             |
| Validación en el servidor | `save_specimen`            | El guardado del formulario se valida en la base, en una sola transacción                                                |
| Funciones públicas        | `03_public_functions.sql`  | Solo `public_specimen`, `public_selection` y `ping` están abiertas a visitantes sin cuenta                              |
| Registro abierto          | Supabase Auth              | Desactivado: las cuentas las crea la administración                                                                     |
| Contraseñas               | Supabase Auth              | Guardadas con hash. Mínimo de 10 caracteres, con letras y números [POR CONFIRMAR: que esté configurado así en Supabase] |
| Fotos                     | Bucket `photos`            | Solo WebP o JPEG, máximo 2 MB. Al comprimirlas en el navegador se borran los metadatos EXIF                             |
| Buscadores                | `public/robots.txt`        | `Disallow: /`: el sitio no se indexa                                                                                    |
| Secretos                  | GitHub                     | La `service_role` key y la contraseña de la base nunca entran al repositorio                                            |
| Repositorio               | GitHub                     | `main` protegida, push protection de secretos y alertas de Dependabot                                                   |

## Al agregar algo nuevo

- Toda tabla nueva lleva RLS y sus políticas en `02_security.sql`.
- Toda función nueva se cierra a `anon` de forma explícita.
- Ningún dato sensible se agrega a `public_specimen` ni a otra función pública.
- Ningún dato real (Excel, fotos, respaldos) se sube al repositorio.
