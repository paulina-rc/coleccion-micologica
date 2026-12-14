// Giras y sitios: los usan los formularios y la página "Giras y sitios"
// (docs/api.md, "Giras y sitios").
// Las páginas no llaman a la API directamente: si cambia una ruta, se
// cambia solo esta carpeta (src/api/).
// Si algo falla, lanzan un Error con el mensaje en español listo para
// mostrar; error.field dice a qué campo del formulario corresponde.
import { apiFetch } from './http.js';

// [{ id, name, started_on, ended_on, sinac_permit, notes, specimen_count }],
// de la gira más reciente a la más antigua: en campo casi siempre se
// registra la que se acaba de hacer.
export async function listTrips() {
  return apiFetch('GET', '/trips');
}

// id = null: gira nueva. Al editar se reemplazan todos los campos: hay que
// mandarlos todos, no solo los que cambiaron. Devuelve la gira guardada.
export async function saveTrip(id, data) {
  const { trip } = await save('/trips', id, data);
  return trip;
}

// [{ id, name, province, canton, district, latitude, longitude,
// allows_public_credit, notes, specimen_count }] en orden alfabético. Los
// propietarios no vienen aquí: son datos personales que solo ve la
// administración.
export async function listSites() {
  return apiFetch('GET', '/sites');
}

// Igual que saveTrip(), solo para administración.
export async function saveSite(id, data) {
  const { site } = await save('/sites', id, data);
  return site;
}

function save(path, id, data) {
  return id === null ? apiFetch('POST', path, data) : apiFetch('PUT', `${path}/${id}`, data);
}
