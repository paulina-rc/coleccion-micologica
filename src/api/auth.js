// Sesión de la persona: entrar, salir, saber quién está conectado y
// cambiar la contraseña. Las páginas y auth-guard.js usan solo estas
// funciones y no saben qué servidor hay detrás (docs/api.md, "Sesión").
import { apiFetch } from './http.js';

// Devuelve { user: { id, email }, profile } de la persona conectada,
// o null si no hay sesión válida o si la cuenta está desactivada.
export async function getCurrentAccount() {
  try {
    const { user, profile } = await apiFetch('GET', '/auth/me');
    return { user, profile };
  } catch {
    // 401 es lo normal sin sesión. Los demás errores (sin conexión, API
    // caída) también dan null, como antes: las páginas llaman a esta
    // función al cargar y, si lanzara, quedarían en blanco y la de ingreso
    // sin su formulario conectado. Al intentar entrar, signIn() sí muestra
    // el problema real.
    return null;
  }
}

// Si falla, lanza un Error con el mensaje en español listo para mostrar.
export async function signIn(email, password) {
  await apiFetch('POST', '/auth/login', { email, password });
}

// localOnly ya no cierra "solo en este navegador": con cookie de sesión
// siempre se cierra en el servidor. Las páginas lo mandan cuando creen que
// la sesión ya no sirve; en ese caso se ignora cualquier error, para que
// la redirección al ingreso siga adelante.
export async function signOut({ localOnly = false } = {}) {
  try {
    await apiFetch('POST', '/auth/logout');
  } catch (err) {
    // 401: la sesión ya estaba cerrada, que es lo que se quería.
    // Otro error sí se lanza: la sesión sigue abierta y la persona no
    // debe creer que salió.
    if (!localOnly && err.status !== 401) throw err;
  }
}

// La API valida la contraseña nueva, la guarda (con hash) y quita la marca
// de contraseña temporal en la misma operación.
// Si falla, lanza un Error con el mensaje en español listo para mostrar.
export async function changePassword(password) {
  await apiFetch('POST', '/auth/password', { password });
}

// No hace nada: changePassword() ya quita la marca en el servidor. Se
// conserva porque cambiar-contrasena.js la llama en el primer ingreso.
export async function markPasswordChanged() {}
