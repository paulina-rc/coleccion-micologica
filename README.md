# Colección Micológica · CITTED, UNED

Sistema web para registrar, consultar y publicar los macrohongos recolectados en las giras del proyecto de investigación "Diversidad de Macrohongos de la Región Huetar Norte" (UNED). Cada espécimen tiene un código QR que abre su ficha pública.

[![CI](https://github.com/paulina-rc/coleccion-micologica/actions/workflows/ci.yml/badge.svg)](https://github.com/paulina-rc/coleccion-micologica/actions/workflows/ci.yml)

**Sitio publicado:** [POR CONFIRMAR: dirección definitiva en el hosting]

## Qué resuelve

El equipo del CITTED y de la Cátedra de Ciencias Biológicas llevaba el registro de las recolectas en un Excel. El sistema reúne en un solo lugar los datos de campo, la observación en laboratorio, la identificación taxonómica, las fotografías y los créditos de cada espécimen. Sirve a dos objetivos del proyecto de investigación: formar la colección micológica de referencia y usar las fichas como material didáctico.

## Qué hace

| Módulo               | Quién lo usa      | Qué hace                                                                                         |
| -------------------- | ----------------- | ------------------------------------------------------------------------------------------------ |
| Portada y catálogo   | Cualquier persona | Portada con cifras de la colección y catálogo de las recolectas publicadas, con buscador         |
| Ficha pública del QR | Cualquier persona | Ficha de estudio del espécimen publicado, sin datos sensibles. Se puede guardar en PDF           |
| Ingreso              | Equipo            | Inicio de sesión con roles; cambio obligatorio de la contraseña temporal                         |
| Recolectas           | Equipo            | Listado con filtros, detalle y formulario de registro y edición (mapa, GPS, créditos, taxonomía) |
| Giras y sitios       | Equipo            | Registrar giras; la administración crea y completa los sitios                                    |
| Fotografías          | Equipo            | Fotos comprimidas en el navegador, guardadas en el servidor y nombradas por código de espécimen  |
| QR y etiquetas       | Equipo            | QR en SVG o PNG y etiquetas para imprimir de uno o varios especímenes                            |
| Reportes             | Equipo            | Listado filtrado de recolectas, listo para guardar en PDF                                        |
| Importación          | Administración    | Carga de las recolectas del Excel del equipo, con vista previa                                   |
| Cuentas              | Administración    | Crear cuentas, cambiar el rol, desactivarlas y reiniciar contraseñas                             |

Ni la ficha pública ni el catálogo muestran propietarios de fincas, datos de contacto ni coordenadas exactas. Una recolecta solo aparece ahí cuando el equipo la marca como publicada.

## Tecnologías

| Parte         | Tecnología                                                                    |
| ------------- | ----------------------------------------------------------------------------- |
| Frontend      | HTML, CSS y JavaScript con Vite (sitio de varias páginas, sin framework)      |
| API           | PHP 8.2 o superior, sin framework ni Composer, con PDO y consultas preparadas |
| Base de datos | MariaDB (el SQL es compatible con la versión 10.3)                            |
| Fotos         | Carpeta del servidor, con la misma regla de nombres que la base               |
| Mapa          | Leaflet con teselas de OpenStreetMap                                          |
| QR            | `qrcode`                                                                      |
| Excel         | SheetJS                                                                       |
| Publicación   | Hosting con cPanel y HTTPS                                                    |

La API es PHP sin framework porque corre en cualquier cPanel y no suma dependencias que haya que actualizar durante años. Las razones completas están en la [decisión 0001](docs/decisiones/0001-hosting-propio-php-mariadb.md).

## Inicio rápido

Se necesita Node.js 22 y XAMPP (PHP 8.2 o superior y MariaDB).

1. Clonar e instalar:

   ```bash
   git clone git@github.com:paulina-rc/coleccion-micologica.git
   cd coleccion-micologica
   npm ci
   ```

2. En phpMyAdmin, crear la base `coleccion_micologica` con cotejamiento `utf8mb4_unicode_ci` y correr `database/migrations/001_schema.sql` en la pestaña SQL.
3. Copiar `backend/config.example.php` como `backend/config.php`. Los valores ya son los de XAMPP.
4. Crear la primera cuenta. La contraseña temporal se muestra una sola vez:

   ```bash
   php database/seeds/create-admin.php correo@ejemplo.com "Nombre Completo" admin
   ```

5. En una terminal `npm run api` y en otra `npm run dev`.

El sitio local queda en `http://localhost:5173/coleccion-micologica/`. Vite envía `/api` y `/fotos` a la API, que corre en el puerto 8000. Detalles y cómo cargar las fotos de Drive: [backend/README.md](backend/README.md).

Si la terminal no encuentra `php`, en PowerShell: `$env:Path += ";C:\xampp\php"`.

Para probar el GPS o escanear un QR con el celular en la misma red Wi-Fi: `npm run dev:phone` y abrir la dirección "Network". El certificado es de prueba, así que el celular muestra una advertencia.

## Entorno

| Herramienta | Versión                    | Para qué                      | Cómo verificar  |
| ----------- | -------------------------- | ----------------------------- | --------------- |
| Node.js     | 22 (la de `.nvmrc`)        | Ejecutar Vite y los scripts   | `node -v`       |
| npm         | La que trae Node           | Instalar dependencias         | `npm -v`        |
| PHP         | 8.2 o superior             | Correr la API                 | `php -v`        |
| MariaDB     | La de XAMPP (10.3 o mayor) | Base de datos local           | phpMyAdmin      |
| Git         | 2.40 o superior            | Control de versiones          | `git --version` |
| Navegador   | Chrome o Edge actual       | Probar y medir con Lighthouse | —               |

| Comando                 | Qué hace                                                                  |
| ----------------------- | ------------------------------------------------------------------------- |
| `npm ci`                | Instala exactamente las versiones de `package-lock.json`                  |
| `npm run api`           | Levanta la API en PHP en `http://localhost:8000`                          |
| `npm run dev`           | Servidor local del sitio con recarga automática                           |
| `npm run dev:phone`     | Servidor local con HTTPS para probar en el celular                        |
| `npm run build`         | Compila en `dist/` para la carpeta `/coleccion-micologica/` (lo usa CI)   |
| `npm run build:hosting` | Compila en `dist/` para la raíz del dominio: es la que se sube al hosting |
| `npm run preview`       | Sirve `dist/` para revisarlo antes de publicar                            |
| `npm run format:check`  | Revisa el formato (lo mismo que CI)                                       |
| `npm run lint`          | Revisa errores de código (lo mismo que CI)                                |

## Estructura

```
├── index.html      Portada pública
├── catalogo/       Catálogo público
├── h/              Ficha pública del QR: h/?c=CITTED-0001-clave
├── app/            Páginas internas (requieren sesión)
├── 404.html        Página "No encontramos esta página"
├── src/
│   ├── api/        Todas las llamadas a la API
│   ├── core/       Sesión, rutas, encabezado y mensajes
│   ├── pages/      Un archivo por página
│   └── …           Una carpeta por tema (photos, qr, labels, import…)
├── public/         Se copia tal cual al sitio: .htaccess y robots.txt
├── backend/        API en PHP
├── database/       Esquema de la base (migrations/) y scripts de consola (seeds/)
├── supabase/       SQL de la versión anterior; se borra al apagar Supabase
├── docs/           Documentación técnica
└── .github/        CI y la tarea que mantiene activa la versión anterior
```

## Base de datos

`database/migrations/001_schema.sql` crea todas las tablas en una base vacía y se corre una sola vez. Un cambio en la base es un archivo nuevo (`002_….sql`): una migración que ya se corrió no se edita.

Las reglas no están en la base sino en la API: permisos por rol, validación del guardado, código del espécimen e historial de cambios. La base guarda los datos con sus restricciones (`not null`, `unique`, llaves foráneas).

`backend/config.php` lleva el usuario y la contraseña de la base, y nunca entra al repositorio. En el hosting, ese usuario solo tiene permisos para leer y escribir datos.

## Publicación

- Cada cambio entra por una rama y un pull request. `main` está protegida y no acepta pushes directos.
- En cada pull request, CI revisa formato, errores de código, compilación y sintaxis de PHP.
- La publicación en el hosting se hace a mano, con `npm run build:hosting`. Los pasos están en [docs/despliegue.md](docs/despliegue.md).
- Mientras siga activa la versión anterior (GitHub Pages + Supabase), `keep-alive.yml` evita que Supabase pause su base. Se borra al apagarla ([despliegue.md](docs/despliegue.md), paso 9).

## Documentación

| Tema                     | Archivo                                                                |
| ------------------------ | ---------------------------------------------------------------------- |
| Páginas y rutas          | [docs/pages-routes.md](docs/pages-routes.md)                           |
| Rutas de la API          | [docs/api.md](docs/api.md)                                             |
| API en local             | [backend/README.md](backend/README.md)                                 |
| Publicar en el hosting   | [docs/despliegue.md](docs/despliegue.md)                               |
| Seguridad                | [docs/seguridad.md](docs/seguridad.md)                                 |
| Respaldos                | [docs/respaldos.md](docs/respaldos.md)                                 |
| Cambio de hosting        | [docs/migracion.md](docs/migracion.md)                                 |
| Fotografías              | [docs/photos.md](docs/photos.md)                                       |
| Importación del Excel    | [docs/importacion.md](docs/importacion.md)                             |
| Rendimiento (Lighthouse) | [docs/performance.md](docs/performance.md)                             |
| Decisiones               | [docs/decisiones/](docs/decisiones/0001-hosting-propio-php-mariadb.md) |

## Autoría

Desarrollado por Paulina Rojas Carrillo ([PR.DEV](https://github.com/paulina-rc)) como proyecto de pasantía del Benemérito Colegio Agropecuario de San Carlos (especialidad Informática en Desarrollo Web), para el CITTED y la Cátedra de Ciencias Biológicas de la UNED, en el marco del proyecto "Diversidad de Macrohongos de la Región Huetar Norte".

Todos los derechos reservados.
