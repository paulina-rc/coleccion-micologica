// app/cambiar-contrasena.html
// Se usa en dos casos:
//  1. Primer ingreso: la cuenta tiene must_change_password = true
//     (la contraseña temporal la puso la persona administradora).
//  2. Cambio voluntario, desde el menú de la cuenta.
import { requireSession, signOut } from '../core/auth-guard.js';
import { changePassword, markPasswordChanged } from '../api/auth.js';
import { PAGES, go, url } from '../core/paths.js';
import { showMessage, hideMessage } from '../core/messages.js';
import { addPasswordToggle } from '../forms/password-toggle.js';

// Debe coincidir con la regla de POST /auth/password
// (backend/src/Routes/auth.php). Esa es la validación real (en el
// servidor); esta solo avisa antes de enviar.
const MIN_LENGTH = 10;

const { user, profile } = await requireSession({ passwordPage: true });
const firstLogin = profile.must_change_password;

const form = document.querySelector('#password-form');
const message = document.querySelector('#form-message');
const button = form.querySelector('button[type="submit"]');
const secondary = document.querySelector('#secondary-link');

addPasswordToggle(form.password);
addPasswordToggle(form.confirm);

form.email.value = user.email;
document.querySelector('#password-hint').textContent =
  `Mínimo ${MIN_LENGTH} caracteres, con letras y números.`;

if (firstLogin) {
  document.querySelector('#intro').textContent =
    'Es su primer ingreso. Cambie la contraseña temporal por una que solo usted conozca.';
  // Si no la quiere cambiar ahora, la única salida es cerrar sesión.
  secondary.textContent = 'Cerrar sesión';
  secondary.addEventListener('click', (event) => {
    event.preventDefault();
    signOut();
  });
} else {
  document.querySelector('#intro').textContent = 'Escriba su nueva contraseña.';
  secondary.textContent = 'Volver';
  secondary.href = url(PAGES.home);
}

function validate(password, confirm) {
  if (password.length < MIN_LENGTH)
    return `La contraseña debe tener al menos ${MIN_LENGTH} caracteres.`;
  if (!/[a-zA-Z]/.test(password) || !/\d/.test(password))
    return 'La contraseña debe tener letras y números.';
  if (password !== confirm) return 'Las dos contraseñas no coinciden.';
  return null;
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  hideMessage(message);

  const password = form.password.value;
  const problem = validate(password, form.confirm.value);
  if (problem) {
    showMessage(message, problem);
    return;
  }

  button.disabled = true;
  button.textContent = 'Guardando…';

  // 1. Se guarda la contraseña nueva (con hash; nunca la vemos).
  //    changePassword() lanza el error ya traducido al español.
  try {
    await changePassword(password);
  } catch (err) {
    showMessage(message, err.message);
    button.disabled = false;
    button.textContent = 'Guardar contraseña';
    return;
  }

  // 2. Se marca el perfil para no volver a pedir el cambio.
  //    Va después del paso 1: si este falla, lo peor que pasa es que
  //    se le vuelva a pedir el cambio, nunca que quede sin cambiarla.
  if (firstLogin) {
    try {
      await markPasswordChanged();
    } catch {
      // Mensaje propio en vez de err.message: la contraseña sí cambió.
      showMessage(
        message,
        'La contraseña se cambió, pero no se pudo actualizar su perfil. Recargue la página.'
      );
      button.disabled = false;
      button.textContent = 'Guardar contraseña';
      return;
    }
  }

  go(PAGES.home);
});
