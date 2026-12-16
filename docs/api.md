# API del sistema

Contrato entre el frontend (`src/api/`) y la API en PHP (`backend/`). Cada ruta se describe aquí **antes** de programarla. Decisión de arquitectura: [0001-hosting-propio-php-mariadb.md](decisiones/0001-hosting-propio-php-mariadb.md).

**Estado:** versión 1 del contrato, toda programada. Las rutas de sesión y de cuentas están descritas completas; las demás están en la tabla "Rutas por módulo", y su código en `backend/src/Routes/`.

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

| HTTP | `code`            | Cuándo                                                                   |
| ---- | ----------------- | ------------------------------------------------------------------------ |
| 400  | `BAD_REQUEST`     | JSON mal formado o falta un dato obligatorio de la petición              |
| 401  | `UNAUTHENTICATED` | No hay sesión, venció, la cuenta está desactivada o su contraseña cambió |
| 403  | `FORBIDDEN`       | La sesión es válida, pero el rol no tiene permiso                        |
| 403  | `CSRF`            | Falta el token CSRF o no coincide                                        |
| 403  | `PASSWORD_CHANGE` | La cuenta debe cambiar la contraseña temporal primero                    |
| 404  | `NOT_FOUND`       | El recurso no existe (o no se puede revelar que existe)                  |
| 409  | `CONFLICT`        | El dato ya existe (correo de una cuenta, código ya importado)            |
| 413  | `TOO_LARGE`       | La petición pasa del límite del servidor (`post_max_size`)               |
| 422  | `VALIDATION`      | Un dato no cumple una regla                                              |
| 429  | `RATE_LIMITED`    | Demasiados intentos de ingreso                                           |
| 500  | `SERVER`          | Error inesperado                                                         |

## Roles y permisos

Hay dos roles: `admin` (administración) y `professor` (profesor). "Personal" son las dos, con la cuenta activa y la contraseña ya cambiada. Esta tabla copia los permisos que tenían las políticas RLS de la versión con Supabase, para no cambiar el alcance al migrar. Los aplica `Guard` en cada ruta.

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

### Sesiones después de un cambio de contraseña

Si la contraseña de una cuenta cambia, porque la persona la cambió o porque la administración la reinició, las demás sesiones abiertas de esa cuenta se cierran. En su siguiente petición, cualquier ruta con sesión responde:

| HTTP | `code`            | `message`                                     |
| ---- | ----------------- | --------------------------------------------- |
| 401  | `UNAUTHENTICATED` | Su contraseña cambió. Inicie sesión de nuevo. |

La sesión desde la que se usó `POST /auth/password` sigue abierta, con un identificador nuevo. Un reinicio desde Cuentas cierra todas las sesiones de esa cuenta.

## Cuentas

Quién: solo `admin`, en las cuatro rutas; otra cuenta recibe `403 FORBIDDEN`. No hay ruta para borrar una cuenta ni para cambiar su correo: si se escribió mal, se desactiva y se crea otra.

Forma de una cuenta en las respuestas (nunca incluye la contraseña ni su hash):

```json
{
  "id": 2,
  "email": "persona@ejemplo.com",
  "full_name": "Nombre Apellido",
  "role": "professor",
  "is_active": true,
  "must_change_password": true,
  "last_login_at": null,
  "created_at": "2026-12-10T15:30:00Z"
}
```

`last_login_at` es `null` si la persona nunca ha entrado.

### `GET /users`

Respuesta `200`: `{ "users": [ … ] }`. Primero las activas, luego por nombre.

### `POST /users`

Petición:

```json
{ "email": "persona@ejemplo.com", "full_name": "Nombre Apellido", "role": "professor" }
```

Reglas: el correo se guarda en minúsculas (máximo 254 caracteres), el nombre tiene de 1 a 150 caracteres y el rol es `admin` o `professor`. La cuenta queda activa y con `must_change_password = true`.

Respuesta `201`: `{ "user": { … }, "temporary_password": "…" }`. La contraseña temporal solo viaja en esta respuesta: no se guarda en texto ni se puede volver a consultar.

Errores:

| HTTP | `code`       | `field`     | `message`                                       |
| ---- | ------------ | ----------- | ----------------------------------------------- |
| 409  | `CONFLICT`   | `email`     | Ya existe una cuenta con ese correo.            |
| 422  | `VALIDATION` | `email`     | Escriba el correo.                              |
| 422  | `VALIDATION` | `email`     | El correo no es válido.                         |
| 422  | `VALIDATION` | `full_name` | Escriba el nombre completo.                     |
| 422  | `VALIDATION` | `full_name` | El nombre no puede tener más de 150 caracteres. |
| 422  | `VALIDATION` | `role`      | El rol debe ser Profesor o Administración.      |

### `PATCH /users/{id}`

Petición: uno o varios de `full_name`, `role` e `is_active`. Los demás campos se ignoran.

```json
{ "role": "admin", "is_active": true }
```

Respuesta `200`: `{ "user": { … } }`, con la cuenta ya cambiada. Tiene efecto desde la siguiente petición de esa persona: una cuenta desactivada queda fuera sin tener que cerrar su sesión.

Errores, además de los `422` de `full_name` y `role` de arriba:

| HTTP | `code`        | `field`     | `message`                                                           |
| ---- | ------------- | ----------- | ------------------------------------------------------------------- |
| 400  | `BAD_REQUEST` | —           | No hay ningún cambio que guardar.                                   |
| 404  | `NOT_FOUND`   | —           | No se encontró la cuenta.                                           |
| 422  | `VALIDATION`  | `is_active` | Indique si la cuenta está activa o desactivada.                     |
| 422  | `VALIDATION`  | —           | No puede quitarse la administración ni desactivar su propia cuenta. |
| 422  | `VALIDATION`  | —           | Debe quedar al menos una cuenta de administración activa.           |

### `POST /users/{id}/reset-password`

Sin cuerpo. Pone una contraseña temporal nueva, con `must_change_password = true`, y borra los intentos fallidos de ese correo para que la persona pueda entrar de inmediato.

Respuesta `200`: `{ "temporary_password": "…" }`. Tampoco se vuelve a mostrar.

Errores:

| HTTP | `code`       | `message`                                         |
| ---- | ------------ | ------------------------------------------------- |
| 404  | `NOT_FOUND`  | No se encontró la cuenta.                         |
| 422  | `VALIDATION` | Para su propia contraseña use Cambiar contraseña. |

## Giras y sitios

Quién: Personal, en las rutas de giras y en `GET /sites`; solo `admin` en `POST /sites` y `PUT /sites/{id}` (otra cuenta recibe `403 FORBIDDEN`). No hay `DELETE`: una gira o un sitio mal escrito se corrige.

`PUT` reemplaza todos los campos: lo que no se envía queda vacío. Los textos se guardan sin espacios a los lados y, si quedan vacíos, como `null`.

Forma de una gira en las respuestas:

```json
{
  "id": 4,
  "name": "Gira 28/04/2026",
  "started_on": "2026-04-28",
  "ended_on": null,
  "sinac_permit": null,
  "notes": null,
  "specimen_count": 12
}
```

Forma de un sitio. Nunca incluye a los propietarios, tampoco para `admin`:

```json
{
  "id": 7,
  "name": "Sitio de ejemplo",
  "province": null,
  "canton": null,
  "district": null,
  "latitude": 10.4512,
  "longitude": -84.4321,
  "allows_public_credit": false,
  "notes": null,
  "specimen_count": 5
}
```

`specimen_count` es la cantidad de recolectas de esa gira o de ese sitio. Lo calcula la API: si viene en una petición, se ignora.

### `GET /trips`

Respuesta `200`: `[ … ]`, la lista de giras directamente (sin una clave `trips`), de la más reciente a la más antigua.

### `POST /trips` y `PUT /trips/{id}`

Petición:

```json
{
  "name": "Gira de ejemplo",
  "started_on": "2026-04-28",
  "ended_on": "2026-04-30",
  "sinac_permit": null,
  "notes": null
}
```

Reglas:

- `started_on` es obligatoria. `ended_on` es opcional y no puede ser anterior a `started_on`.
- `name`: máximo 200 caracteres. Si viene vacío, la API pone "Gira DD/MM/AAAA" con `started_on`, igual que la importación.
- `sinac_permit`: opcional, máximo 100 caracteres.
- `notes`: opcional, máximo 16000 caracteres.

Respuesta: `{ "trip": { … } }`, con `201` al crear y `200` al editar.

Errores:

| HTTP | `code`       | `field`        | `message`                                                   |
| ---- | ------------ | -------------- | ----------------------------------------------------------- |
| 404  | `NOT_FOUND`  | —              | No se encontró la gira.                                     |
| 422  | `VALIDATION` | `name`         | El nombre no puede tener más de 200 caracteres.             |
| 422  | `VALIDATION` | `started_on`   | Escriba la fecha de inicio.                                 |
| 422  | `VALIDATION` | `started_on`   | La fecha no es válida.                                      |
| 422  | `VALIDATION` | `ended_on`     | La fecha no es válida.                                      |
| 422  | `VALIDATION` | `ended_on`     | La fecha de fin no puede ser anterior a la fecha de inicio. |
| 422  | `VALIDATION` | `sinac_permit` | El permiso del SINAC no puede tener más de 100 caracteres.  |
| 422  | `VALIDATION` | `notes`        | Las notas no pueden tener más de 16000 caracteres.          |

El `404` solo aplica a `PUT`.

### `GET /sites`

Respuesta `200`: `[ … ]`, la lista de sitios directamente (sin una clave `sites`), en orden alfabético.

### `POST /sites` y `PUT /sites/{id}`

Petición:

```json
{
  "name": "Sitio de ejemplo",
  "province": null,
  "canton": null,
  "district": null,
  "latitude": 10.4512,
  "longitude": -84.4321,
  "allows_public_credit": false,
  "notes": null
}
```

Reglas:

- `name`: obligatorio, máximo 200 caracteres y único.
- `province`, `canton` y `district`: opcionales, máximo 100 caracteres cada uno.
- `latitude` y `longitude`: las dos o ninguna, en grados decimales; de -90 a 90 y de -180 a 180.
- `allows_public_credit`: `true` si la finca acepta aparecer en la ficha pública. Tiene que venir siempre, como `true` o `false`: es un permiso de la finca y no se supone.
- `notes`: opcional, máximo 16000 caracteres.

Respuesta: `{ "site": { … } }`, con `201` al crear y `200` al editar.

Errores:

| HTTP | `code`       | `field`                  | `message`                                                                             |
| ---- | ------------ | ------------------------ | ------------------------------------------------------------------------------------- |
| 404  | `NOT_FOUND`  | —                        | No se encontró el sitio.                                                              |
| 409  | `CONFLICT`   | `name`                   | Ya existe un sitio con ese nombre.                                                    |
| 422  | `VALIDATION` | `name`                   | Escriba el nombre del sitio.                                                          |
| 422  | `VALIDATION` | `name`                   | El nombre no puede tener más de 200 caracteres.                                       |
| 422  | `VALIDATION` | `province`               | La provincia no puede tener más de 100 caracteres.                                    |
| 422  | `VALIDATION` | `canton`                 | El cantón no puede tener más de 100 caracteres.                                       |
| 422  | `VALIDATION` | `district`               | El distrito no puede tener más de 100 caracteres.                                     |
| 422  | `VALIDATION` | `latitude` o `longitude` | Escriba solo el número, por ejemplo 10.4512.                                          |
| 422  | `VALIDATION` | `latitude` o `longitude` | Escriba la latitud y la longitud, o deje las dos vacías.                              |
| 422  | `VALIDATION` | `latitude` o `longitude` | Las coordenadas no son válidas. Use grados decimales, por ejemplo 10.4512 y -84.4321. |
| 422  | `VALIDATION` | `allows_public_credit`   | Indique si la finca acepta aparecer en la ficha pública.                              |
| 422  | `VALIDATION` | `notes`                  | Las notas no pueden tener más de 16000 caracteres.                                    |

El `404` solo aplica a `PUT`. Cuando falta una de las dos coordenadas, `field` es la que falta.

**Nota:** cambiar el nombre de un sitio no cambia las reglas de la importación (`src/import/sites-and-trips.js`). Si el sitio está en esas reglas, hay que cambiar ahí también el nombre; si no, la siguiente importación vuelve a crear el sitio con el nombre anterior.

## Importación

Quién: solo `admin`, en las dos rutas. La página es `app/importar.html` ([importacion.md](importacion.md)).

### `POST /imports/check-codes`

Qué códigos ya están en la base, para marcarlos en la vista previa. Es `POST` aunque solo consulta: cientos de códigos no caben en la dirección.

Petición: `{ "codes": ["CITTED-0001", "CITTED-0002"] }`. Respuesta `200`: `{ "existing": ["CITTED-0001"] }`. Los códigos con otro formato se ignoran.

### `POST /imports`

Petición:

```json
{ "file_name": "Base de datos.xlsx", "publish": false, "rows": [ … ] }
```

`publish` tiene que ser `true` o `false`; con `true`, las recolectas quedan publicadas (catálogo y fichas QR). Cada fila de `rows` la arma `src/import/parse-row.js` con esta forma (`null` donde no hay dato):

```json
{
  "code": "CITTED-0001",
  "is_trip": true,
  "collected_on": "2026-04-28",
  "time_start": "09:30",
  "time_end": "12:00",
  "site_name": "Sitio de ejemplo",
  "locality": "Sector de ejemplo",
  "environmental_conditions": "…",
  "substrate": "…",
  "identification_text": "Xylaria sp.",
  "observations": "…",
  "transcriber": "…",
  "latitude": 10.4512,
  "longitude": -84.4321,
  "altitude_min": 1700,
  "altitude_max": 1800,
  "identification_status": "genus",
  "taxon": { "genus": "Xylaria", "species": null, "order": null },
  "people": { "collector": ["A. Pérez"], "co_investigator": [], "identifier": [] },
  "field_team": ["A. Pérez", "B. Rojas"],
  "field": { "body_shape": "…", "color_fresh": "…", "humidity": "…" },
  "lab": { "pileus": "…", "hymenophore": "…", "stipe": "…" }
}
```

- `is_trip`: `true` si la fecha es de una gira. La gira se busca por su fecha y, si no existe, se crea como "Gira DD/MM/AAAA" con `field_team` como equipo de campo.
- `identification_status`: `unidentified`, `to_verify`, `genus` o `species`. Con `genus` o `species` hace falta `taxon.genus`; con `species`, también `taxon.species`.
- `site_name`: se busca por nombre; si no existe, se crea un sitio solo con el nombre.
- `field` y `lab` aceptan las mismas claves que el formulario (`SpecimenReader::FIELD` y `SpecimenReader::LAB` en el backend).

Se valida todo antes de guardar y se guarda en una sola transacción: si una fila falla, no se guarda ninguna. Las que ya existen se saltan sin tocarlas. Al terminar, el contador de códigos sube hasta el siguiente al código más alto.

Respuesta `200`:

```json
{ "import_id": 3, "imported": 74, "skipped": ["CITTED-0005"] }
```

`import_id` es `null` si no se importó ninguna (todas ya existían). Los errores son `422 VALIDATION` con `field: "rows"`, y el mensaje dice qué recolecta falló.

## Rutas por módulo

Todas están programadas. Una ruta nueva se agrega aquí antes de programarla, en su propio commit `docs:`.

| Método y ruta                                                   | Reemplaza a                            | Quién                                       |
| --------------------------------------------------------------- | -------------------------------------- | ------------------------------------------- |
| `GET /users`, `POST /users`                                     | (nuevo) gestión de cuentas             | `admin`                                     |
| `PATCH /users/{id}`, `POST /users/{id}/reset-password`          | (nuevo)                                | `admin`                                     |
| `GET /trips`, `GET /sites`, `GET /people`                       | `catalogs.js`, `people.js`             | Personal                                    |
| `POST /trips`, `PUT /trips/{id}`                                | (nuevo)                                | Personal                                    |
| `POST /sites`, `PUT /sites/{id}`                                | (nuevo)                                | `admin`                                     |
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

Las rutas públicas nunca devuelven propietarios, datos de contacto, coordenadas exactas ni la localidad exacta. `area` en la ficha (`latitude`, `longitude`, `radius_km`) es una zona aproximada, ya redondeada; `null` si no hay coordenadas. Si la recolecta no está publicada, la clave no coincide o el código no existe, la respuesta es la misma: `404 NOT_FOUND`.
