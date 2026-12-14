// Cuentas del sistema, solo para administración (docs/api.md, "Cuentas").
// Si algo falla, lanzan un Error con el mensaje en español listo para
// mostrar; error.field dice a qué campo del formulario corresponde.
import { apiFetch } from './http.js';

export async function listUsers() {
  const { users } = await apiFetch('GET', '/users');
  return users;
}

// Devuelve { user, temporary_password }. La contraseña temporal no se
// puede volver a pedir: hay que mostrarla en ese momento.
export async function createUser({ email, full_name, role }) {
  return apiFetch('POST', '/users', { email, full_name, role });
}

// changes: uno o varios de { full_name, role, is_active }.
export async function updateUser(id, changes) {
  const { user } = await apiFetch('PATCH', `/users/${id}`, changes);
  return user;
}

// Devuelve la contraseña temporal nueva (texto).
export async function resetUserPassword(id) {
  const { temporary_password } = await apiFetch('POST', `/users/${id}/reset-password`);
  return temporary_password;
}
