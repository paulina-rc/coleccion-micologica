# Páginas y rutas del sistema

Lista de todas las páginas, su dirección y para qué sirve cada una.
Se actualiza cada vez que se agrega o cambia una página.

## Direcciones base

| Entorno | Dirección base                                | Cuándo se usa                                                                          |
| ------- | --------------------------------------------- | -------------------------------------------------------------------------------------- |
| Local   | `http://localhost:5173/coleccion-micologica/` | Con `npm run api` y `npm run dev`. Muestra la rama en la que se está trabajando        |
| Hosting | `https://coleccion-micologica-citted.com/`    | Lo publicado con `npm run build:hosting` ([despliegue.md](despliegue.md)). Solo `main` |

Para abrir una página, se une la dirección base con la ruta de la tabla.
Ejemplo: `http://localhost:5173/coleccion-micologica/` + `app/recolecta-editar.html`.

Un cambio que está en una rama (por ejemplo `feat/specimen-form`) solo se ve en local hasta que se une a `main` y se publica.

## Páginas

| Ruta                                      | Página                | ¿Pide sesión?       | Qué hace                                                                                                                                                                                        |
| ----------------------------------------- | --------------------- | ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`                                       | Portada               | No                  | Presentación del proyecto, cifras reales de la colección y recolectas recientes. Ver "Portada y catálogo" abajo                                                                                 |
| `catalogo/`                               | Catálogo              | No                  | Todas las recolectas publicadas, con buscador y filtros. Cada tarjeta abre su ficha pública                                                                                                     |
| `h/?c=CITTED-0077-k7f3q9`                 | Ficha pública del QR  | No                  | Lo que se abre al escanear la etiqueta. Solo recolectas publicadas y sin datos sensibles. Ver "Ficha pública del QR" abajo                                                                      |
| `privacidad.html`                         | Privacidad y cookies  | No                  | Qué datos de personas guarda el sistema, la cookie de sesión y los derechos de cada persona. Enlazada desde el pie de las páginas públicas y el ingreso. Sale de [privacidad.md](privacidad.md) |
| `404.html`                                | No encontrada         | No                  | La muestra el hosting cuando una dirección no existe (`ErrorDocument` en `public/.htaccess`)                                                                                                    |
| `app/ingresar.html`                       | Iniciar sesión        | No                  | Correo y contraseña. Si se llegó desde otra página, vuelve a ella después de ingresar (`?next=`)                                                                                                |
| `app/cambiar-contrasena.html`             | Cambiar contraseña    | Sí                  | Obligatoria en el primer ingreso (contraseña temporal). También desde el menú de la cuenta                                                                                                      |
| `app/recolectas.html`                     | Recolectas            | Sí                  | Página de inicio después de ingresar. Tarjetas con buscador y filtros por estado, orden, familia, gira y sitio                                                                                  |
| `app/recolecta-editar.html`               | Nueva recolecta       | Sí                  | Formulario para registrar una recolecta. El código CITTED se asigna al guardar                                                                                                                  |
| `app/recolecta-editar.html?c=CITTED-0077` | Editar recolecta      | Sí                  | El mismo formulario con los datos de esa recolecta. Aquí se suben y se quitan sus fotos                                                                                                         |
| `app/recolecta.html?c=CITTED-0077`        | Detalle               | Sí                  | Todos los datos de una recolecta, sus fotos y otras del mismo taxón. Las tarjetas del listado abren aquí. Ver "Bloque del QR en el detalle" abajo                                               |
| `app/giras.html`                          | Giras y sitios        | Sí                  | Ver y registrar giras y sitios. Los sitios los crea y edita la administración. Ver "Giras y sitios" abajo                                                                                       |
| `app/etiquetas.html`                      | Etiquetas             | Sí                  | Elegir recolectas e imprimir sus etiquetas con QR. También en el menú. Ver "Etiquetas" abajo                                                                                                    |
| `app/reportes.html`                       | Reporte de recolectas | Sí                  | Listado de recolectas con filtros y resumen, para guardar en PDF. También en el menú. Ver "Reporte de recolectas" abajo                                                                         |
| `app/importar.html`                       | Importar Excel        | Sí (administración) | Cargar recolectas desde el Excel del equipo ([importacion.md](importacion.md))                                                                                                                  |
| `app/cuentas.html`                        | Cuentas               | Sí (administración) | Crear cuentas, cambiar el rol, activarlas o desactivarlas y reiniciar contraseñas. Ver "Cuentas" abajo                                                                                          |

Previstas, todavía sin página: notificaciones (avisos cuando otra persona modifica una recolecta), selecciones de recolectas para estudiantes y su lista pública (`s/?k=`). La base ya tiene sus tablas.

## Parámetros de las direcciones

| Parámetro              | Dónde                                             | Ejemplo                                  | Para qué                                                                                                        |
| ---------------------- | ------------------------------------------------- | ---------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `?c=`                  | `app/recolecta-editar.html`, `app/recolecta.html` | `?c=CITTED-0077`                         | Código de la recolecta. Siempre el código, nunca el id interno                                                  |
| `?c=`                  | `h/`                                              | `?c=CITTED-0077-k7f3q9`                  | Código + clave del QR. Es la dirección impresa en la etiqueta: **no se puede cambiar**                          |
| `?c=`                  | `app/etiquetas.html`                              | `?c=CITTED-0001,CITTED-0002`             | Recolectas ya marcadas, separadas por coma. La vista previa se genera sola. Los códigos mal escritos se ignoran |
| `?q=`                  | `app/recolectas.html`                             | `?q=mycena`                              | Texto del buscador. Sin tildes ni mayúsculas importan                                                           |
| `?estado=`             | `app/recolectas.html`                             | `?estado=published`                      | Filtro rápido: `published`, `in_research` o `unidentified`. Sin el parámetro: todas                             |
| `?orden=`, `?familia=` | `app/recolectas.html`                             | `?familia=Mycenaceae`                    | Filtro por orden o familia, con el nombre tal como está en el taxón                                             |
| `?gira=`, `?sitio=`    | `app/recolectas.html`                             | `?gira=3`                                | Filtro por gira o sitio. Va el id, no el nombre: dos giras pueden llamarse igual                                |
| `?next=`               | `app/ingresar.html`                               | `?next=app/recolecta.html?c=CITTED-0077` | Página a la que se vuelve después de ingresar. Solo acepta páginas de `app/`                                    |

Los parámetros del listado se combinan (`?familia=Mycenaceae&estado=published`). La página los escribe sola al elegir filtros, así que al volver con "Atrás" desde una recolecta, o al compartir el enlace, el listado se abre igual. Un valor que ya no existe (una gira borrada) se ignora.

## Ficha pública del QR

`h/?c=CITTED-0077-k7f3q9` no pide sesión. Los datos salen de `GET /api/v1/public/specimens/{código}-{clave}` (`backend/src/Services/PublicSpecimenService.php`), que solo devuelve una lista blanca de campos.

| Se muestra                                                                                   | No se muestra nunca                                            |
| -------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| Código, nombre, orden y familia (solo con identificación hasta género o especie)             | Coordenadas exactas, localidad exacta y propietarios del sitio |
| Fecha de recolecta e identificación, cantón, provincia, altitud y zona aproximada en un mapa | Gira, permiso SINAC y ubicación en la colección                |
| Partes del hongo (laboratorio), registro de campo, fotos y créditos                          | Observaciones internas y estado "En investigación"             |
| Nombre del sitio, solo si la persona propietaria aceptó el crédito público                   | "Usos" (pendiente de confirmar con la UNED)                    |

Resultados posibles:

| Caso                                                                   | Qué ve la persona                                                                                    |
| ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Recolecta publicada y clave correcta                                   | La ficha, con el aviso "Esta ficha es material de estudio…" al final                                 |
| No publicada, clave equivocada, código inexistente o `?c=` mal escrito | "Esta ficha no está disponible". La API responde igual en todos, para no revelar qué códigos existen |
| Sin conexión o la API no responde en 15 s                              | "No se pudo cargar la ficha" con el botón "Reintentar"                                               |

Además de los datos, la ficha tiene:

| Parte          | Qué hace                                                                                                                                                              |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Galería        | Las fotos de la recolecta, con su crédito. No enlaza al archivo, y sin sesión el menú "Guardar imagen" está desactivado                                               |
| Descargar PDF  | Solo con sesión del equipo. Abre la ventana de imprimir, que permite guardar como PDF. Lo que sale en el papel está en `@media print` de `src/css/public-profile.css` |
| Código QR      | Solo en computadora: el mismo QR de la etiqueta, para pasar la ficha al celular. En el celular no se carga la librería del QR                                         |
| Ver catálogo   | Enlace al catálogo público                                                                                                                                            |
| Soy del equipo | Abre `app/recolecta.html?c=` de esa recolecta; sin sesión, pasa primero por el inicio de sesión                                                                       |

La ficha se muestra usando solo `src/api/public.js`, para que abra rápido con la señal de campo. Después pregunta si hay sesión, para agregar "Descargar PDF".

**Protección de las páginas públicas:** la portada, el catálogo y la ficha llevan `body.is-protected`. Con esa clase no se imprimen ni se guardan como PDF (`src/css/app.css`) y las fotos no se guardan con el menú ni arrastrándolas (`src/photos/protect-photos.js`). La ficha se quita la clase si hay sesión. Un pantallazo no se puede impedir desde una página web.

## Portada y catálogo

La portada (`index.html`, `src/pages/portada.js`) y el catálogo (`catalogo/index.html`, `src/pages/catalogo.js`) usan una sola consulta pública, `GET /api/v1/public/catalog` (`backend/src/Services/PublicCatalogService.php`). Trae todas las recolectas publicadas y el navegador busca y filtra sin volver a preguntar.

- Solo recolectas publicadas. Nunca coordenadas, localidad, sitio, propietarios ni el día exacto de la colecta (solo el mes).
- El nombre y el orden solo se muestran si la identificación llegó a género o especie; si no, lo que anotó el equipo.
- La portada muestra cifras reales (recolectas, órdenes, giras), las recolectas recientes, la colección por orden y el estado de identificación. Si la API no responde, esas partes se quitan: nunca se muestra un número inventado.
- El catálogo busca por nombre, género, orden o código, y filtra por orden y por estado de identificación.
- El navegador guarda la respuesta 5 minutos: ir de la portada al catálogo no la vuelve a pedir.

## Giras y sitios

`app/giras.html` (`src/pages/giras.js`) es para todo el personal, con el enlace "Giras y sitios" del menú. Los sitios solo los crea y edita la administración: el profesor ve la lista con un aviso, y la API rechaza el cambio.

- **Crear o editar una gira:** nombre, fechas de inicio y de fin, permiso SINAC y notas. Solo la fecha de inicio es obligatoria; sin nombre, queda como "Gira DD/MM/AAAA".
- **Crear o editar un sitio:** nombre, provincia, cantón, distrito, coordenadas, notas y si la finca acepta aparecer en la ficha pública. No puede haber dos sitios con el mismo nombre.
- El número de recolectas abre el listado filtrado por esa gira o ese sitio (`app/recolectas.html?gira=` o `?sitio=`).
- No se borran giras ni sitios: si algo se escribió mal, se corrige.
- Cambiar el nombre de un sitio no cambia las reglas de la importación (`src/import/sites-and-trips.js`).

La página no muestra los propietarios de los sitios. Reglas completas en [api.md](api.md), sección "Giras y sitios".

## Cuentas

`app/cuentas.html` (`src/pages/cuentas.js`) es solo para administración: el enlace "Cuentas" del menú solo le aparece a esa cuenta, y la API rechaza a cualquier otra.

- **Crear cuenta:** correo, nombre completo y rol. La contraseña temporal se muestra una sola vez y el sistema pide cambiarla en el primer ingreso.
- **Cambiar el rol** y **activar o desactivar** una cuenta. Tiene efecto en la siguiente petición de esa persona, sin que tenga que cerrar sesión.
- **Reiniciar contraseña:** da una temporal nueva y cierra las sesiones abiertas de esa cuenta.
- Nadie puede quitarse la administración ni desactivar su propia cuenta, y siempre queda al menos una cuenta de administración activa.
- No se borran cuentas ni se cambia un correo: si se escribió mal, se desactiva y se crea otra.

Reglas completas en [api.md](api.md), sección "Cuentas".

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
- El dominio de la dirección sale de `window.location` y la ruta de `BASE_URL`: el QR lleva la dirección desde la que se abrió la página de etiquetas. Por eso las etiquetas definitivas se imprimen solo desde la dirección principal del hosting, nunca desde `localhost` ([despliegue.md](despliegue.md), paso 2.1).
- Nunca se imprimió una etiqueta con la dirección de GitHub Pages: no hace falta ninguna redirección desde ahí. Qué hacer si cambia el hosting: [migracion.md](migracion.md).

## Reporte de recolectas

`app/reportes.html` (`src/pages/reportes.js`) arma un listado de recolectas para guardar en PDF. Es para todo el personal, con el enlace "Reportes" del menú.

- **Qué filtra:** gira, sitio, orden, familia, estado de identificación, publicación y fecha de recolecta (desde y hasta). Los filtros se combinan; sin ninguno, salen todas. Con un límite de fecha puesto, las recolectas sin fecha no entran.
- **Qué lleva:** los filtros elegidos, la fecha en que se generó, un resumen (total, publicadas, en investigación y cuántas por estado de identificación) y una tabla ordenada por código con fecha, gira, sitio, identificación, estado de identificación y publicación.
- **Qué no lleva:** localidad, coordenadas, propietarios ni créditos, porque el PDF puede salir del equipo. Sí lleva el nombre del sitio y las recolectas en investigación: para compartir solo las publicadas, usar el filtro "Publicación".

Cómo guardarlo:

1. Elegir los filtros y revisar el reporte en la página.
2. "Descargar PDF" abre la ventana de imprimir. Si ningún filtro da resultados, el botón queda desactivado.
3. Elegir "Guardar como PDF" como impresora.

Sale en hoja carta con margen de 1,5 cm, sin el menú ni los filtros. El encabezado de la tabla se repite en cada hoja. Lo que sale en el papel está en `@media print` de `src/css/reports.css`.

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
- Las direcciones no llevan `/coleccion-micologica/` escrito a mano: se arman con `import.meta.env.BASE_URL`. En local la base es `/coleccion-micologica/` y en el hosting `/` (`npm run build:hosting`), sin cambiar ninguna.
- `vite.config.js` publica solo cualquier `.html` nuevo; no hay que registrarlo.
