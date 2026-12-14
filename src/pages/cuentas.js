// app/cuentas.html
// Gestión de cuentas, solo para administración: crear, cambiar el rol,
// activar o desactivar y reiniciar la contraseña.
//
// Las reglas (nadie se quita la administración, siempre queda una cuenta
// admin activa) las decide la API. Aquí solo se evita ofrecer lo que va a
// rechazar.
//
// Todo dato de una cuenta entra con textContent: un nombre escrito con "<"
// nunca se interpreta como HTML.
import '../css/accounts.css';
import { requireSession, isAdmin } from '../core/auth-guard.js';
import { renderHeader } from '../core/layout.js';
import { showMessage, hideMessage, setFieldError } from '../core/messages.js';
import { formatDate } from '../core/labels.js';
import { listUsers, createUser, updateUser, resetUserPassword } from '../api/users.js';

const ROLES = { professor: 'Profesor', admin: 'Administración' };
const COLUMNS = ['Nombre', 'Correo', 'Rol', 'Estado', 'Último ingreso', 'Acciones'];

const { user: currentUser, profile } = await requireSession();
renderHeader(profile, 'cuentas');

const message = document.querySelector('#accounts-message');
const newButton = document.querySelector('#new-account');
const formCard = document.querySelector('#account-card');
const form = document.querySelector('#account-form');
const submitButton = form.querySelector('button[type="submit"]');
const list = document.querySelector('#accounts-list');

const passwordCard = document.querySelector('#password-card');
const passwordValue = document.querySelector('#password-value');
const passwordCopied = document.querySelector('#password-copied');

let accounts = [];

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

// full_name puede estar vacío en la base.
function accountName(account) {
  return account.full_name || account.email;
}

// "2026-12-11T02:30:00Z" es todavía 10 de diciembre en Costa Rica:
// formatDate() espera solo el día, y tiene que ser el de aquí.
// 'sv-SE' es el idioma que escribe las fechas como YYYY-MM-DD.
function lastLogin(account) {
  if (!account.last_login_at) return 'Nunca';
  const day = new Date(account.last_login_at).toLocaleDateString('sv-SE', {
    timeZone: 'America/Costa_Rica',
  });
  return formatDate(day);
}

// ---------- Contraseña temporal ----------

function showPassword(account, password) {
  document.querySelector('#password-email').textContent = account.email;
  passwordValue.textContent = password;
  passwordCopied.textContent = '';
  passwordCard.hidden = false;
  passwordCard.focus();
}

document.querySelector('#password-copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(passwordValue.textContent);
    passwordCopied.textContent = 'Contraseña copiada.';
  } catch {
    // Sin HTTPS o sin permiso no hay portapapeles: se deja el texto
    // seleccionado para copiarlo a mano.
    window.getSelection().selectAllChildren(passwordValue);
    passwordCopied.textContent = 'No se pudo copiar. El texto quedó seleccionado: cópielo a mano.';
  }
});

document.querySelector('#password-done').addEventListener('click', () => {
  // Se borra de la página, no solo se oculta.
  passwordValue.textContent = '';
  passwordCopied.textContent = '';
  passwordCard.hidden = true;
  newButton.focus();
});

// ---------- Lista ----------

// Una acción de la fila: bloquea sus controles mientras la API responde y
// vuelve a dibujar la fila con el resultado. Si falla también se redibuja:
// así el rol elegido vuelve al que de verdad tiene la cuenta.
// action() devuelve la cuenta actualizada.
async function runAction(row, account, control, action, successText) {
  hideMessage(message);
  for (const node of row.querySelectorAll('button, select')) node.disabled = true;

  let updated = account;
  try {
    updated = await action();
    showMessage(message, successText, 'success');
  } catch (err) {
    showMessage(message, err.message);
  }
  accounts = accounts.map((item) => (item.id === account.id ? updated : item));

  const newRow = accountRow(updated);
  row.replaceWith(newRow);
  // El control que tenía el foco se reemplazó: sin esto, quien usa teclado
  // volvería al inicio de la página. Solo si nadie tomó el foco mientras
  // tanto (el recuadro de la contraseña, u otro campo).
  if (document.activeElement === document.body) {
    newRow.querySelector(`[data-control="${control}"]`).focus();
  }
}

function roleSelect(account, isOwn) {
  const select = el('select', 'account-role');
  select.dataset.control = 'role';
  select.setAttribute('aria-label', `Rol de ${accountName(account)}`);
  for (const [value, label] of Object.entries(ROLES)) {
    select.append(new Option(label, value, false, value === account.role));
  }
  select.disabled = isOwn;
  select.addEventListener('change', () => {
    const role = select.value;
    runAction(
      select.closest('tr'),
      account,
      'role',
      () => updateUser(account.id, { role }),
      `${accountName(account)} ahora tiene el rol ${ROLES[role]}.`
    );
  });
  return select;
}

function actionButton(control, label, account, isOwn, onClick) {
  const button = el('button', 'btn btn--outline', label);
  button.type = 'button';
  button.dataset.control = control;
  // Con el nombre: en la lista de botones del lector de pantalla, diez
  // "Desactivar" iguales no dicen de quién son.
  button.setAttribute('aria-label', `${label}: ${accountName(account)}`);
  button.disabled = isOwn;
  button.addEventListener('click', () => onClick(button.closest('tr')));
  return button;
}

function activeButton(account, isOwn) {
  const name = accountName(account);
  const label = account.is_active ? 'Desactivar' : 'Activar';
  return actionButton('active', label, account, isOwn, (row) => {
    const question = `¿Desactivar la cuenta de ${name}? No podrá entrar hasta que se active de nuevo.`;
    if (account.is_active && !confirm(question)) return;
    runAction(
      row,
      account,
      'active',
      () => updateUser(account.id, { is_active: !account.is_active }),
      `La cuenta de ${name} quedó ${account.is_active ? 'desactivada' : 'activa'}.`
    );
  });
}

function resetButton(account, isOwn) {
  const name = accountName(account);
  return actionButton('reset', 'Reiniciar contraseña', account, isOwn, (row) => {
    const question = `¿Reiniciar la contraseña de ${name}? La actual deja de servir y tendrá que entrar con una temporal.`;
    if (!confirm(question)) return;
    runAction(
      row,
      account,
      'reset',
      async () => {
        showPassword(account, await resetUserPassword(account.id));
        return { ...account, must_change_password: true };
      },
      `Se reinició la contraseña de ${name}.`
    );
  });
}

// role="row" y role="cell" repiten lo que <tr> y <td> ya dicen: en celular
// el CSS los muestra como tarjetas (display: block) y, sin el rol escrito,
// el lector de pantalla dejaría de leerlos como tabla.
function accountRow(account) {
  const isOwn = account.id === currentUser.id;
  const row = el('tr', account.is_active ? '' : 'is-inactive');
  row.setAttribute('role', 'row');

  const name = el('div', 'account-name', accountName(account));
  if (isOwn) name.append(el('span', 'account-own', 'Su cuenta'));

  const status = el('div', 'account-tags');
  status.append(
    account.is_active
      ? el('span', 'account-tag account-tag--active', 'Activa')
      : el('span', 'account-tag', 'Desactivada')
  );
  if (account.must_change_password) {
    status.append(el('span', 'account-tag account-tag--temporary', 'Contraseña temporal'));
  }

  const actions = el('div', 'account-actions');
  actions.append(activeButton(account, isOwn), resetButton(account, isOwn));

  // En el mismo orden que COLUMNS.
  const contents = [
    name,
    el('span', '', account.email),
    roleSelect(account, isOwn),
    status,
    el('span', '', lastLogin(account)),
    actions,
  ];
  contents.forEach((content, index) => {
    const cell = el('td');
    cell.setAttribute('role', 'cell');
    // En celular no se ven los encabezados: el CSS pone este nombre al lado.
    cell.dataset.label = COLUMNS[index];
    cell.append(content);
    row.append(cell);
  });
  return row;
}

function renderAccounts() {
  const headRow = el('tr');
  headRow.setAttribute('role', 'row');
  for (const label of COLUMNS) {
    const cell = el('th', '', label);
    cell.scope = 'col';
    cell.setAttribute('role', 'columnheader');
    headRow.append(cell);
  }
  const head = el('thead');
  head.setAttribute('role', 'rowgroup');
  head.append(headRow);

  const body = el('tbody');
  body.setAttribute('role', 'rowgroup');
  body.append(...accounts.map(accountRow));

  const table = el('table', 'accounts-table');
  table.setAttribute('role', 'table');
  table.setAttribute('aria-label', 'Cuentas del sistema');
  table.append(head, body);
  list.replaceChildren(table);
}

async function loadAccounts() {
  try {
    accounts = await listUsers();
    renderAccounts();
  } catch (err) {
    showMessage(message, err.message);
  }
}

// ---------- Nueva cuenta ----------

function clearFieldErrors() {
  for (const input of [form.email, form.full_name, form.role]) setFieldError(input, '');
}

function toggleForm(open) {
  formCard.hidden = !open;
  newButton.setAttribute('aria-expanded', String(open));
  form.reset();
  clearFieldErrors();
  (open ? form.email : newButton).focus();
}

newButton.addEventListener('click', () => {
  // Si ya estaba abierto, no se borra lo que se lleva escrito.
  if (formCard.hidden) toggleForm(true);
  else form.email.focus();
});
document.querySelector('#account-cancel').addEventListener('click', () => toggleForm(false));

// Solo avisa antes de enviar; la validación real la hace la API.
function checkForm() {
  if (!form.email.value.trim()) setFieldError(form.email, 'Escriba el correo.');
  else if (!form.email.validity.valid) setFieldError(form.email, 'El correo no es válido.');
  if (!form.full_name.value.trim()) setFieldError(form.full_name, 'Escriba el nombre completo.');

  const invalid = form.querySelector('[aria-invalid="true"]');
  invalid?.focus();
  return !invalid;
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  hideMessage(message);
  clearFieldErrors();
  if (!checkForm()) return;

  submitButton.disabled = true;
  submitButton.textContent = 'Guardando…';
  try {
    const { user, temporary_password } = await createUser({
      email: form.email.value,
      full_name: form.full_name.value,
      role: form.role.value,
    });
    toggleForm(false);
    showMessage(message, `Se creó la cuenta de ${accountName(user)}.`, 'success');
    // Antes de volver a cargar la lista: si eso fallara, la contraseña ya
    // está a la vista y no se pierde.
    showPassword(user, temporary_password);
    // Se pide la lista completa para que la cuenta salga en su lugar.
    await loadAccounts();
  } catch (err) {
    const input = err.field && form.elements[err.field];
    if (input) {
      setFieldError(input, err.message);
      input.focus();
    } else {
      showMessage(message, err.message);
    }
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = 'Crear cuenta';
  }
});

// ---------- Inicio ----------

if (isAdmin(profile)) {
  newButton.hidden = false;
  await loadAccounts();
} else {
  document.querySelector('#accounts-denied').hidden = false;
}
