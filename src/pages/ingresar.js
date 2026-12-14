// app/ingresar.html
import { signIn, signOut } from '../api/auth.js';
import { loadProfile } from '../core/auth-guard.js';
import { PAGES, go, safeNext } from '../core/paths.js';
import { showMessage, hideMessage } from '../core/messages.js';
import { addPasswordToggle } from '../forms/password-toggle.js';

const form = document.querySelector('#login-form');
const message = document.querySelector('#form-message');
const button = form.querySelector('button[type="submit"]');
const params = new URLSearchParams(window.location.search);

addPasswordToggle(form.password);

// Después de entrar se vuelve a la página que se quería abrir
// (p. ej. un enlace a una recolecta), si es una página de app/.
const next = safeNext(params.get('next'));

function goAfterLogin(profile) {
  go(profile.must_change_password ? PAGES.changePassword : next);
}

// Mensaje cuando auth-guard.js trajo a la persona aquí.
if (params.get('next')) {
  showMessage(message, 'Inicie sesión para continuar.', 'info');
}

// Si ya tiene una sesión abierta y válida, no se le pide entrar otra vez.
const current = await loadProfile();
if (current) goAfterLogin(current.profile);

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  hideMessage(message);

  const email = form.email.value.trim();
  const password = form.password.value;
  if (!email || !password) {
    showMessage(message, 'Escriba su correo y su contraseña.');
    return;
  }

  button.disabled = true;
  button.textContent = 'Entrando…';

  try {
    // signIn() lanza el error ya traducido al español.
    await signIn(email, password);
  } catch (err) {
    showMessage(message, err.message);
    button.disabled = false;
    button.textContent = 'Iniciar sesión';
    form.password.value = '';
    form.password.focus();
    return;
  }

  // La contraseña es correcta, pero la cuenta puede estar desactivada.
  const session = await loadProfile();
  if (!session) {
    await signOut({ localOnly: true });
    showMessage(message, 'Esta cuenta no está activa. Consulte con la persona administradora.');
    button.disabled = false;
    button.textContent = 'Iniciar sesión';
    return;
  }

  goAfterLogin(session.profile);
});
