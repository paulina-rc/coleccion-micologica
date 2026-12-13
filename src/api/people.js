// Personas que aparecen en los créditos de las recolectas (colector,
// coinvestigadores, identifica, describe, fotografía).
import { apiFetch } from './http.js';

// [{ id, credit_name, full_name }]: nombre de crédito ("A. Pérez") y nombre
// completo, si se conoce. No se crean personas desde aquí: la API crea las
// nuevas al guardar la recolecta, dentro de la misma transacción.
export async function listPeople() {
  return apiFetch('GET', '/people');
}
