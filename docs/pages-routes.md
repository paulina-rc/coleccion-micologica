# Páginas y rutas del sistema

Lista de todas las páginas, su dirección y para qué sirve cada una.
Se actualiza cada vez que se agrega o cambia una página.

## Direcciones base

| Entorno   | Dirección base                                       | Cuándo se usa                                                   |
| --------- | ---------------------------------------------------- | --------------------------------------------------------------- |
| Local     | `http://localhost:5173/coleccion-micologica/`        | Con `npm run dev`. Muestra la rama en la que se está trabajando |
| Publicado | `https://paulina-rc.github.io/coleccion-micologica/` | GitHub Pages. Solo muestra lo que ya está en `main`             |

Para abrir una página, se une la dirección base con la ruta de la tabla.
Ejemplo: `http://localhost:5173/coleccion-micologica/` + `app/recolecta-editar.html`.

Un cambio que está en una rama (por ejemplo `feat/specimen-form`) solo se ve en local hasta que se une a `main` con un pull request.

## Páginas

| Ruta                                      | Página               | ¿Pide sesión?       | Qué hace                                                                                                                               | Estado      |
| ----------------------------------------- | -------------------- | ------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| `/`                                       | Raíz                 | No                  | Redirige a `app/recolectas.html`. No hay página de inicio pública                                                                      | Paso 3      |
| `app/ingresar.html`                       | Iniciar sesión       | No                  | Correo y contraseña. Si se llegó desde otra página, vuelve a ella después de ingresar (`?next=`)                                       | Paso 3      |
| `app/cambiar-contrasena.html`             | Cambiar contraseña   | Sí                  | Obligatoria en el primer ingreso (contraseña temporal). También desde el menú de la cuenta                                             | Paso 3      |
| `app/recolectas.html`                     | Recolectas           | Sí                  | Página de inicio después de ingresar. Tarjetas con buscador y filtros por estado, orden, familia, gira y sitio                         | Paso 6      |
| `app/recolecta-editar.html`               | Nueva recolecta      | Sí                  | Formulario para registrar una recolecta. El código CITTED se asigna al guardar                                                         | Paso 4      |
| `app/recolecta-editar.html?c=CITTED-0077` | Editar recolecta     | Sí                  | El mismo formulario con los datos de esa recolecta. Aquí se suben y se quitan sus fotos                                                | Pasos 4 y 5 |
| `app/recolecta.html?c=CITTED-0077`        | Detalle              | Sí                  | Todos los datos de una recolecta, sus fotos y otras del mismo taxón. Las tarjetas del listado abren aquí. El QR se agrega en el paso 8 | Paso 6      |
| `h/?c=CITTED-0077-k7f3q9`                 | Ficha pública del QR | No                  | Lo que se abre al escanear la etiqueta. Solo recolectas publicadas y sin datos sensibles. Ver "Ficha pública del QR" abajo             | Paso 7      |
| `app/etiquetas.html`                      | Etiquetas            | Sí                  | Imprimir etiquetas con QR en lote                                                                                                      | Paso 8      |
| `app/importar.html`                       | Importar Excel       | Sí (administración) | Cargar recolectas desde el Excel del equipo                                                                                            | Paso 9      |
| `app/notificaciones.html`                 | Notificaciones       | Sí                  | Avisos cuando otra persona modifica una recolecta propia                                                                               | Paso 10     |
| `app/selecciones.html`                    | Selecciones          | Sí                  | Crear grupos de recolectas para estudiantes                                                                                            | Paso 10     |
| `s/?k=xxxxxxxxxx`                         | Selección pública    | No                  | Lista de fichas que comparte un docente                                                                                                | Paso 10     |

## Parámetros de las direcciones

| Parámetro              | Dónde                                             | Ejemplo                                  | Para qué                                                                               |
| ---------------------- | ------------------------------------------------- | ---------------------------------------- | -------------------------------------------------------------------------------------- |
| `?c=`                  | `app/recolecta-editar.html`, `app/recolecta.html` | `?c=CITTED-0077`                         | Código de la recolecta. Siempre el código, nunca el id interno                         |
| `?c=`                  | `h/`                                              | `?c=CITTED-0077-k7f3q9`                  | Código + clave del QR. Es la dirección impresa en la etiqueta: **no se puede cambiar** |
| `?k=`                  | `s/`                                              | `?k=xxxxxxxxxx`                          | Clave de una selección                                                                 |
| `?q=`                  | `app/recolectas.html`                             | `?q=mycena`                              | Texto del buscador. Sin tildes ni mayúsculas importan                                  |
| `?estado=`             | `app/recolectas.html`                             | `?estado=published`                      | Filtro rápido: `published`, `in_research` o `unidentified`. Sin el parámetro: todas    |
| `?orden=`, `?familia=` | `app/recolectas.html`                             | `?familia=Mycenaceae`                    | Filtro por orden o familia, con el nombre tal como está en el taxón                    |
| `?gira=`, `?sitio=`    | `app/recolectas.html`                             | `?gira=3`                                | Filtro por gira o sitio. Va el id, no el nombre: dos giras pueden llamarse igual       |
| `?next=`               | `app/ingresar.html`                               | `?next=app/recolecta.html?c=CITTED-0077` | Página a la que se vuelve después de ingresar. Solo acepta páginas de `app/`           |

Los parámetros del listado se combinan (`?familia=Mycenaceae&estado=published`). La página los escribe sola al elegir filtros, así que al volver con "Atrás" desde una recolecta, o al compartir el enlace, el listado se abre igual. Un valor que ya no existe (una gira borrada) se ignora.

## Ficha pública del QR

`h/?c=CITTED-0077-k7f3q9` no pide sesión. Los datos salen de la función `public_specimen` (`supabase/03_public_functions.sql`), que solo devuelve una lista blanca de campos.

| Se muestra                                                                       | No se muestra nunca                                    |
| -------------------------------------------------------------------------------- | ------------------------------------------------------ |
| Código, nombre, orden y familia (solo con identificación hasta género o especie) | Coordenadas, localidad exacta y propietarios del sitio |
| Fecha de recolecta e identificación, cantón, provincia y altitud                 | Gira, permiso SINAC y ubicación en la colección        |
| Partes del hongo (laboratorio), registro de campo, fotos y créditos              | Observaciones internas y estado "En investigación"     |
| Nombre del sitio, solo si la persona propietaria aceptó el crédito público       | "Usos" (pendiente de confirmar con la UNED)            |

Resultados posibles:

| Caso                                                                   | Qué ve la persona                                                                                     |
| ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Recolecta publicada y clave correcta                                   | La ficha, con el aviso "Esta ficha es material de estudio…" al final                                  |
| No publicada, clave equivocada, código inexistente o `?c=` mal escrito | "Esta ficha no está disponible". La base responde igual en todos, para no revelar qué códigos existen |
| Sin conexión o Supabase no responde en 15 s                            | "No se pudo cargar la ficha" con el botón "Reintentar"                                                |

"Soy del equipo" abre `app/recolecta.html?c=` de esa recolecta; sin sesión, pasa primero por el inicio de sesión.

La página no carga `supabase-js`: llama a la función con `fetch` (`src/api/public.js`). Así pesa unos 17 kB de JavaScript en vez de unos 230 kB.

## Secciones del formulario de recolecta

Se puede saltar directo a una sección agregando `#` y su nombre al final de la dirección:

| Ancla          | Sección                                            |
| -------------- | -------------------------------------------------- |
| `#encabezado`  | Gira, sitio, fecha, horas, localidad y condiciones |
| `#campo`       | Registro de campo                                  |
| `#laboratorio` | Observación en laboratorio                         |
| `#taxonomia`   | Taxonomía e identificación                         |
| `#coleccion`   | Ubicación en la colección del CITTED               |

Ejemplo: `app/recolecta-editar.html#laboratorio`.

## Dónde se definen las rutas en el código

- `src/core/paths.js`, objeto `PAGES`: las rutas que usa el JavaScript para redirigir. Una página nueva que se abre desde el código se agrega ahí.
- Las direcciones no llevan `/coleccion-micologica/` escrito a mano: se arman con `import.meta.env.BASE_URL`. Al migrar al hosting de la UNED no hay que cambiar ninguna.
- `vite.config.js` publica solo cualquier `.html` nuevo; no hay que registrarlo.
