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

| Ruta                                      | Página               | ¿Pide sesión?       | Qué hace                                                                                                                                          | Estado      |
| ----------------------------------------- | -------------------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| `/`                                       | Raíz                 | No                  | Redirige a `app/recolectas.html`. No hay página de inicio pública                                                                                 | Paso 3      |
| `app/ingresar.html`                       | Iniciar sesión       | No                  | Correo y contraseña. Si se llegó desde otra página, vuelve a ella después de ingresar (`?next=`)                                                  | Paso 3      |
| `app/cambiar-contrasena.html`             | Cambiar contraseña   | Sí                  | Obligatoria en el primer ingreso (contraseña temporal). También desde el menú de la cuenta                                                        | Paso 3      |
| `app/recolectas.html`                     | Recolectas           | Sí                  | Página de inicio después de ingresar. Tarjetas con buscador y filtros por estado, orden, familia, gira y sitio                                    | Paso 6      |
| `app/recolecta-editar.html`               | Nueva recolecta      | Sí                  | Formulario para registrar una recolecta. El código CITTED se asigna al guardar                                                                    | Paso 4      |
| `app/recolecta-editar.html?c=CITTED-0077` | Editar recolecta     | Sí                  | El mismo formulario con los datos de esa recolecta. Aquí se suben y se quitan sus fotos                                                           | Pasos 4 y 5 |
| `app/recolecta.html?c=CITTED-0077`        | Detalle              | Sí                  | Todos los datos de una recolecta, sus fotos y otras del mismo taxón. Las tarjetas del listado abren aquí. Ver "Bloque del QR en el detalle" abajo | Pasos 6 y 8 |
| `h/?c=CITTED-0077-k7f3q9`                 | Ficha pública del QR | No                  | Lo que se abre al escanear la etiqueta. Solo recolectas publicadas y sin datos sensibles. Ver "Ficha pública del QR" abajo                        | Paso 7      |
| `app/etiquetas.html`                      | Etiquetas            | Sí                  | Elegir recolectas e imprimir sus etiquetas con QR. También en el menú. Ver "Etiquetas" abajo                                                      | Paso 8      |
| `app/importar.html`                       | Importar Excel       | Sí (administración) | Cargar recolectas desde el Excel del equipo                                                                                                       | Paso 9      |
| `app/notificaciones.html`                 | Notificaciones       | Sí                  | Avisos cuando otra persona modifica una recolecta propia                                                                                          | Paso 10     |
| `app/selecciones.html`                    | Selecciones          | Sí                  | Crear grupos de recolectas para estudiantes                                                                                                       | Paso 10     |
| `s/?k=xxxxxxxxxx`                         | Selección pública    | No                  | Lista de fichas que comparte un docente                                                                                                           | Paso 10     |

## Parámetros de las direcciones

| Parámetro              | Dónde                                             | Ejemplo                                  | Para qué                                                                                                        |
| ---------------------- | ------------------------------------------------- | ---------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `?c=`                  | `app/recolecta-editar.html`, `app/recolecta.html` | `?c=CITTED-0077`                         | Código de la recolecta. Siempre el código, nunca el id interno                                                  |
| `?c=`                  | `h/`                                              | `?c=CITTED-0077-k7f3q9`                  | Código + clave del QR. Es la dirección impresa en la etiqueta: **no se puede cambiar**                          |
| `?c=`                  | `app/etiquetas.html`                              | `?c=CITTED-0001,CITTED-0002`             | Recolectas ya marcadas, separadas por coma. La vista previa se genera sola. Los códigos mal escritos se ignoran |
| `?k=`                  | `s/`                                              | `?k=xxxxxxxxxx`                          | Clave de una selección                                                                                          |
| `?q=`                  | `app/recolectas.html`                             | `?q=mycena`                              | Texto del buscador. Sin tildes ni mayúsculas importan                                                           |
| `?estado=`             | `app/recolectas.html`                             | `?estado=published`                      | Filtro rápido: `published`, `in_research` o `unidentified`. Sin el parámetro: todas                             |
| `?orden=`, `?familia=` | `app/recolectas.html`                             | `?familia=Mycenaceae`                    | Filtro por orden o familia, con el nombre tal como está en el taxón                                             |
| `?gira=`, `?sitio=`    | `app/recolectas.html`                             | `?gira=3`                                | Filtro por gira o sitio. Va el id, no el nombre: dos giras pueden llamarse igual                                |
| `?next=`               | `app/ingresar.html`                               | `?next=app/recolecta.html?c=CITTED-0077` | Página a la que se vuelve después de ingresar. Solo acepta páginas de `app/`                                    |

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

## Bloque del QR en el detalle

En la columna derecha de `app/recolecta.html?c=` está el bloque "Código QR" (`src/qr/qr-card.js`). Muestra el mismo QR que va en la etiqueta, con el código de la recolecta debajo, y tres acciones:

| Acción              | Qué hace                                                                                             |
| ------------------- | ---------------------------------------------------------------------------------------------------- |
| Abrir ficha pública | Abre en otra pestaña la dirección del QR (`h/?c=CITTED-0077-k7f3q9`)                                 |
| Descargar QR        | Descarga el QR en PNG de 1024 px, con el nombre `{código}_qr.png` (por ejemplo `CITTED-0077_qr.png`) |
| Imprimir etiqueta   | Abre `app/etiquetas.html?c=CITTED-0077`: esa recolecta ya marcada y su etiqueta en la vista previa   |

Si la recolecta no está publicada, el bloque avisa que la ficha pública solo se ve cuando la recolecta está publicada. Si falta la clave QR, el bloque dice "No se pudo generar el código QR." y no muestra las acciones. Si la clave está pero falla la librería del QR, sale el mismo mensaje en lugar de la imagen y las acciones sí se muestran.

## Etiquetas

`app/etiquetas.html` sirve para imprimir las etiquetas de las recolectas. Es interna: pide sesión. La página es `src/pages/etiquetas.js` y cada etiqueta la arma `src/labels/specimen-label.js`.

Cómo se eligen las recolectas:

- Con las casillas de la lista (código y nombre de cada recolecta) o con "Seleccionar todas". Después, "Generar etiquetas".
- Con la dirección `app/etiquetas.html?c=CITTED-0001,CITTED-0002`: esas casillas vienen marcadas y la vista previa se genera sola. Los códigos que no tienen el formato `CITTED-0000` se ignoran.

Las etiquetas salen ordenadas por código, de menor a mayor.

Qué lleva cada etiqueta:

| Parte      | Contenido                                                                                                                                     |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Encabezado | Logos de la UNED, la ECEN y el CITTED, y "Universidad Estatal a Distancia", "Escuela de Ciencias Exactas y Naturales", "Colección Micológica" |
| Columna 1  | Identificación, código de la recolecta, fecha de recolecta, provincia / cantón y localidad                                                    |
| Columna 2  | Coordenadas, altitud, identifica (personas con el rol de identificación) y fecha de identificación                                            |
| Derecha    | El QR de la ficha pública                                                                                                                     |
| Abajo      | Franja azul con una línea dorada arriba                                                                                                       |

La identificación sigue la misma regla de nombre del listado y el detalle: taxón en cursiva, o lo anotado en campo, o "Sin identificar". Nunca queda vacía.

Datos en blanco para escribir a mano: si a la recolecta le falta cualquier otro dato, el nombre del campo se imprime y el valor queda en blanco, con una línea fina. Nunca se imprime "—" ni un dato de ejemplo. Si el QR no se puede generar (por ejemplo, la recolecta no tiene clave QR), queda un recuadro vacío con borde para pegar un QR a mano.

Cómo imprimir:

1. "Generar etiquetas" y revisar la vista previa.
2. "Imprimir". En papel solo salen las etiquetas, una debajo de otra, en hoja carta con margen de 1 cm. Una etiqueta nunca queda partida entre dos hojas.
3. Para tener un archivo, elegir "Guardar como PDF" como impresora.
4. Si la franja azul sale en blanco, activar "Gráficos de fondo" en el cuadro de impresión.

Si la página se abre con `?c=` sin sesión, después de ingresar vuelve al listado de recolectas y no a etiquetas: `?next=` todavía no acepta la coma que separa los códigos.

### Pendiente antes de imprimir etiquetas definitivas

- Confirmar con la UNED el tamaño de la etiqueta. Hoy es 15 × 4 cm, en `--label-width` y `--label-height` al inicio de `src/css/labels.css`. El resto de las medidas sale de esas dos, así que basta con cambiarlas.
- Confirmar el formato del código (`CITTED-0001`). Va impreso en la etiqueta y dentro del QR: **no se puede cambiar después de impreso**.

La página muestra este mismo aviso arriba de la vista previa (no se imprime).

### Nota técnica del QR

- El QR (`src/qr/qr.js`) usa nivel de corrección Q (recupera cerca del 25 % del código si la etiqueta se mancha o se dobla) y un margen de 4 módulos de zona blanca.
- El dominio de la dirección sale de `window.location` y la ruta de `BASE_URL`. Al migrar al hosting de la UNED, los QR nuevos apuntan solos al dominio nuevo, sin cambiar código.
- Los QR ya impresos llevan el dominio de GitHub Pages. Esos necesitan la redirección descrita en la arquitectura.

## Secciones del formulario de recolecta

Se puede saltar directo a una sección agregando `#` y su nombre al final de la dirección:

| Ancla          | Sección                                            |
| -------------- | -------------------------------------------------- |
| `#encabezado`  | Gira, sitio, fecha, horas, localidad y condiciones |
| `#campo`       | Registro de campo                                  |
| `#laboratorio` | Observación en laboratorio                         |
| `#taxonomia`   | Taxonomía e identificación (dentro de laboratorio) |
| `#coleccion`   | Ubicación en la colección del CITTED               |

Ejemplo: `app/recolecta-editar.html#laboratorio`.

## Dónde se definen las rutas en el código

- `src/core/paths.js`, objeto `PAGES`: las rutas que usa el JavaScript para redirigir. Una página nueva que se abre desde el código se agrega ahí.
- Las direcciones no llevan `/coleccion-micologica/` escrito a mano: se arman con `import.meta.env.BASE_URL`. Al migrar al hosting de la UNED no hay que cambiar ninguna.
- `vite.config.js` publica solo cualquier `.html` nuevo; no hay que registrarlo.
