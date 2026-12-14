# Rendimiento

Medición con **Lighthouse** (Chrome → F12 → Lighthouse → **Mobile**), en una ventana de incógnito y sobre la página publicada en el hosting. Lighthouse simula un celular de gama media con una conexión 4G lenta, así que los tiempos son más altos que en una computadora con buena conexión. Cada medición varía un poco: se toman como referencia, no como un valor exacto.

> **Mediciones de la versión anterior.** Las tablas de abajo son de GitHub Pages con Supabase (versiones 0.1.0 y 0.2.0). La versión del hosting ya no carga `supabase-js` ni pide los datos a otro dominio: hay que repetir las mediciones en el hosting y agregarlas como una columna nueva.

## Metas

Del plan de mejoras del proyecto (mejoras 15 y 16):

| Medida                                                          | Meta           |
| --------------------------------------------------------------- | -------------- |
| Performance (móvil)                                             | 90 o más       |
| Accessibility                                                   | 95 o más       |
| Best practices                                                  | 90 o más       |
| LCP: tiempo hasta que se ve lo principal (en la ficha, la foto) | menos de 2,5 s |
| CLS: cuánto salta la página mientras carga                      | menos de 0,1   |

La nota de **SEO no se mide**: todas las páginas llevan `noindex` para que Google no las muestre, así que esa nota sale baja a propósito.

## Ficha pública del QR (`h/`)

Es la página que más se abre desde el celular. Medida con una recolecta de prueba publicada, con foto.

| Medida         | 30 nov, PR #8 | 30 nov, PR #9 | Meta |
| -------------- | ------------- | ------------- | ---- |
| Performance    | 94            | 92            | ✅   |
| Accessibility  | 91            | **100**       | ✅   |
| Best practices | 96            | 96            | ✅   |
| FCP            | 1,0 s         | 1,1 s         | —    |
| LCP            | 3,1 s         | 3,2 s         | ❌   |
| TBT            | 80 ms         | 120 ms        | —    |
| CLS            | 0,001         | 0             | ✅   |
| Speed Index    | 1,2 s         | 1,5 s         | —    |

Lo que se hizo:

- **Sin `supabase-js`** (decisión D5): la ficha llama a `public_specimen` con `fetch`. Carga unos 17 kB de JavaScript en vez de unos 230 kB.
- **Sin saltos (CLS 0):** el esqueleto de carga está escrito en el HTML y la foto principal tiene una proporción fija (4:5); los logos tienen `width` y `height`.
- **Accesibilidad 91 → 100 (PR #9):** "Cómo reconocerlo" usaba una lista de definiciones (`<dl>`) con elementos que no se permiten dentro. Se encontró con axe y se corrigió.
- **`preconnect` a Supabase (PR #9):** abre la conexión para la foto mientras se espera la respuesta de la base. En la medición no cambió el LCP (3,1 s → 3,2 s, dentro de la variación normal).

Pendiente:

- **LCP de 3,2 s.** La foto principal se pide cuando llega la respuesta de la base, y es la versión grande (unos 1600 px), porque la miniatura (480 px) se ve borrosa en la pantalla de un celular. Opción: guardar también una versión mediana (unos 960 px) al subir cada foto y usarla en la ficha. Cambia la subida de fotos y obliga a regenerar las fotos ya subidas, así que queda para después del 4 de diciembre.
- **Best practices 96:** `[POR CONFIRMAR: revisar en el informe de Lighthouse qué punto falta; probablemente el error 404 del favicon, que se agrega con la mejora 20]`.

## Listado de recolectas (`app/recolectas.html`)

Medido con sesión iniciada.

| Medida         | 30 nov (1) | 30 nov (2) | Meta |
| -------------- | ---------- | ---------- | ---- |
| Performance    | 79         | 83         | ❌   |
| Accessibility  | 100        | 100        | ✅   |
| Best practices | 96         | 96         | ✅   |
| FCP            | 2,0 s      | 1,8 s      | —    |
| LCP            | 3,6 s      | 3,1 s      | ❌   |
| TBT            | 60 ms      | 10 ms      | —    |
| CLS            | 0,196      | 0,196      | ❌   |
| Speed Index    | 2,5 s      | 2,0 s      | —    |

Pendiente:

- **CLS de 0,196:** la página salta mientras carga. Lo más probable es que las tarjetas cambien de alto cuando llegan las fotos o los datos. `[POR CONFIRMAR: en el informe de Lighthouse, "Avoid large layout shifts" dice qué elementos se mueven]`.
- **LCP de 3,1 a 3,6 s:** el listado carga `supabase-js`, revisa la sesión y después pide las recolectas y sus fotos. Se revisa junto con el CLS.

## Cómo repetir la medición

1. Abrir una ventana de incógnito (Ctrl+Shift+N). En incógnito no hay sesión: para la ficha sirve así; para el listado hay que ingresar primero.
2. Abrir la página publicada (no `npm run dev`, que no está compilada ni minificada).
3. F12 → Lighthouse → Device: **Mobile** → Categories: Performance, Accessibility y Best practices → **Analyze page load**.
4. Revisar que la miniatura del informe muestre la página que se quería medir.
5. Agregar una columna con la fecha y el PR en la tabla de la página.
