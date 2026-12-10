// Protección de las páginas de app/.
//
// Importante: esto NO es la seguridad del sistema. Alguien podría saltarse
// este archivo desde la consola del navegador, pero los permisos reales
// los decide el servidor (hoy, las políticas RLS de Supabase): sin una
// cuenta activa no le devuelve ni le deja cambiar ningún dato.
// Este archivo solo evita que una persona vea una página que no le
// corresponde o que siga sin cambiar su contraseña temporal.
import { getCurrentAccount, signOut as endSession } from '../api/auth.js';
import { PAGES, go, currentAppPage } from './paths.js';

// Lee el perfil de la persona conectada.
// Devuelve null si no hay sesión válida o si la cuenta está desactivada.
// Se conserva este nombre porque ingresar.js y otras páginas lo usan;
// la consulta real está en src/api/auth.js.
export async function loadProfile() {
  return getCurrentAccount();
}

// Se llama al inicio de cada página de app/.
// options.passwordPage = true solo en cambiar-contrasena.html.
export async function requireSession(options = {}) {
  const session = await loadProfile();

  if (!session) {
    // Si había una sesión pero la cuenta ya no está activa, se cierra.
    await endSession({ localOnly: true });
    go(PAGES.login, { next: currentAppPage() });
    return new Promise(() => {}); // Detiene la página mientras redirige.
  }

  if (session.profile.must_change_password && !options.passwordPage) {
    go(PAGES.changePassword);
    return new Promise(() => {});
  }

  document.body.classList.remove('is-loading');
  return session;
}

// Para mostrar u ocultar botones según el rol. Los permisos reales
// los decide el servidor (hoy, is_admin() en las políticas RLS de Supabase).
export function isAdmin(profile) {
  return profile.role === 'admin';
}

export async function signOut() {
  await endSession();
  go(PAGES.login);
}
