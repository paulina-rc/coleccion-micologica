# Cómo contribuir

Guía para quien mantenga el sistema de la Colección Micológica.

## Preparar el entorno

1. Instalar Node.js 22 (la versión de `.nvmrc`), Git y XAMPP (PHP 8.2 o superior y MariaDB).
2. Clonar con SSH y correr `npm ci`.
3. Preparar la base, `backend/config.php` y la primera cuenta como dice [backend/README.md](backend/README.md).
4. Abrir la carpeta en VS Code e instalar las extensiones recomendadas (Prettier, ESLint, EditorConfig). El proyecto ya trae la configuración en `.vscode/`.
5. En una terminal `npm run api` y en otra `npm run dev`. Abrir `http://localhost:5173/coleccion-micologica/`.

El proyecto no usa `.env`. La configuración de la API está en `backend/config.php`, que nunca va al repositorio; la plantilla es `backend/config.example.php`. Ningún secreto va en el código.

## Ramas

`main` es lo que se publica en el hosting. Está protegida: todo cambio entra por una rama y un pull request.

```bash
git switch main
git pull
git switch -c feat/nombre-corto
# ... commits ...
git push -u origin feat/nombre-corto
```

Prefijos de rama: `feat/`, `fix/`, `docs/`, `refactor/`, `style/`, `test/`, `chore/`, `ci/`. En inglés, en minúscula y con guiones.

## Commits

- Formato Conventional Commits, en inglés: `feat: add password visibility toggle`.
- Un commit = un cambio con sentido propio. Cada corrección va en su propio `fix:`.
- `git add` con los archivos nombrados; nunca `git add .`.
- Commits firmados y a nombre de quien los hace.
- Antes de cada push: `npm run format:check`, `npm run lint` y `npm run build`. Si se tocó PHP, también `php -l` de cada archivo cambiado.
- No correr `npm run format` sobre todo el proyecto: formatear solo los archivos tocados con `npx prettier --write <ruta>`.
- Mover archivos con `git mv`, para que Git conserve el historial.

| Prefijo    | Cuándo                                     |
| ---------- | ------------------------------------------ |
| `feat`     | Función nueva                              |
| `fix`      | Corrección                                 |
| `docs`     | Solo documentación                         |
| `style`    | Formato, sin cambio de lógica              |
| `refactor` | Reorganizar código sin cambiar lo que hace |
| `test`     | Pruebas                                    |
| `chore`    | Configuración y dependencias               |
| `ci`       | Workflows de GitHub Actions                |

## Pull requests

- Título con el mismo formato de los commits.
- CI revisa formato, errores de código, compilación y sintaxis de PHP. Se une con **Create a merge commit** cuando está en verde.
- La rama se borra después de unirla.

## Dónde va cada cosa

### Frontend

- Toda llamada a la API va en `src/api/` y pasa por `apiFetch()` de `src/api/http.js`. Las páginas no usan `fetch()` directamente.
- Cada archivo nuevo va en la carpeta de su tema (`core/`, `forms/`, `photos/`, `specimens/`…). Un tema nuevo recibe su propia carpeta.
- Las rutas internas se arman con `url()` y `PAGES` de `src/core/paths.js`; nunca se escriben a mano.
- El QR siempre apunta a la ficha pública con el código del espécimen y su clave, nunca a un id interno.
- Todo dato que viene de la base o de un archivo entra a la página con `textContent`, nunca como HTML.

### API

- Una ruta nueva se describe primero en [docs/api.md](docs/api.md), con quién la puede usar y sus errores.
- Va en el archivo de su módulo en `backend/src/Routes/`. Empieza con `Guard::requireUser()` o `Guard::requireRole('admin')`, salvo las rutas `/public/…`.
- Las reglas van en `backend/src/Services/`, y lo que guarda varias tablas va dentro de `Database::transaction()`.
- Las consultas siempre con `Database::run($sql, $params)` y `?` en el SQL: nunca se pega texto de la persona en la consulta.
- Las rutas públicas son listas blancas: nunca devuelven propietarios, datos de contacto, coordenadas ni la localidad exacta.

### En todo el proyecto

- No se inventan datos científicos (taxonomía, descripciones) ni nombres de personas, tampoco en los ejemplos.
- Los comentarios explican el porqué de las decisiones, no lo obvio.

## Cambios en la base de datos

- Un cambio es un archivo nuevo en `database/migrations/`, con el número siguiente (`002_….sql`), en su propio commit. Una migración que ya se corrió no se edita.
- Se escribe para MariaDB 10.3, la versión del hosting.
- Se corre primero en el phpMyAdmin local. En el hosting se corre **antes** de subir el código que la usa ([despliegue.md](docs/despliegue.md), paso 8).
- Cada tabla nueva lleva sus permisos en la tabla de roles de [docs/api.md](docs/api.md).

## Dependencias

Antes de agregar una, revisar que sea necesaria, liviana, con licencia libre y mantenida. Se instala con versión exacta (`npm install --save-exact <paquete>`) en su propio commit `chore:`.

La API no usa Composer. Agregar una librería de PHP es una decisión aparte, que se anota en `docs/decisiones/`.

## Reportar fallas de seguridad

Ver [SECURITY.md](SECURITY.md). No se abren issues públicos para eso.
