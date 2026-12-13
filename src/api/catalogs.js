// Catálogos que usan los formularios: giras y sitios.
// Las páginas no llaman a la API directamente: si cambia una ruta, se
// cambia solo esta carpeta (src/api/).
import { apiFetch } from './http.js';

// [{ id, name, started_on, ended_on }], de la gira más reciente a la más
// antigua: en campo casi siempre se registra la que se acaba de hacer.
export async function listTrips() {
  return apiFetch('GET', '/trips');
}

// [{ id, name }] en orden alfabético. Los propietarios no vienen aquí:
// son datos personales que solo ve la administración.
export async function listSites() {
  return apiFetch('GET', '/sites');
}
