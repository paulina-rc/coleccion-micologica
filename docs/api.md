# API del sistema

Contrato entre el frontend (`src/api/`) y la API en PHP (`backend/`). Cada ruta se describe aquí **antes** de programarla. Decisión de arquitectura: [0001-hosting-propio-php-mariadb.md](decisiones/0001-hosting-propio-php-mariadb.md).

**Estado:** versión 1 del contrato. Las rutas de sesión están completas; las demás se detallan cuando se programa su módulo.

## Reglas generales

- **Dirección base:** `/api/v1`, en el mismo dominio que el sitio.
- **Formato:** JSON en UTF-8, en las peticiones y en las respuestas. La subida de fotos usa `multipart/form-data`.
- **Fechas:** `YYYY-MM-DD`; horas: `HH:MM`; fecha y hora: ISO 8601 en UTC (`2026-12-10T15:30:00Z`).
- **Sesión:** cookie `HttpOnly`, `Secure` y `SameSite=Lax`. El frontend no la lee ni la guarda: el navegador la envía solo.
- **CSRF:** toda petición que no sea `GET` lleva el encabezado `X-CSRF-Token` con el valor que entrega `GET /auth/me` o `POST /auth/login`.
- **Validación:** la API valida todo, aunque el frontend ya lo haya hecho.
- **Códigos de espécimen:** `CITTED-0001` a `CITTED-9999`. La clave del QR (`qr_token`) nunca sale en rutas públicas que no la hayan recibido.

### Errores

Todos los errores tienen la misma forma. `message` está en español y se puede mostrar tal cual a la persona; el detalle técnico queda solo en el registro del servidor.

```json
{
  "error": {
    "code": "VALIDATION",
    "message": "La especie necesita un género.",
    "field": "taxon.species"
  }
}
```

`field` solo aparece cuando el error es de un campo del formulario.

| HTTP | `code`            | Cuándo                                                      |
| ---- | ----------------- | ----------------------------------------------------------- |
| 400  | `BAD_REQUEST`     | JSON mal formado o falta un dato obligatorio de la petición |
| 401  | `UNAUTHENTICATED` | No hay sesión, venció o la cuenta está desactivada          |
| 403  | `FORBIDDEN`       | La sesión es válida, pero el rol no tiene permiso           |
| 403  | `CSRF`            | Falta el token CSRF o no coincide                           |
| 403  | `PASSWORD_CHANGE` | La cuenta debe cambiar la contraseña temporal primero       |
| 404  | `NOT_FOUND`       | El recurso no existe (o no se puede revelar que existe)     |
| 409  | `CONFLICT`        | El dato ya existe (correo repetido, código ya importado)    |
| 422  | `VALIDATION`      | Un dato no cumple una regla                                 |
| 429  | `RATE_LIMITED`    | Demasiados intentos de ingreso                              |
| 500  | `SERVER`          | Error inesperado                                            |

## Roles y permisos

Hay dos roles: `admin` (administración) y `professor` (profesor). "Personal" son las dos, con la cuenta activa y la contraseña ya cambiada. Esta tabla copia los permisos que tenían las políticas RLS de Supabase (`supabase/02_security.sql`), para no cambiar el alcance al migrar.

| Datos                                                 | Ver                                        | Crear y editar | Borrar                   |
| ----------------------------------------------------- | ------------------------------------------ | -------------- | ------------------------ |
| Recolectas y sus descripciones de campo y laboratorio | Personal                                   | Personal       | `admin`                  |
| Personas (créditos), taxones y giras                  | Personal                                   | Personal       | `admin`                  |
| Créditos de una recolecta y personas de una gira      | Personal                                   | Personal       | Personal                 |
| Fotos                                                 | Personal                                   | Personal       | Personal                 |
| Sitios                                                | Personal                                   | `admin`        | `admin`                  |
| Propietarios de los sitios                            | `admin`                                    | `admin`        | `admin`                  |
| Cuentas                                               | Nombres: Personal; lista completa: `admin` | `admin`        | `admin`                  |
| Importación del Excel                                 | Personal                                   | `admin`        | —                        |
| Historial de cambios                                  | Personal                                   | Solo la API    | —                        |
| Selecciones                                           | Personal                                   | Personal       | Quien la creó, o `admin` |
| Notificaciones                                        | La suya                                    | Solo la API    | —                        |
| Ficha pública y catálogo (solo recolectas publicadas) | Todos                                      | —              | —                        |

## Sesión

### `POST /auth/login`

Quién: visitante. Límite: 5 intentos fallidos por correo e IP en 15 minutos.

Petición:

```json
{ "email": "persona@ejemplo.com", "password": "********" }
```

Respuesta `200`: igual que `GET /auth/me`. La API crea una sesión nueva (`session_regenerate_id`).

Errores:

| HTTP | `code`            | `message`                                                                |
| ---- | ----------------- | ------------------------------------------------------------------------ |
| 401  | `UNAUTHENTICATED` | El correo o la contraseña no son correctos.                              |
| 401  | `UNAUTHENTICATED` | Esta cuenta no está activa. Consulte con la persona administradora.      |
| 429  | `RATE_LIMITED`    | Demasiados intentos seguidos. Espere unos minutos y vuelva a intentarlo. |

El mensaje es el mismo si el correo no existe o si la contraseña está mal, para no revelar qué correos tienen cuenta.

### `GET /auth/me`

Quién: cualquiera. No exige el cambio de contraseña (lo usa la página de cambio).

Respuesta `200` con sesión:

```json
{
  "user": { "id": 1, "email": "persona@ejemplo.com" },
  "profile": {
    "id": 1,
    "full_name": "Nombre Apellido",
    "role": "professor",
    "is_active": true,
    "must_change_password": false
  },
  "csrf_token": "…"
}
```

Sin sesión: `401 UNAUTHENTICATED`. Es la misma forma que devuelve `getCurrentAccount()` en `src/api/auth.js`, más el token CSRF.

### `POST /auth/logout`

Quién: sesión. Cierra la sesión en el servidor y borra la cookie. Respuesta `204` sin cuerpo.

### `POST /auth/password`

Quién: sesión (también con `must_change_password = true`).

Petición:

```json
{ "password": "********" }
```

Reglas: mínimo 10 caracteres, con letras y números, y distinta de la actual. Si sale bien, `must_change_password` pasa a `false` en la misma operación (antes eran dos llamadas). Respuesta `204`.

Errores `422 VALIDATION`:

- La contraseña debe tener al menos 10 caracteres.
- La contraseña debe tener letras y números.
- La contraseña nueva debe ser distinta de la anterior.

## Rutas por módulo

Se detallan en este archivo al programar cada módulo (un commit `docs:` por módulo).

| Método y ruta                                                   | Reemplaza a                            | Quién                                       |
| --------------------------------------------------------------- | -------------------------------------- | ------------------------------------------- |
| `GET /users`, `POST /users`                                     | (nuevo) gestión de cuentas             | `admin`                                     |
| `PATCH /users/{id}`, `POST /users/{id}/reset-password`          | (nuevo)                                | `admin`                                     |
| `GET /trips`, `GET /sites`, `GET /people`                       | `catalogs.js`, `people.js`             | Personal                                    |
| `GET /specimens`                                                | `listSpecimens`                        | Personal                                    |
| `GET /specimens?taxon={id}&except={code}`                       | `listSpecimensByTaxon`                 | Personal                                    |
| `GET /specimens/{code}`                                         | `getSpecimen`, `getSpecimenDetail`     | Personal; propietarios solo `admin`         |
| `GET /specimens/labels?c={code},{code}`                         | `getSpecimensForLabels`                | Personal                                    |
| `POST /specimens`, `PUT /specimens/{code}`                      | `save_specimen`                        | Personal                                    |
| `GET /specimens/{code}/photos`, `POST /specimens/{code}/photos` | `listPhotos`, `uploadPhoto`            | Personal                                    |
| `DELETE /photos/{id}`                                           | `deletePhoto`                          | Personal                                    |
| `POST /imports/check-codes`, `POST /imports`                    | `getExistingCodes`, `import_specimens` | `admin`                                     |
| `GET /public/specimens/{code}-{key}`                            | `public_specimen`                      | Todos; solo publicadas y campos permitidos  |
| `GET /public/catalog`                                           | (nuevo)                                | Todos; solo publicadas, sin datos sensibles |

Las rutas públicas nunca devuelven propietarios, datos de contacto, coordenadas ni la localidad exacta. Si la recolecta no está publicada, la clave no coincide o el código no existe, la respuesta es la misma: `404 NOT_FOUND`.
