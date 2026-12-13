// Recolectas: listado, guardar y cargar para editar.
// La API (backend/src/Routes/specimens.php) ya responde con la forma que
// usan las páginas; aquí solo se elige la ruta.
import { apiFetch } from './http.js';

// Guarda el formulario completo; la API escribe todas las tablas en una
// sola transacción.
// code = null → recolecta nueva; 'CITTED-0077' → edita esa.
// Devuelve el código asignado.
export async function saveSpecimen(code, data) {
  try {
    const saved = code
      ? await apiFetch('PUT', `/specimens/${encodeURIComponent(code)}`, data)
      : await apiFetch('POST', '/specimens', data);
    return saved.code;
  } catch (error) {
    // recolecta-editar.js muestra error.message solo si el código es
    // '22023' (el de la base anterior para "dato rechazado"). Son los casos
    // en que la API explica qué corregir: dato inválido (422) o la
    // recolecta ya no existe (404).
    if (error.status === 422 || error.status === 404) error.code = '22023';
    throw error;
  }
}

// Todas las recolectas, de la más nueva a la más antigua (por código).
// La búsqueda y los filtros se hacen en el navegador sobre esta lista: con
// unos cientos de recolectas es más rápido que preguntar al servidor cada
// vez que se escribe una letra, y los contadores de los filtros salen sin
// consultas extra.
// Cada una: { code, collected_on, locality, identification_text,
// identification_status, publication_status, taxon, trip, site, cover }.
// cover es la primera foto de campo; si no hay, la primera de laboratorio, etc.
export async function listSpecimens() {
  return apiFetch('GET', '/specimens');
}

// Cuántas se muestran en el detalle: una fila de tarjetas en computadora.
// Si hay más, el detalle enlaza al listado con la búsqueda hecha.
export const SAME_TAXON_LIMIT = 5;

// Otras recolectas del mismo taxón, sin la que se está viendo. Se entrega
// una de más para saber si hay que mostrar el enlace "Ver todas".
export async function listSpecimensByTaxon(taxonId, exceptCode) {
  const query = new URLSearchParams({ taxon: taxonId, except: exceptCode });
  const specimens = await apiFetch('GET', `/specimens?${query}`);
  return specimens.slice(0, SAME_TAXON_LIMIT + 1);
}

// null si la recolecta no existe. Los demás errores sí se lanzan.
async function fetchSpecimen(code, view) {
  try {
    return await apiFetch('GET', `/specimens/${encodeURIComponent(code)}?view=${view}`);
  } catch (error) {
    if (error.status === 404) return null;
    throw error;
  }
}

// Carga una recolecta con la MISMA forma que arma readForm() para
// guardarla. Así llenar el formulario es el camino inverso de guardarlo,
// sin una lista de campos aparte. Devuelve null si no existe.
export async function getSpecimen(code) {
  return fetchSpecimen(code, 'edit');
}

// Una recolecta lista para mostrar (app/recolecta.html), o null si no
// existe. No es getSpecimen() porque el detalle muestra nombres y no ids.
// Trae qr_token para armar el QR: con el código forma la dirección impresa
// en la etiqueta.
export async function getSpecimenDetail(code) {
  const specimen = await fetchSpecimen(code, 'detail');
  // La API agrega los propietarios del sitio para la cuenta administradora.
  // Ninguna página los muestra todavía: se quitan para que un dato personal
  // no llegue a la pantalla por descuido.
  if (specimen) delete specimen.site_owners;
  return specimen;
}

// Cuántos códigos se piden por consulta. Van en la dirección: con cientos
// de códigos sería demasiado larga y el servidor la rechazaría.
const LABELS_BATCH = 100;

// Recolectas para imprimir sus etiquetas, ordenadas por código de menor a
// mayor. Misma forma que getSpecimenDetail().
export async function getSpecimensForLabels(codes) {
  const rows = [];
  for (let start = 0; start < codes.length; start += LABELS_BATCH) {
    const query = new URLSearchParams({ c: codes.slice(start, start + LABELS_BATCH).join(',') });
    rows.push(...(await apiFetch('GET', `/specimens/labels?${query}`)));
  }
  // Cada tanda viene ordenada, pero los códigos recibidos pueden venir en
  // cualquier orden: se ordena el total.
  return rows.sort((a, b) => a.code.localeCompare(b.code));
}
