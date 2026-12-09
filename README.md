# Colección Micológica · CITTED, UNED

Sistema web para registrar, consultar y publicar los macrohongos recolectados en las giras del proyecto de investigación "Diversidad de Macrohongos de la Región Huetar Norte" (UNED). Cada espécimen tiene un código QR que abre su ficha pública.

[![CI](https://github.com/paulina-rc/coleccion-micologica/actions/workflows/ci.yml/badge.svg)](https://github.com/paulina-rc/coleccion-micologica/actions/workflows/ci.yml)
[![Publicación](https://github.com/paulina-rc/coleccion-micologica/actions/workflows/deploy.yml/badge.svg)](https://github.com/paulina-rc/coleccion-micologica/actions/workflows/deploy.yml)

**Sitio publicado:** <https://paulina-rc.github.io/coleccion-micologica/>

## Qué resuelve

El equipo del CITTED y de la Cátedra de Ciencias Biológicas llevaba el registro de las recolectas en un Excel. El sistema reúne en un solo lugar los datos de campo, la observación en laboratorio, la identificación taxonómica, las fotografías y los créditos de cada espécimen. Sirve a dos objetivos del proyecto de investigación: formar la colección micológica de referencia y usar las fichas como material didáctico.

## Qué hace

| Módulo               | Quién lo usa      | Qué hace                                                                                         |
| -------------------- | ----------------- | ------------------------------------------------------------------------------------------------ |
| Ingreso              | Equipo            | Inicio de sesión con roles; cambio obligatorio de contraseña en el primer ingreso                |
| Recolectas           | Equipo            | Listado con filtros, detalle y formulario de registro y edición (mapa, GPS, créditos, taxonomía) |
| Fotografías          | Equipo            | Fotos comprimidas en el navegador y nombradas por código de espécimen                            |
| Ficha pública del QR | Cualquier persona | Ficha de estudio del espécimen publicado, sin datos sensibles                                    |
| QR y etiquetas       | Equipo            | QR en SVG o PNG y etiquetas para imprimir de uno o varios especímenes                            |
| Importación          | Administración    | Carga única de las recolectas del Excel del equipo, con vista previa                             |

La ficha pública no muestra propietarios de fincas, datos de contacto ni coordenadas exactas. Una recolecta solo aparece en ella cuando el equipo la marca como publicada.

## Tecnologías

| Parte                   | Tecnología                                                               |
| ----------------------- | ------------------------------------------------------------------------ |
| Frontend                | HTML, CSS y JavaScript con Vite (sitio de varias páginas, sin framework) |
| Base de datos y cuentas | Supabase: PostgreSQL con RLS, Auth y Storage                             |
| Mapa                    | Leaflet con teselas de OpenStreetMap                                     |
| QR                      | `qrcode`                                                                 |
| Excel                   | SheetJS                                                                  |
| Publicación             | GitHub Pages con GitHub Actions                                          |

Se eligió un sitio estático con Supabase porque se publica sin costo durante la pasantía y se puede migrar al hosting de la UNED sin reescribir el código.

## Inicio rápido

```bash
git clone git@github.com:paulina-rc/coleccion-micologica.git
cd coleccion-micologica
npm ci
npm run dev
```

El sitio local queda en `http://localhost:5173/coleccion-micologica/`. Usa la base de Supabase configurada en `src/config.js`.

Para probar el GPS en un celular de la misma red Wi-Fi: `npm run dev:phone` y abrir la dirección "Network" (el certificado es de prueba, así que el celular muestra una advertencia).

## Entorno

| Herramienta | Versión              | Para qué                      | Cómo verificar  |
| ----------- | -------------------- | ----------------------------- | --------------- |
| Node.js     | 22 (la de `.nvmrc`)  | Ejecutar Vite y los scripts   | `node -v`       |
| npm         | La que trae Node     | Instalar dependencias         | `npm -v`        |
| Git         | 2.40 o superior      | Control de versiones          | `git --version` |
| Navegador   | Chrome o Edge actual | Probar y medir con Lighthouse | —               |

| Comando                | Qué hace                                                 |
| ---------------------- | -------------------------------------------------------- |
| `npm ci`               | Instala exactamente las versiones de `package-lock.json` |
| `npm run dev`          | Servidor local con recarga automática                    |
| `npm run dev:phone`    | Servidor local con HTTPS para probar en el celular       |
| `npm run build`        | Compila el sitio en `dist/`                              |
| `npm run preview`      | Sirve `dist/` para revisarlo antes de publicar           |
| `npm run format:check` | Revisa el formato (lo mismo que CI)                      |
| `npm run lint`         | Revisa errores de código (lo mismo que CI)               |

## Estructura

```
├── app/            Páginas internas (requieren sesión)
├── h/              Ficha pública del QR: h/?c=CITTED-0001-clave
├── src/
│   ├── config.js   URL y clave pública de Supabase
│   ├── api/        Todas las consultas a Supabase
│   ├── core/       Sesión, rutas, encabezado y mensajes
│   ├── pages/      Un archivo por página
│   └── …           Una carpeta por tema (photos, qr, labels, import…)
├── supabase/       Scripts SQL de la base, en orden
├── docs/           Documentación técnica
└── .github/        CI, publicación y mantenimiento de la base
```

## Base de datos

Los scripts de `supabase/` se corren en el SQL Editor de Supabase en orden:

| Archivo                   | Qué hace                                                     |
| ------------------------- | ------------------------------------------------------------ |
| `01_schema.sql`           | Tablas, tipos, índices y RLS activado. Se corre una sola vez |
| `02_security.sql`         | Roles, políticas RLS, triggers, historial y bucket de fotos  |
| `03_public_functions.sql` | Funciones abiertas a visitantes (ficha del QR)               |
| `04_specimen_code.sql`    | Secuencia del código `CITTED-0000`                           |
| `05_save_specimen.sql`    | Guardado del formulario con validación en el servidor        |
| `06_import_specimens.sql` | Importación del Excel                                        |

Si se vuelve a correr `03_public_functions.sql` completo, después hay que correr otra vez `05_save_specimen.sql`, porque el 03 retira los permisos de las funciones del 05.

La clave de `src/config.js` es la clave pública de Supabase: está hecha para ir en el navegador. La protección de los datos está en las políticas RLS. La `service_role` key y la contraseña de la base nunca entran al repositorio.

## Publicación

- Cada cambio entra por una rama y un pull request. `main` está protegida y no acepta pushes directos.
- En cada pull request, CI revisa formato, errores de código y compilación.
- Al unir a `main`, GitHub Actions compila y publica el sitio en GitHub Pages.
- Un workflow diario llama a la base para que el plan gratuito de Supabase no la pause por inactividad. Usa los secretos `SUPABASE_URL` y `SUPABASE_ANON_KEY` del repositorio.
- Para publicar en otra ruta (por ejemplo, el hosting de la UNED) se compila con `BASE_PATH=/`. Las rutas internas salen de `import.meta.env.BASE_URL`, así que no hay direcciones escritas a mano.

## Documentación

| Tema                     | Archivo                                      |
| ------------------------ | -------------------------------------------- |
| Páginas y rutas          | [docs/pages-routes.md](docs/pages-routes.md) |
| Fotografías              | [docs/photos.md](docs/photos.md)             |
| Importación del Excel    | [docs/importacion.md](docs/importacion.md)   |
| Rendimiento (Lighthouse) | [docs/performance.md](docs/performance.md)   |

## Autoría

Desarrollado por Paulina Rojas Carrillo ([PR.DEV](https://github.com/paulina-rc)) como proyecto de pasantía del Benemérito Colegio Agropecuario de San Carlos (especialidad Informática en Desarrollo Web), para el CITTED y la Cátedra de Ciencias Biológicas de la UNED, en el marco del proyecto "Diversidad de Macrohongos de la Región Huetar Norte".

[POR DECIDIR: licencia. Sin archivo LICENSE, el código queda con todos los derechos reservados.]
