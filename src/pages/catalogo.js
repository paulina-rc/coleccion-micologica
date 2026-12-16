// Catálogo público (catalogo/index.html): recolectas publicadas, sin cuenta.
// La API las manda todas juntas y aquí se buscan y filtran, sin volver a
// pedir nada: responde al instante aunque la señal sea mala.
import { getPublicCatalog } from '../api/public.js';
import { IDENTIFICATION_STATUS } from '../core/labels.js';
import { protectPhotos } from '../photos/protect-photos.js';
import { createCatalogCard, el } from '../specimens/catalog-card.js';
import { matchesSearch, normalize } from '../specimens/specimen-filters.js';

const filters = document.querySelector('#catalog-filters');
const search = document.querySelector('#catalog-search');
const order = document.querySelector('#catalog-order');
const status = document.querySelector('#catalog-status');
const count = document.querySelector('#catalog-count');
const notice = document.querySelector('#catalog-notice');
const grid = document.querySelector('#catalog-grid');
const skeleton = [...grid.children];

// [{ specimen, text, card }]: el texto normalizado y la tarjeta se hacen
// una sola vez, no en cada tecla.
let entries = [];

function showNotice(text, buttonText, onClick) {
  notice.replaceChildren(el('p', '', text));
  if (buttonText) {
    const button = el('button', 'btn', buttonText);
    button.type = 'button';
    button.addEventListener('click', onClick);
    notice.append(button);
  }
  notice.hidden = false;
}

function clearFilters() {
  search.value = '';
  order.value = '';
  status.value = '';
  applyFilters();
  search.focus(); // el botón que tenía el foco acaba de desaparecer
}

// "106 recolectas publicadas" es el total; al filtrar, solo "12 recolectas".
function countText(total) {
  const filtered = search.value.trim() || order.value || status.value;
  const noun = total === 1 ? 'recolecta' : 'recolectas';
  if (filtered) return `${total} ${noun}`;
  return `${total} ${noun} ${total === 1 ? 'publicada' : 'publicadas'}`;
}

function applyFilters() {
  const visible = entries.filter(
    ({ specimen, text }) =>
      matchesSearch(text, search.value) &&
      (!order.value || specimen.taxon?.order === order.value) &&
      (!status.value || specimen.identification_status === status.value)
  );
  grid.replaceChildren(...visible.map(({ card }) => card));
  grid.hidden = visible.length === 0;
  count.textContent = countText(visible.length);

  if (visible.length) notice.hidden = true;
  else showNotice('Ninguna recolecta coincide.', 'Limpiar filtros', clearFilters);
}

// Después de la opción "Todos", que ya está en el HTML.
function fillOptions(select, options) {
  select.append(...options.map(([value, text]) => new Option(text, value)));
}

async function load() {
  notice.hidden = true;
  grid.hidden = false;
  grid.replaceChildren(...skeleton);
  grid.setAttribute('aria-busy', 'true');
  count.textContent = 'Cargando recolectas…';

  let specimens;
  try {
    ({ specimens } = await getPublicCatalog());
  } catch (error) {
    console.error('No se pudo cargar el catálogo', error);
    grid.hidden = true;
    count.textContent = '';
    showNotice('No se pudo cargar el catálogo. Revise su conexión.', 'Reintentar', load);
    return;
  } finally {
    grid.removeAttribute('aria-busy');
  }

  if (!specimens.length) {
    grid.hidden = true;
    count.textContent = '';
    showNotice('No hay recolectas publicadas todavía.');
    return;
  }

  // specimen.name trae el género o, sin taxón confirmado, el texto de
  // campo. La tarjeta no muestra ese texto, pero sí se busca en él: así
  // "Fomitopsis" encuentra también las que están por verificar.
  entries = specimens.map((specimen) => ({
    specimen,
    text: normalize(
      [specimen.code, specimen.name, specimen.taxon?.order].filter(Boolean).join(' ')
    ),
    card: createCatalogCard(specimen),
  }));

  // Solo opciones que dan algún resultado.
  const orders = new Set(specimens.map(({ taxon }) => taxon?.order).filter(Boolean));
  const statuses = new Set(specimens.map((specimen) => specimen.identification_status));
  fillOptions(
    order,
    [...orders].sort((a, b) => a.localeCompare(b, 'es')).map((name) => [name, name])
  );
  fillOptions(
    status,
    Object.entries(IDENTIFICATION_STATUS).filter(([value]) => statuses.has(value))
  );
  filters.disabled = false;
  applyFilters();
}

search.addEventListener('input', applyFilters);
order.addEventListener('change', applyFilters);
status.addEventListener('change', applyFilters);
protectPhotos();
load();
