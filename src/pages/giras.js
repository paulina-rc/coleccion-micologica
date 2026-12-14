// app/giras.html
// Giras y sitios: ver, crear y editar. Las giras las edita todo el
// personal; los sitios, solo la administración. Los permisos y las reglas
// los decide la API (docs/api.md, "Giras y sitios"); aquí solo se evita
// ofrecer lo que va a rechazar.
//
// Las dos partes funcionan igual (una tabla y un formulario que sirve para
// crear y editar), así que comparten renderTable() y createEditor().
//
// Todo dato entra con textContent: un nombre escrito con "<" nunca se
// interpreta como HTML.
import '../css/trips-sites.css';
import { requireSession, isAdmin } from '../core/auth-guard.js';
import { renderHeader } from '../core/layout.js';
import { showMessage, hideMessage, setFieldError } from '../core/messages.js';
import { formatDate } from '../core/labels.js';
import { url, PAGES } from '../core/paths.js';
import { datePicker } from '../forms/pickers.js';
import { parseDecimal, coordinateErrors } from '../location/coordinates.js';
import { listTrips, saveTrip, listSites, saveSite } from '../api/catalogs.js';

const { profile } = await requireSession();
renderHeader(profile, 'giras');

const message = document.querySelector('#records-message');
const canEditSites = isAdmin(profile);

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

// ---------- Tablas ----------

// columns: [{ label, content: (record) => nodo o texto, className }]
// role="…" repite lo que <table> ya dice: en celular el CSS muestra las
// filas como tarjetas (display: block) y, sin el rol escrito, el lector de
// pantalla dejaría de leerlas como tabla.
function renderTable(label, columns, records) {
  const row = (cells) => {
    const tr = el('tr');
    tr.setAttribute('role', 'row');
    tr.append(...cells);
    return tr;
  };
  const group = (tag, rows) => {
    const node = el(tag);
    node.setAttribute('role', 'rowgroup');
    node.append(...rows);
    return node;
  };

  const headCells = columns.map((column) => {
    const cell = el('th', column.className, column.label);
    cell.scope = 'col';
    cell.setAttribute('role', 'columnheader');
    return cell;
  });
  const bodyRows = records.map((record) =>
    row(
      columns.map((column) => {
        const cell = el('td', column.className);
        cell.setAttribute('role', 'cell');
        // En celular no se ven los encabezados: el CSS pone este nombre al lado.
        cell.dataset.label = column.label;
        cell.append(column.content(record) || '—');
        return cell;
      })
    )
  );

  const table = el('table', 'records-table');
  table.setAttribute('role', 'table');
  table.setAttribute('aria-label', label);
  table.append(group('thead', [row(headCells)]), group('tbody', bodyRows));
  return table;
}

// Enlace al listado de recolectas ya filtrado. param: 'gira' o 'sitio'.
function specimensLink(param, record, name) {
  const count = record.specimen_count;
  if (count === 0) return '0'; // el listado filtrado saldría vacío
  const link = el('a', 'records-count', String(count));
  link.href = url(PAGES.home, { [param]: record.id });
  link.setAttribute(
    'aria-label',
    `${count === 1 ? '1 recolecta' : `${count} recolectas`}: ${name}`
  );
  return link;
}

function editButton(record, name, onClick) {
  const button = el('button', 'btn btn--outline', 'Editar');
  button.type = 'button';
  button.dataset.edit = record.id;
  // Con el nombre: diez "Editar" iguales no dicen de cuál son.
  button.setAttribute('aria-label', `Editar: ${name}`);
  button.addEventListener('click', onClick);
  return button;
}

// Muestra la lista, el texto de lista vacía o el error. El error va en el
// lugar de la tabla: así no tapa el aviso de que algo sí se guardó, y cada
// lista dice el suyo.
async function showList(container, load, render, emptyText) {
  try {
    const records = await load();
    container.replaceChildren(
      records.length ? render(records) : el('p', 'records-empty', emptyText)
    );
  } catch (err) {
    container.replaceChildren(el('p', 'alert alert--error', err.message));
  }
}

// ---------- Formulario para crear y editar ----------

// prefix: 'trip' o 'site', como en los id de la página.
// texts: { create, edit } títulos; created y updated reciben el nombre.
// read(): los datos para la API. check(data): marca los campos con error.
// save(id, data): guarda y devuelve el registro. reload(): vuelve a pedir la lista.
// Devuelve open(record); con null es uno nuevo.
function createEditor({ prefix, list, texts, read, check, save, nameOf, reload }) {
  const card = document.querySelector(`#${prefix}-card`);
  const title = document.querySelector(`#${prefix}-form-title`);
  const form = document.querySelector(`#${prefix}-form`);
  const newButton = document.querySelector(`#new-${prefix}`);
  const submitButton = form.querySelector('button[type="submit"]');
  const submitText = submitButton.textContent;
  let currentId = null; // null: se está creando
  let saved = ''; // lo que tenía el formulario al abrirse
  let saving = false;

  const snapshot = () => JSON.stringify([...new FormData(form)]);
  // Con flatpickr, el campo que se ve no es el que tiene el valor.
  const visibleInput = (input) => input._flatpickr?.altInput ?? input;

  function clearErrors() {
    for (const input of form.querySelectorAll('[aria-invalid="true"]')) setFieldError(input, '');
  }

  function fill(record) {
    for (const input of form.elements) {
      if (!input.name) continue;
      const value = record?.[input.name] ?? '';
      if (input.type === 'checkbox') input.checked = Boolean(value);
      else if (!input._flatpickr) input.value = value;
      else if (value) input._flatpickr.setDate(value, false);
      else input._flatpickr.clear(false);
    }
  }

  function open(record) {
    if (saving) return;
    const id = record?.id ?? null;
    const changed = !card.hidden && snapshot() !== saved;
    // Si ya estaba abierto en el mismo, no se borra lo que se lleva escrito.
    if (card.hidden || id !== currentId) {
      if (changed && !confirm('Hay cambios sin guardar en el formulario. ¿Descartarlos?')) return;
      currentId = id;
      title.textContent = record ? texts.edit : texts.create;
      clearErrors();
      fill(record);
      saved = snapshot();
    }
    card.hidden = false;
    newButton.setAttribute('aria-expanded', 'true');
    // El botón "Editar" puede estar lejos: se muestra el formulario desde su título.
    card.scrollIntoView({ block: 'start' });
    form.elements.name.focus({ preventScroll: true });
  }

  function close() {
    card.hidden = true;
    newButton.setAttribute('aria-expanded', 'false');
    newButton.focus();
  }

  // Devuelve el foco a la fila que se editó, si sigue donde close() lo dejó.
  function focusRow(id) {
    if (document.activeElement !== newButton) return;
    list.querySelector(`[data-edit="${id}"]`)?.focus();
  }

  newButton.addEventListener('click', () => open(null));
  form.querySelector('[data-cancel]').addEventListener('click', () => {
    if (saving) return;
    const id = currentId;
    close();
    if (id !== null) focusRow(id);
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (saving) return;
    hideMessage(message);
    clearErrors();
    // Solo avisa antes de enviar; la validación real la hace la API.
    const data = read(form.elements);
    check(data, (field, text) => setFieldError(visibleInput(form.elements[field]), text));
    const invalid = form.querySelector('[aria-invalid="true"]');
    if (invalid) {
      invalid.focus();
      return;
    }

    const id = currentId;
    saving = true;
    submitButton.disabled = true;
    submitButton.textContent = 'Guardando…';
    try {
      const record = await save(id, data);
      close();
      showMessage(
        message,
        (id === null ? texts.created : texts.updated)(nameOf(record)),
        'success'
      );
      // La lista completa: el registro sale en su lugar según el orden.
      await reload();
      if (id !== null) focusRow(id);
    } catch (err) {
      const input = err.field && form.elements[err.field];
      if (input) {
        setFieldError(visibleInput(input), err.message);
        visibleInput(input).focus();
      } else {
        showMessage(message, err.message);
      }
    } finally {
      saving = false;
      submitButton.disabled = false;
      submitButton.textContent = submitText;
    }
  });

  return open;
}

// ---------- Giras ----------

const tripsList = document.querySelector('#trips-list');
const tripFields = document.querySelector('#trip-form').elements;

// La base permite una gira sin nombre: se muestra como en las recolectas.
const tripName = (trip) => trip.name || `Gira del ${formatDate(trip.started_on)}`;

// Una gira de un solo día muestra una sola fecha.
function tripDates({ started_on, ended_on }) {
  if (!ended_on || ended_on === started_on) return formatDate(started_on);
  return `${formatDate(started_on)} – ${formatDate(ended_on)}`;
}

const TRIP_COLUMNS = [
  { label: 'Nombre', content: tripName, className: 'records-table__name' },
  { label: 'Fechas', content: tripDates },
  { label: 'Permiso SINAC', content: (trip) => trip.sinac_permit },
  { label: 'Recolectas', content: (trip) => specimensLink('gira', trip, tripName(trip)) },
  {
    label: 'Acciones',
    content: (trip) => editButton(trip, tripName(trip), () => openTrip(trip)),
    className: 'records-table__actions',
  },
];

const loadTrips = () =>
  showList(
    tripsList,
    listTrips,
    (trips) => renderTable('Giras', TRIP_COLUMNS, trips),
    'Todavía no hay giras registradas. Agregue la primera con "+ Nueva gira".'
  );

for (const input of [tripFields.started_on, tripFields.ended_on]) {
  const picker = datePicker(input, { onChange: () => setFieldError(picker.altInput, '') });
}
document.querySelector('#clear-ended-on').addEventListener('click', () => {
  tripFields.ended_on._flatpickr.clear();
});

const openTrip = createEditor({
  prefix: 'trip',
  list: tripsList,
  texts: {
    create: 'Nueva gira',
    edit: 'Editar gira',
    created: (name) => `Se creó la gira "${name}".`,
    updated: (name) => `Se guardaron los cambios de la gira "${name}".`,
  },
  nameOf: tripName,
  read: (fields) => ({
    name: fields.name.value,
    started_on: fields.started_on.value,
    ended_on: fields.ended_on.value,
    sinac_permit: fields.sinac_permit.value,
    notes: fields.notes.value,
  }),
  check({ started_on, ended_on }, fail) {
    if (!started_on) fail('started_on', 'Escriba la fecha de inicio.');
    // "AAAA-MM-DD": como texto se ordenan igual que como fechas.
    else if (ended_on && ended_on < started_on) {
      fail('ended_on', 'La fecha de fin no puede ser anterior a la fecha de inicio.');
    }
  },
  save: saveTrip,
  reload: loadTrips,
});

// ---------- Sitios ----------

const sitesList = document.querySelector('#sites-list');

const SITE_COLUMNS = [
  { label: 'Nombre', content: (site) => site.name, className: 'records-table__name' },
  { label: 'Provincia', content: (site) => site.province },
  { label: 'Cantón', content: (site) => site.canton },
  { label: 'Crédito público', content: (site) => (site.allows_public_credit ? 'Sí' : 'No') },
  { label: 'Recolectas', content: (site) => specimensLink('sitio', site, site.name) },
];

const loadSites = () =>
  showList(
    sitesList,
    listSites,
    (sites) => renderTable('Sitios', SITE_COLUMNS, sites),
    canEditSites
      ? 'Todavía no hay sitios registrados. Agregue el primero con "+ Nuevo sitio".'
      : 'Todavía no hay sitios registrados.'
  );

if (canEditSites) {
  const openSite = createEditor({
    prefix: 'site',
    list: sitesList,
    texts: {
      create: 'Nuevo sitio',
      edit: 'Editar sitio',
      created: (name) => `Se creó el sitio "${name}".`,
      updated: (name) => `Se guardaron los cambios del sitio "${name}".`,
    },
    nameOf: (site) => site.name,
    read: (fields) => ({
      name: fields.name.value,
      province: fields.province.value,
      canton: fields.canton.value,
      district: fields.district.value,
      latitude: parseDecimal(fields.latitude.value),
      longitude: parseDecimal(fields.longitude.value),
      // checked, no value: la API exige true o false siempre.
      allows_public_credit: fields.allows_public_credit.checked,
      notes: fields.notes.value,
    }),
    check({ name, latitude, longitude }, fail) {
      if (!name.trim()) fail('name', 'Escriba el nombre del sitio.');
      // Las mismas reglas del formulario de recolecta (dentro de Costa Rica).
      for (const [field, text] of Object.entries(coordinateErrors(latitude, longitude))) {
        if (text) fail(field, text);
      }
    },
    save: saveSite,
    reload: loadSites,
  });
  SITE_COLUMNS.push({
    label: 'Acciones',
    content: (site) => editButton(site, site.name, () => openSite(site)),
    className: 'records-table__actions',
  });
  document.querySelector('#new-site').hidden = false;
} else {
  document.querySelector('#sites-denied').hidden = false;
}

// ---------- Inicio ----------

await Promise.all([loadTrips(), loadSites()]);
