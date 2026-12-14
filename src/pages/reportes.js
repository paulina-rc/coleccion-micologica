// app/reportes.html
// Reporte de recolectas para guardar en PDF. "Descargar PDF" abre la ventana
// de imprimir, que permite guardar como PDF: no hace falta ninguna librería
// (igual que la ficha pública). Lo que sale en el papel está en @media print,
// en reports.css.
//
// El PDF puede salir del equipo: no lleva localidad, coordenadas,
// propietarios ni créditos. No agregar esas columnas aquí.
import { requireSession } from '../core/auth-guard.js';
import { renderHeader } from '../core/layout.js';
import { showMessage, hideMessage, setFieldError } from '../core/messages.js';
import { formatDate, IDENTIFICATION_STATUS, PUBLICATION_STATUS } from '../core/labels.js';
import { listSpecimens } from '../api/specimens.js';
import { datePicker } from '../forms/pickers.js';
import { FIELD_FILTERS, filterOptions, matchesFields } from '../specimens/specimen-filters.js';
import { fillSpecimenName } from '../specimens/specimen-name.js';
import '../css/reports.css';

const { profile } = await requireSession();
renderHeader(profile, 'reportes');

const printButton = document.querySelector('#print');
const filters = document.querySelector('#filters');
const clearButton = document.querySelector('#clear-filters');
const message = document.querySelector('#report-message');
const report = document.querySelector('#report');
const filtersLine = document.querySelector('#report-filters');
const dateLine = document.querySelector('#report-date');
const summary = document.querySelector('#report-summary');
const tableWrap = document.querySelector('#report-table-wrap');
const rows = document.querySelector('#report-rows');

// Claves de FIELD_FILTERS, en el orden en que salen en la línea de filtros.
const fieldSelects = {
  trip: document.querySelector('#filter-trip'),
  site: document.querySelector('#filter-site'),
  order: document.querySelector('#filter-order'),
  family: document.querySelector('#filter-family'),
};
const identification = document.querySelector('#filter-identification');
const publication = document.querySelector('#filter-publication');
const selects = [...Object.values(fieldSelects), identification, publication];

const from = document.querySelector('#filter-from');
const to = document.querySelector('#filter-to');
const datePickers = [from, to].map((input) => {
  const picker = datePicker(input, { onChange: () => render() });
  // flatpickr esconde el campo original y muestra otro: la etiqueta tiene
  // que apuntar al que se ve.
  const label = document.querySelector(`label[for="${input.id}"]`);
  picker.altInput.id = `${input.id}-visible`;
  label.htmlFor = picker.altInput.id;
  return picker;
});

// Todas las recolectas, ordenadas por código.
let specimens = [];

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function fillSelect(select, allText, options) {
  select.replaceChildren(
    ...[{ value: '', text: allText }, ...options].map(({ value, text }) => {
      const option = el('option', '', text);
      option.value = value;
      return option;
    })
  );
}

// { genus: 'Hasta género' } → [{ value: 'genus', text: 'Hasta género' }]
const statusOptions = (labels) => Object.entries(labels).map(([value, text]) => ({ value, text }));

function fillSelects() {
  for (const [key, select] of Object.entries(fieldSelects)) {
    fillSelect(select, FIELD_FILTERS[key].all, filterOptions(specimens, key));
  }
  fillSelect(identification, 'Todos los estados', statusOptions(IDENTIFICATION_STATUS));
  fillSelect(publication, 'Todas', statusOptions(PUBLICATION_STATUS));
}

// Las fechas son texto "AAAA-MM-DD": compararlas como texto da el mismo
// orden. Una recolecta sin fecha no entra si hay un límite puesto, porque
// no se sabe si lo cumple.
function matchesDates({ collected_on }) {
  if (!from.value && !to.value) return true;
  if (!collected_on) return false;
  return (!from.value || collected_on >= from.value) && (!to.value || collected_on <= to.value);
}

function filteredSpecimens() {
  const fields = Object.fromEntries(
    Object.entries(fieldSelects).map(([key, select]) => [key, select.value])
  );
  return specimens.filter(
    (specimen) =>
      matchesFields(specimen, fields) &&
      (!identification.value || specimen.identification_status === identification.value) &&
      (!publication.value || specimen.publication_status === publication.value) &&
      matchesDates(specimen)
  );
}

// ["Gira: Caño Negro", "Desde: 1 oct 2026"], solo lo que está puesto. El
// nombre sale de la etiqueta del campo: el papel dice lo mismo que la pantalla.
function chosenFilters() {
  const chosen = selects
    .filter((select) => select.value)
    .map((select) => `${select.labels[0].textContent}: ${select.selectedOptions[0].textContent}`);
  if (from.value) chosen.push(`Desde: ${formatDate(from.value)}`);
  if (to.value) chosen.push(`Hasta: ${formatDate(to.value)}`);
  return chosen;
}

function summaryItem(label, value) {
  const item = el('div', 'report__figure');
  item.append(el('dt', '', label), el('dd', '', String(value)));
  return item;
}

function renderSummary(visible) {
  const count = (key, value) => visible.filter((specimen) => specimen[key] === value).length;
  summary.replaceChildren(
    summaryItem('Total', visible.length),
    summaryItem('Publicadas', count('publication_status', 'published')),
    summaryItem('En investigación', count('publication_status', 'in_research')),
    ...Object.entries(IDENTIFICATION_STATUS).map(([value, label]) =>
      summaryItem(label, count('identification_status', value))
    )
  );
}

function specimenRow(specimen) {
  const name = el('td');
  if (fillSpecimenName(name, specimen)) name.className = 'report__name--science';

  const row = el('tr');
  row.append(
    el('td', 'report__code', specimen.code),
    el('td', 'report__day', formatDate(specimen.collected_on) || '—'),
    el('td', '', specimen.trip ? FIELD_FILTERS.trip.text(specimen) : '—'),
    el('td', '', specimen.site ? FIELD_FILTERS.site.text(specimen) : '—'),
    name,
    el('td', '', IDENTIFICATION_STATUS[specimen.identification_status]),
    el('td', '', PUBLICATION_STATUS[specimen.publication_status])
  );
  return row;
}

// sv-SE escribe la fecha local como "2026-10-19", lo que espera formatDate().
function stampDate() {
  dateLine.textContent = `Generado el ${formatDate(new Date().toLocaleDateString('sv-SE'))}`;
}

function render() {
  const visible = filteredSpecimens();
  const chosen = chosenFilters();
  const wrongRange = Boolean(from.value && to.value && from.value > to.value);

  setFieldError(
    datePickers[1].altInput,
    wrongRange ? 'La fecha final no puede ser anterior a la inicial.' : ''
  );
  clearButton.hidden = !chosen.length;

  filtersLine.textContent = chosen.join(' · ') || 'Todas las recolectas';
  stampDate();
  renderSummary(visible);
  rows.replaceChildren(...visible.map(specimenRow));
  tableWrap.hidden = !visible.length;
  report.hidden = false;
  printButton.disabled = !visible.length;

  if (visible.length) hideMessage(message);
  else if (!specimens.length) {
    showMessage(message, 'Todavía no hay recolectas registradas.', 'info');
  } else {
    showMessage(
      message,
      'No hay recolectas que coincidan con los filtros. Cambie o quite alguno para generar el reporte.',
      'info'
    );
  }
}

for (const select of selects) select.addEventListener('change', render);

clearButton.addEventListener('click', () => {
  selects.forEach((select) => (select.value = ''));
  // false: sin avisar el cambio, para armar el reporte una sola vez
  datePickers.forEach((picker) => picker.clear(false));
  render();
  // El botón se esconde: sin esto el teclado pierde su lugar en la página
  selects[0].focus();
});

printButton.addEventListener('click', () => window.print());
// La página puede quedar abierta de un día para otro. beforeprint también
// cubre Ctrl+P.
window.addEventListener('beforeprint', stampDate);

async function load() {
  showMessage(message, 'Cargando las recolectas…', 'info');
  try {
    specimens = (await listSpecimens()).sort((a, b) => a.code.localeCompare(b.code));
    fillSelects();
    filters.disabled = !specimens.length;
    render();
  } catch (error) {
    // El detalle técnico queda en la consola (F12) para revisarlo.
    console.error('No se pudo cargar el reporte de recolectas', error);
    showMessage(
      message,
      'No se pudieron cargar las recolectas. Revise su conexión y recargue la página.'
    );
  }
}

load();
