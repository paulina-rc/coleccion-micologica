// app/importar.html
// Importación del Excel del equipo, solo para administración.
// 1. Se elige el archivo y se lee en el navegador (nada sale todavía).
// 2. parse-row.js limpia cada fila y sites-and-trips.js resuelve sitios,
//    giras y el resumen.
// 3. Vista previa: resumen, advertencias y tabla. Las recolectas que ya
//    existen se marcan y no se mandan.
// 4. Con la casilla "Revisé la vista previa" se importan todas juntas con
//    la API, que vuelve a validar y guarda en una sola transacción. Otra
//    casilla, desmarcada, decide si quedan publicadas.
//
// Todo dato del Excel entra con textContent: una celda escrita con "<"
// nunca se interpreta como HTML.
import '../css/import.css';
import { requireSession, isAdmin } from '../core/auth-guard.js';
import { renderHeader } from '../core/layout.js';
import { PAGES, url } from '../core/paths.js';
import { showMessage, hideMessage } from '../core/messages.js';
import { IDENTIFICATION_STATUS, formatDate } from '../core/labels.js';
import { mapHeaders, parseRow } from '../import/parse-row.js';
import { prepareImport } from '../import/sites-and-trips.js';
import { getExistingCodes, importSpecimens } from '../api/import.js';

const { profile } = await requireSession();
renderHeader(profile, 'importar');

const denied = document.querySelector('#import-denied');
const fileCard = document.querySelector('#import-file-card');
const fileInput = document.querySelector('#import-file');
const message = document.querySelector('#import-message');
const preview = document.querySelector('#import-preview');

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null && text !== '') node.textContent = text;
  return node;
}

function card(title, ...children) {
  const section = el('section', 'card');
  section.append(el('h2', 'card__title', title), ...children);
  return section;
}

// "1 recolecta" / "3 recolectas"
function plural(count, one, many) {
  return `${count} ${count === 1 ? one : many}`;
}

// ---------- Leer el Excel ----------

// La primera hoja que tiene todos los encabezados. El Excel del equipo
// trae antes una hoja "Indicaciones": por eso no se toma la primera.
// Si ninguna sirve, se informa la que estuvo más cerca.
function findSheet(XLSX, workbook) {
  let closest = null;
  for (const name of workbook.SheetNames) {
    const cells = XLSX.utils.sheet_to_json(workbook.Sheets[name], {
      header: 1,
      raw: true,
      defval: null,
    });
    if (!cells.length) continue;
    const { columns, missing } = mapHeaders(cells[0]);
    if (!missing.length) return { cells, columns };
    if (!closest || missing.length < closest.missing.length) closest = { name, missing };
  }
  return { closest };
}

async function readFile(file) {
  // xlsx pesa mucho: se descarga solo cuando se elige un archivo, así no
  // frena la carga de la página.
  const XLSX = await import('xlsx');
  const workbook = XLSX.read(await file.arrayBuffer());
  return findSheet(XLSX, workbook);
}

// ---------- Vista previa ----------

function statsList(items) {
  const list = el('dl', 'import-stats');
  for (const [label, value] of items) {
    const item = el('div', 'import-stat');
    item.append(el('dt', '', label), el('dd', '', String(value)));
    list.append(item);
  }
  return list;
}

function group(title, items) {
  const wrap = el('div', 'import-group');
  const list = el('ul', 'import-list');
  list.append(...items);
  wrap.append(el('h3', 'import-group__title', title), list);
  return wrap;
}

function listItem(text, count, ...extra) {
  const item = el('li');
  item.append(el('span', '', text), ...extra);
  if (count !== undefined) item.append(el('span', 'import-list__count', String(count)));
  return item;
}

function summaryCard(prepared, newCount, existingCount) {
  const { omitted, discarded, summary } = prepared;

  const stats = statsList([
    ['Recolectas a importar', newCount],
    ['Ya existen (se omiten)', existingCount],
    ['Filas M (se omiten)', omitted.field_code],
    ['Filas vacías', omitted.empty],
    ['Códigos inválidos', omitted.invalid],
    ['Muestras descartadas', discarded.length],
  ]);

  // Sitios, giras, personas y taxones de todo el archivo: las giras se
  // deciden con todas las filas de cada fecha, también las que ya existen.
  const sites = summary.sites.map(({ name, count, known }) =>
    listItem(name, count, ...(known ? [] : [el('span', 'import-tag', 'Sitio nuevo')]))
  );
  const trips = summary.trips.map(({ date, count }) => listItem(formatDate(date), count));
  const loose = summary.loose.map(({ code, date }) =>
    listItem(`${code} · ${date ? formatDate(date) : 'sin fecha'}`)
  );
  const people = summary.people.map((name) => listItem(name));
  const taxa = summary.taxa.map(({ name, count }) => {
    const item = el('li');
    item.append(
      el('span', 'import-science', name),
      el('span', 'import-list__count', String(count))
    );
    return item;
  });

  const groups = el('div', 'import-groups');
  groups.append(
    group(`Sitios (${sites.length})`, sites),
    group(`Giras (${trips.length})`, trips),
    group(`Colectas sueltas (${loose.length})`, loose),
    group(`Personas (${people.length})`, people),
    group(`Taxones (${taxa.length})`, taxa)
  );
  // Con su motivo: no es un error del archivo, pero se tiene que ver que no entran.
  if (discarded.length) {
    const items = discarded.map(({ code, reason }) => listItem(`${code} · ${reason}`));
    groups.append(group(`Se omiten (${items.length})`, items));
  }

  return card('Resumen', stats, groups);
}

// Códigos que se ven en la línea de cada advertencia; el resto va plegado.
const VISIBLE_CODES = 3;

// [{ text, codes }] de la advertencia más repetida a la menos repetida.
function groupWarnings(warnings) {
  const byText = new Map();
  for (const { code, message: text } of warnings) {
    if (!byText.has(text)) byText.set(text, new Set());
    byText.get(text).add(code);
  }
  return [...byText]
    .map(([text, codes]) => ({ text, codes: [...codes] }))
    .sort((a, b) => b.codes.length - a.codes.length);
}

// El mismo problema suele repetirse en muchas filas: una línea por problema,
// con las recolectas que lo tienen, se revisa más rápido que una por fila.
function warningsCard(warnings) {
  if (!warnings.length) return card('Advertencias', el('p', '', 'Sin advertencias.'));
  const list = el('ul', 'import-warnings');
  for (const { text, codes } of groupWarnings(warnings)) {
    const hidden = codes.length - VISIBLE_CODES;
    const visible = codes.slice(0, VISIBLE_CODES).join(', ');
    const item = el('li');
    item.append(
      `${text} (${plural(codes.length, 'recolecta', 'recolectas')}: `,
      el('span', 'import-code', visible),
      hidden > 0 ? ` … y ${hidden} más)` : ')'
    );
    if (hidden > 0) {
      const details = el('details', 'import-warnings__codes');
      details.append(
        el('summary', '', `Ver los ${codes.length} códigos`),
        el('p', 'import-code', codes.join(', '))
      );
      item.append(details);
    }
    list.append(item);
  }
  return card(`Advertencias (${warnings.length})`, list);
}

function tableCard(rows, existing, warnings) {
  const perCode = new Map();
  warnings.forEach(({ code }) => perCode.set(code, (perCode.get(code) ?? 0) + 1));

  const table = el('table', 'import-table');
  const head = el('tr');
  for (const title of [
    'Código',
    'Fecha',
    'Sitio',
    'Localidad',
    'Identificación original',
    'Estado',
    'Advertencias',
  ]) {
    const th = el('th', '', title);
    th.scope = 'col';
    head.append(th);
  }
  const thead = el('thead');
  thead.append(head);

  const tbody = el('tbody');
  for (const row of rows) {
    const isExisting = existing.has(row.code);
    const tr = el('tr', isExisting ? 'is-existing' : '');
    const cells = [
      row.code,
      formatDate(row.collected_on),
      row.site_name ?? '',
      row.locality ?? '',
      row.identification_text ?? '',
      isExisting ? 'Ya existe' : IDENTIFICATION_STATUS[row.identification_status],
      String(perCode.get(row.code) ?? 0),
    ];
    tr.append(...cells.map((text) => el('td', '', text)));
    tbody.append(tr);
  }
  table.append(thead, tbody);

  const wrap = el('div', 'import-table-wrap');
  wrap.append(table);
  return card('Recolectas del archivo', wrap);
}

// ---------- Confirmar e importar ----------

function confirmCard(file, toImport, existingCodes) {
  if (!toImport.length) {
    return el(
      'p',
      'alert alert--info',
      'Todas las recolectas del archivo ya existen: no hay nada que importar.'
    );
  }

  const label = `Importar ${plural(toImport.length, 'recolecta', 'recolectas')}`;
  const check = el('input');
  check.type = 'checkbox';
  const checkLabel = el('label', 'import-confirm__check');
  checkLabel.append(check, 'Revisé la vista previa');

  // Desmarcada: publicar es una decisión aparte, porque cualquiera con el
  // QR podrá ver esas fichas.
  const publish = el('input');
  publish.type = 'checkbox';
  const publishLabel = el('label', 'import-confirm__check');
  publishLabel.append(
    publish,
    'Marcar como publicadas (se verán en el catálogo público y en sus fichas QR)'
  );

  const button = el('button', 'btn btn--yellow', label);
  button.type = 'button';
  button.disabled = true;
  check.addEventListener('change', () => (button.disabled = !check.checked));

  const row = el('div', 'import-confirm');
  row.append(checkLabel, publishLabel, button);
  const section = card('Confirmar', row);

  button.addEventListener('click', async () => {
    button.disabled = true;
    check.disabled = true;
    publish.disabled = true;
    fileInput.disabled = true;
    button.textContent = 'Importando…';
    hideMessage(message);

    try {
      const result = await importSpecimens(file.name, toImport, {
        publish: publish.checked,
      });
      showResult(result, existingCodes, publish.checked);
      // La importación ya se hizo: sin botón, para que no se repita.
      section.remove();
    } catch (error) {
      showMessage(message, error.message);
      button.textContent = label;
      check.disabled = false;
      publish.disabled = false;
      button.disabled = !check.checked;
    } finally {
      fileInput.disabled = false;
      message.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  });

  return section;
}

// Mensaje verde con un enlace: no sirve showMessage(), que solo pone texto.
function showResult({ imported, skipped }, existingCodes, published) {
  const omitted = [...new Set([...existingCodes, ...skipped])].sort();
  const status = published ? 'Quedaron publicadas.' : 'Quedaron en investigación.';
  const lines = [
    el('p', '', `Se importaron ${plural(imported, 'recolecta', 'recolectas')}. ${status}`),
  ];
  if (omitted.length) {
    lines.push(el('p', '', `Se omitieron porque ya existían: ${omitted.join(', ')}.`));
  }
  const link = el('a', '', 'Ir a Recolectas');
  link.href = url(PAGES.home);
  const linkLine = el('p');
  linkLine.append(link);
  lines.push(linkLine);

  message.className = 'alert alert--success import-result';
  message.replaceChildren(...lines);
  message.hidden = false;
}

// ---------- Elegir archivo ----------

async function handleFile() {
  const file = fileInput.files[0];
  preview.replaceChildren();
  hideMessage(message);
  if (!file) return;

  fileInput.disabled = true;
  showMessage(message, 'Leyendo el archivo…', 'info');

  try {
    let sheet;
    try {
      sheet = await readFile(file);
    } catch (error) {
      console.error('No se pudo leer el Excel', error);
      showMessage(
        message,
        'No se pudo leer el archivo. Revise que sea el Excel del equipo (.xlsx).'
      );
      return;
    }

    if (!sheet.cells) {
      const detail = sheet.closest
        ? ` En la hoja "${sheet.closest.name}" faltan: ${sheet.closest.missing.join(', ')}.`
        : '';
      showMessage(message, `Ninguna hoja tiene los encabezados esperados.${detail}`);
      return;
    }

    const prepared = prepareImport(
      sheet.cells.slice(1).map((cells) => parseRow(cells, sheet.columns))
    );

    let existing;
    try {
      existing = await getExistingCodes(prepared.rows.map((row) => row.code));
    } catch (error) {
      console.error('No se pudo revisar qué recolectas existen', error);
      showMessage(message, 'No se pudo revisar qué recolectas ya existen. Revise su conexión.');
      return;
    }

    // Solo se mandan las nuevas. is_trip ya se decidió con todo el archivo.
    const toImport = prepared.rows.filter((row) => !existing.has(row.code));
    const existingCodes = prepared.rows
      .filter((row) => existing.has(row.code))
      .map((row) => row.code);

    hideMessage(message);
    preview.replaceChildren(
      summaryCard(prepared, toImport.length, existingCodes.length),
      warningsCard(prepared.warnings),
      tableCard(prepared.rows, existing, prepared.warnings),
      confirmCard(file, toImport, existingCodes)
    );
  } finally {
    fileInput.disabled = false;
  }
}

if (isAdmin(profile)) {
  fileCard.hidden = false;
  fileInput.addEventListener('change', handleFile);
} else {
  denied.hidden = false;
}
