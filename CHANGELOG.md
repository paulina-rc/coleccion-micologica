# Registro de cambios

Todos los cambios importantes de este proyecto se anotan aquí.
Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/); versiones con [SemVer](https://semver.org/lang/es/).

## [Sin publicar]

## [0.3.0] - 2026-12-14

El sistema deja Supabase y GitHub Pages: funciona con una API propia en PHP y una base de datos MariaDB, listo para publicarse en el hosting.

### Agregado

- API en PHP sin framework, con base de datos MariaDB: inicio de sesión, permisos por rol, guardado de recolectas, fotos, ficha pública, etiquetas e importación.
- Sesión con cookie segura, protección CSRF y límite de intentos de ingreso. Si cambia la contraseña de una cuenta, se cierran sus demás sesiones.
- Portada pública con cifras de la colección y catálogo de las recolectas publicadas, con buscador y filtros.
- Ficha pública con galería de fotos, QR en computadora y descarga en PDF.
- Página Cuentas para la administración: crear cuentas, cambiar el rol, desactivarlas y reiniciar contraseñas.
- Página Giras y sitios: el equipo registra giras y la administración crea y completa los sitios.
- Reporte de recolectas con filtros, listo para guardar en PDF.
- Botón con un ojo para ver la contraseña mientras se escribe, en el ingreso y en el cambio de contraseña.
- Opción de dejar publicadas las recolectas al importar el Excel.
- Carga por consola de las fotos que esa# Registro de cambios

Todos los cambios importantes de este proyecto se anotan aquí.
Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/); versiones con [SemVer](https://semver.org/lang/es/).

## [Sin publicar]

## [1.0.0] - 2026-12-15

Primera versión en producción: el sistema está publicado en <https://coleccion-micologica-citted.com>, con su propia base de datos.

### Agregado

- Página "Privacidad y cookies": qué datos de personas guarda el sistema, para qué, quién los ve y cómo pedir que se corrijan o eliminen.
- Aviso de la cookie de sesión en el ingreso, y enlaces a la página de privacidad en las páginas públicas.
- Ícono de la pestaña (favicon) en todas las páginas.
- Inventario de datos personales (`docs/privacidad.md`).

### Cambiado

- La dirección con `www` lleva a la dirección principal, sin `www`.
- La guía de despliegue describe el servidor actual: sin SSH, con las sesiones en una carpeta propia y con el respaldo mensual de las fotos.

### Corregido

- La API redirige a HTTPS por sí sola. En el hosting respondía también por HTTP.

### Eliminado

- Versión anterior con Supabase y GitHub Pages: la tarea `keep-alive.yml` y la carpeta `supabase/`.

### Seguridad

- Actualización de dos dependencias de las herramientas de desarrollo con vulnerabilidades conocidas. No forman parte del sitio publicado.

## [0.3.0] - 2026-12-14

El sistema deja Supabase y GitHub Pages: funciona con una API propia en PHP y una base de datos MariaDB, listo para publicarse en el hosting.

### Agregado

- API en PHP sin framework, con base de datos MariaDB: inicio de sesión, permisos por rol, guardado de recolectas, fotos, ficha pública, etiquetas e importación.
- Sesión con cookie segura, protección CSRF y límite de intentos de ingreso. Si cambia la contraseña de una cuenta, se cierran sus demás sesiones.
- Portada pública con cifras de la colección y catálogo de las recolectas publicadas, con buscador y filtros.
- Ficha pública con galería de fotos, QR en computadora y descarga en PDF.
- Página Cuentas para la administración: crear cuentas, cambiar el rol, desactivarlas y reiniciar contraseñas.
- Página Giras y sitios: el equipo registra giras y la administración crea y completa los sitios.
- Reporte de recolectas con filtros, listo para guardar en PDF.
- Botón con un ojo para ver la contraseña mientras se escribe, en el ingreso y en el cambio de contraseña.
- Opción de dejar publicadas las recolectas al importar el Excel.
- Carga por consola de las fotos que estaban en Drive (`database/seeds/import-photos.php`).
- Página 404, reglas de Apache (`.htaccess`) con HTTPS y cabeceras de seguridad, y compilación para el hosting (`npm run build:hosting`).
- Revisión de la sintaxis de PHP en CI.
- Guía de despliegue en el hosting, contrato de la API y decisión 0001 (hosting propio con PHP y MariaDB).

### Cambiado

- Las fotos se guardan en una carpeta del servidor, con la misma regla de nombres.
- Las páginas usan la API en PHP en lugar del cliente de Supabase.
- La documentación describe el sistema con la API en PHP.
- La tarjeta del detalle de la recolecta que se llamaba "Determinavit" ahora se llama "Taxonomía".

### Corregido

- Si falla la subida de una foto, se muestra el motivo que da la API, también cuando la foto pasa del límite del servidor.

### Eliminado

- Publicación automática en GitHub Pages.
- Cliente de Supabase (`@supabase/supabase-js`).

## [0.2.0] - 2026-12-09

### Agregado

- Importación única de las recolectas del Excel del equipo, con vista previa y advertencias por fila (solo para la cuenta de administración).
- Enlace "Importar" en el menú, visible solo para la cuenta de administración.
- Guía de la importación (`docs/importacion.md`).
- README, guía para contribuir, política de seguridad y este registro de cambios.
- Documentación de seguridad, respaldos y migración.

### Cambiado

- Los ejemplos de los comentarios del código ya no usan nombres del equipo ni coordenadas reales.

## [0.1.0] - 2026-12-06

Primer núcleo funcional del sistema.

### Agregado

- Inicio de sesión con roles (administración y profesor) y cambio obligatorio de la contraseña temporal.
- Formulario de recolecta: datos de la gira y del sitio, mapa con GPS, créditos de personas, registro de campo, observación en laboratorio, taxonomía, colección y estado de publicación.
- Código del espécimen asignado por la base de datos y validación del guardado en el servidor.
- Fotografías comprimidas en el navegador y nombradas por código de espécimen.
- Listado de recolectas con filtros y página de detalle.
- Ficha pública del QR, sin datos sensibles y solo para recolectas publicadas.
- QR en SVG y PNG, y etiquetas para imprimir de uno o varios especímenes.
- Revisión automática de formato, errores de código y compilación en cada pull request.
- Publicación automática en GitHub Pages y tarea diaria para que Supabase no pause la base.
- Medición de rendimiento con Lighthouse (`docs/performance.md`).

[Sin publicar]: https://github.com/paulina-rc/coleccion-micologica/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/paulina-rc/coleccion-micologica/compare/v0.3.0...v1.0.0
[0.3.0]: https://github.com/paulina-rc/coleccion-micologica/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/paulina-rc/coleccion-micologica/compare/v0.1.0...v0.2.0

[0.1.0]: https://github.com/paulina-rc/coleccion-micologica/releases/tag/v0.1.0staban en Drive (`database/seeds/import-photos.php`).

- Página 404, reglas de Apache (`.htaccess`) con HTTPS y cabeceras de seguridad, y compilación para el hosting (`npm run build:hosting`).
- Revisión de la sintaxis de PHP en CI.
- Guía de despliegue en el hosting, contrato de la API y decisión 0001 (hosting propio con PHP y MariaDB).

### Cambiado

- Las fotos se guardan en una carpeta del servidor, con la misma regla de nombres.
- Las páginas usan la API en PHP en lugar del cliente de Supabase.
- La documentación describe el sistema con la API en PHP.
- La tarjeta del detalle de la recolecta que se llamaba "Determinavit" ahora se llama "Taxonomía".

### Corregido

- Si falla la subida de una foto, se muestra el motivo que da la API, también cuando la foto pasa del límite del servidor.

### Eliminado

- Publicación automática en GitHub Pages.
- Cliente de Supabase (`@supabase/supabase-js`).

## [0.2.0] - 2026-12-09

### Agregado

- Importación única de las recolectas del Excel del equipo, con vista previa y advertencias por fila (solo para la cuenta de administración).
- Enlace "Importar" en el menú, visible solo para la cuenta de administración.
- Guía de la importación (`docs/importacion.md`).
- README, guía para contribuir, política de seguridad y este registro de cambios.
- Documentación de seguridad, respaldos y migración.

### Cambiado

- Los ejemplos de los comentarios del código ya no usan nombres del equipo ni coordenadas reales.

## [0.1.0] - 2026-12-06

Primer núcleo funcional del sistema.

### Agregado

- Inicio de sesión con roles (administración y profesor) y cambio obligatorio de la contraseña temporal.
- Formulario de recolecta: datos de la gira y del sitio, mapa con GPS, créditos de personas, registro de campo, observación en laboratorio, taxonomía, colección y estado de publicación.
- Código del espécimen asignado por la base de datos y validación del guardado en el servidor.
- Fotografías comprimidas en el navegador y nombradas por código de espécimen.
- Listado de recolectas con filtros y página de detalle.
- Ficha pública del QR, sin datos sensibles y solo para recolectas publicadas.
- QR en SVG y PNG, y etiquetas para imprimir de uno o varios especímenes.
- Revisión automática de formato, errores de código y compilación en cada pull request.
- Publicación automática en GitHub Pages y tarea diaria para que Supabase no pause la base.
- Medición de rendimiento con Lighthouse (`docs/performance.md`).

[Sin publicar]: https://github.com/paulina-rc/coleccion-micologica/compare/v0.3.0...HEAD
[0.3.0]: https://github.com/paulina-rc/coleccion-micologica/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/paulina-rc/coleccion-micologica/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/paulina-rc/coleccion-micologica/releases/tag/v0.1.0
