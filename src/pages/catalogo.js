// Catálogo público (catalogo/index.html): recolectas publicadas, sin cuenta.
// La API las manda todas juntas y aquí se buscan y filtran, sin volver a
// pedir nada: responde al instante aunque la señal sea mala.
//
// createCatalogCard() también la usa la portada (portada.js), para que las
// tarjetas sean las mismas. Por eso la página arranca solo si encuentra su
// cuadrícula (ver el final).
//
// Todo se arma con textContent: un nombre escrito con "<" nunca se
// interpreta como HTML.
import { getPublicCatalog } from '../api/public.js';
import { IDENTIFICATION_STATUS } from '../core/labels.js';
import { PAGES, url } from '../core/paths.js';
import { photoUrls } from '../photos/photo-paths.js';
import { matchesSearch, normalize } from '../specimens/specimen-filters.js';
import { fillSpecimenName } from '../specimens/specimen-name.js';

export function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

// ---------- Tarjeta ----------

const monthFormat = new Intl.DateTimeFormat('es-CR', { month: 'long', year: 'numeric' });

// "2026-10" → "octubre de 2026"
function formatMonth(month) {
  if (!month) return '';
  const [year, number] = month.split('-').map(Number);
  return monthFormat.format(new Date(year, number - 1, 1));
}

// Enlace a la ficha del QR. En la dirección va el código con su clave.
export function profileUrl({ code, qr_token }) {
  return url(PAGES.profile, { c: `${code}-${qr_token}` });
}

// Nombre con la regla de cursiva de todo el sistema (specimen-name.js).
// Sin taxón confirmado, specimen.name es lo que anotó el equipo.
export function nameNode(tag, { taxon, name }) {
  const node = el(tag, 'catalog-name');
  const scientific = fillSpecimenName(node, { taxon, identification_text: name });
  node.classList.toggle('catalog-name--scientific', scientific);
  return node;
}

function cardMedia({ cover, code }, name) {
  const media = el('div', 'catalog-card__media');
  if (!cover) {
    media.append(el('span', 'catalog-card__no-photo', 'Sin foto'));
    return media;
  }
  const img = el('img');
  // loading va antes que src: si no, el navegador ya empezó a descargarla.
  img.loading = 'lazy';
  img.decoding = 'async';
  img.width = 480;
  img.height = 360;
  img.alt = `Foto de ${name}, ${code}`;
  img.addEventListener('error', () =>
    img.replaceWith(el('span', 'catalog-card__no-photo', 'Foto no disponible'))
  );
  img.src = photoUrls(cover).thumb;
  media.append(img);
  return media;
}

// Devuelve un <li> para la cuadrícula (<ul class="catalog-grid">).
// headingTag: h2 en el catálogo; h3 en la portada, donde la sección ya
// tiene su h2.
export function createCatalogCard(specimen, headingTag = 'h2') {
  const name = nameNode(headingTag, specimen);
  const place = [specimen.canton, specimen.province].filter(Boolean).join(', ');

  const body = el('div', 'catalog-card__body');
  body.append(el('span', 'catalog-code', specimen.code), name);
  for (const text of [formatMonth(specimen.collected_month), place]) {
    if (text) body.append(el('p', 'catalog-card__meta', text));
  }

  const link = el('a', 'catalog-card');
  link.href = profileUrl(specimen);
  link.append(cardMedia(specimen, name.textContent), body);

  const item = el('li');
  item.append(link);
  return item;
}

// ---------- Página ----------

function startCatalog(grid) {
  const filters = document.querySelector('#catalog-filters');
  const search = document.querySelector('#catalog-search');
  const order = document.querySelector('#catalog-order');
  const status = document.querySelector('#catalog-status');
  const count = document.querySelector('#catalog-count');
  const notice = document.querySelector('#catalog-notice');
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

  function applyFilters() {
    const visible = entries.filter(
      ({ specimen, text }) =>
        matchesSearch(text, search.value) &&
        (!order.value || specimen.taxon?.order === order.value) &&
        (!status.value || specimen.identification_status === status.value)
    );
    grid.replaceChildren(...visible.map(({ card }) => card));
    grid.hidden = visible.length === 0;
    count.textContent = `${visible.length} ${visible.length === 1 ? 'recolecta' : 'recolectas'}`;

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

    // El nombre ya trae el género; así "agaricales" también encuentra.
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
  load();
}

const catalogGrid = document.querySelector('#catalog-grid');
if (catalogGrid) startCatalog(catalogGrid);
