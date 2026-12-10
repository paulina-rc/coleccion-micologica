# Registro de cambios

Todos los cambios importantes de este proyecto se anotan aquí.
Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/); versiones con [SemVer](https://semver.org/lang/es/).

## [Sin publicar]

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

[Sin publicar]: https://github.com/paulina-rc/coleccion-micologica/compare/v0.2.0...HEAD
[0.2.0]: https://github.com/paulina-rc/coleccion-micologica/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/paulina-rc/coleccion-micologica/releases/tag/v0.1.0
