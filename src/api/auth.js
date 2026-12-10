// Sesión de la persona: entrar, salir, saber quién está conectado y
// cambiar la contraseña. Las páginas y auth-guard.js usan solo estas
// funciones y no saben que existe Supabase. Al migrar a la API propia,
// solo se reescribe este archivo.
import { supabase } from '../core/supabase.js';

// Devuelve { user: { id, email }, profile } de la persona conectada,
// o null si no hay sesión válida o si la cuenta está desactivada.
export async function getCurrentAccount() {
  // getUser() confirma la sesión con el servidor de Supabase.
  // getSession() solo lee el navegador y aceptaría una sesión vencida o revocada.
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) return null;

  // RLS solo deja leer profiles a cuentas activas (is_staff()):
  // una cuenta desactivada recibe 0 filas, sin error.
  const { data: profile } = await supabase
    .from('profiles')
    .select('id, full_name, role, is_active, must_change_password')
    .eq('id', user.id)
    .maybeSingle();

  if (!profile || !profile.is_active) return null;
  return { user: { id: user.id, email: user.email }, profile };
}

// Mensajes de Supabase traducidos. Se compara por código, no por texto,
// porque el texto en inglés puede cambiar entre versiones.
function signInErrorText(error) {
  if (error.code === 'invalid_credentials') return 'El correo o la contraseña no son correctos.';
  if (error.code === 'over_request_rate_limit' || error.status === 429) {
    return 'Demasiados intentos seguidos. Espere unos minutos y vuelva a intentarlo.';
  }
  if (error.code === 'user_banned')
    return 'Esta cuenta está bloqueada. Consulte con la persona administradora.';
  if (error.name === 'AuthRetryableFetchError')
    return 'No hay conexión con el servidor. Revise su internet.';
  return 'No se pudo iniciar sesión. Inténtelo de nuevo.';
}

// Si falla, lanza un Error con el mensaje en español listo para mostrar.
export async function signIn(email, password) {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new Error(signInErrorText(error));
}

// localOnly = true cierra la sesión solo en este navegador, sin avisar
// al servidor (se usa cuando la cuenta ya no está activa).
export async function signOut({ localOnly = false } = {}) {
  if (localOnly) {
    await supabase.auth.signOut({ scope: 'local' });
  } else {
    await supabase.auth.signOut();
  }
}

// Igual que signInErrorText(): se compara por código, no por texto.
function changePasswordErrorText(error) {
  if (error.code === 'same_password')
    return 'La contraseña nueva debe ser distinta de la anterior.';
  if (error.code === 'weak_password')
    return 'La contraseña es muy débil. Use una más larga, con letras y números.';
  if (error.code === 'reauthentication_needed')
    return 'Por seguridad, cierre sesión, vuelva a entrar y cambie la contraseña.';
  if (error.name === 'AuthRetryableFetchError')
    return 'No hay conexión con el servidor. Revise su internet.';
  return 'No se pudo cambiar la contraseña. Inténtelo de nuevo.';
}

// Supabase Auth guarda la contraseña nueva (con hash; nunca la vemos).
// Si falla, lanza un Error con el mensaje en español listo para mostrar.
export async function changePassword(password) {
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw new Error(changePasswordErrorText(error));
}

// Marca el perfil para no volver a pedir el cambio de contraseña.
export async function markPasswordChanged() {
  const { error } = await supabase.rpc('mark_password_changed');
  if (error) throw new Error(error.message);
}
