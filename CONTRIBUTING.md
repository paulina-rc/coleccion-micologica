# Cómo contribuir

Guía para quien mantenga el sistema de la Colección Micológica.

## Preparar el entorno

1. Instalar Node.js 22 (la versión de `.nvmrc`) y Git.
2. Clonar con SSH y correr `npm ci`.
3. Abrir la carpeta en VS Code e instalar las extensiones recomendadas (Prettier, ESLint, EditorConfig). El proyecto ya trae la configuración en `.vscode/`.
4. `npm run dev` y abrir `http://localhost:5173/coleccion-micologica/`.

El proyecto no usa `.env`: la URL y la clave pública de Supabase están en `src/config.js`. Ningún otro secreto va en el código.

## Ramas

`main` es lo publicado en GitHub Pages. Está protegida: todo cambio entra por una rama y un pull request.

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
- Antes de cada push: `npm run format:check`, `npm run lint` y `npm run build`.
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
- CI revisa formato, errores de código y compilación. Se une con **Create a merge commit** cuando está en verde.
- La rama se borra después de unirla.

## Dónde va cada cosa

- Toda consulta a Supabase va en `src/api/`.
- Cada archivo nuevo va en la carpeta de su tema (`core/`, `forms/`, `photos/`, `specimens/`…). Un tema nuevo recibe su propia carpeta.
- Las rutas internas se arman con `url()` y `PAGES` de `src/core/paths.js`; nunca se escriben a mano.
- El QR siempre apunta a la ficha pública con el código del espécimen y su clave, nunca a un id interno.
- La ficha pública no muestra propietarios, datos de contacto ni coordenadas exactas.
- Los comentarios explican el porqué de las decisiones, no lo obvio.

## Cambios en la base de datos

Los scripts de `supabase/` son la versión oficial de la base. Un cambio se hace primero en el archivo, en su propio commit, y después se corre en el SQL Editor de Supabase.

- Para cambiar una sola función, se corre solo su bloque `create or replace function`: conserva sus permisos.
- Si se corre `03_public_functions.sql` completo, después hay que correr otra vez `05_save_specimen.sql`.
- Toda función nueva se cierra a `anon` de forma explícita, porque PostgreSQL la abre a todos por defecto.

## Dependencias

Antes de agregar una, revisar que sea necesaria, liviana, con licencia libre y mantenida. Se instala con versión exacta (`npm install --save-exact <paquete>`) en su propio commit `chore:`.

## Reportar fallas de seguridad

Ver [SECURITY.md](SECURITY.md). No se abren issues públicos para eso.
