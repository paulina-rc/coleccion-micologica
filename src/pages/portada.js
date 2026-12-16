// Portada pública (index.html). Los textos ya están en el HTML; aquí se
// agrega lo que sale de la base. Una sola consulta alimenta todo.
// Si la API no responde, esas partes se quitan y la portada sigue sirviendo:
// nunca se muestra un número que no sea real.
import { getPublicCatalog } from '../api/public.js';
import { IDENTIFICATION_STATUS } from '../core/labels.js';
import { photoUrls } from '../photos/photo-paths.js';
import { protectPhotos } from '../photos/protect-photos.js';
import {
  createCatalogCard,
  el,
  nameNode,
  photoAlt,
  profileHref,
} from '../specimens/catalog-card.js';

const MOSAIC_SIZE = 4;
const RECENT_SIZE = 6;
const TOP_ORDERS = 5;

// Orden en que se apilan en la barra: de lo más identificado a lo menos.
// El color de cada uno está en home.css (data-status).
const STATUS_ORDER = ['species', 'genus', 'to_verify', 'unidentified'];

// Ancho con que se pide cada foto. La foto llena su cuadro recortándose
// (object-fit: cover), así que una horizontal en un cuadro alto ocupa más
// ancho que el cuadro: por eso la primera pide 710 px y no 360.
const MOSAIC_SIZES = [
  '(min-width: 900px) 710px, 100vw',
  '(min-width: 900px) 350px, 45vw',
  '(min-width: 900px) 350px, 45vw',
  '(min-width: 900px) 410px, 45vw',
];

const mosaic = document.querySelector('#home-mosaic');
const figures = document.querySelector('#home-figures');
const recent = document.querySelector('#home-recent');
const numbers = document.querySelector('#home-numbers');

// ---------- Mosaico ----------

// Copia desordenada (Fisher-Yates): cada orden es igual de probable.
function shuffle(list) {
  const result = [...list];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// Qué recolectas salen en el mosaico. Regla de hoy: al azar en cada visita,
// primero las que tienen el taxón confirmado, porque el rótulo muestra su
// nombre; si no alcanzan, se completa con las demás que tengan foto.
// Para cambiar la regla (p. ej. una lista fija) basta cambiar esta función.
function chooseMosaic(specimens) {
  const withCover = shuffle(specimens.filter(({ cover }) => cover));
  const confirmed = withCover.filter(({ taxon }) => taxon?.genus);
  const others = withCover.filter(({ taxon }) => !taxon?.genus);
  return [...confirmed, ...others].slice(0, MOSAIC_SIZE);
}

function fillMosaicCell(cell, specimen, index) {
  const { full, thumb } = photoUrls(specimen.cover);
  const link = el('a', 'home-mosaic__link');
  link.href = profileHref(specimen);

  const img = el('img');
  // La primera es lo más grande de la página: se pide antes que las demás.
  if (index === 0) img.fetchPriority = 'high';
  img.alt = photoAlt(specimen);
  // Sin la foto queda el fondo azul, no un ícono de imagen rota.
  img.addEventListener('error', () => link.remove());
  img.sizes = MOSAIC_SIZES[index];
  img.srcset = `${thumb} 480w, ${full} 1600w`;
  img.src = thumb;

  const code = el('span', 'catalog-code', specimen.code);
  if (index === 0) {
    const label = el('span', 'home-mosaic__label');
    label.append(code, nameNode('span', specimen));
    link.append(img, label);
  } else {
    link.append(img, code);
  }
  cell.append(link);
}

// Los 4 cuadros ya están en el HTML; el que no tenga foto queda vacío.
function showMosaic(chosen) {
  chosen.forEach((specimen, index) => fillMosaicCell(mosaic.children[index], specimen, index));
  mosaic.removeAttribute('aria-busy');
}

// ---------- Cifras ----------

function showFigures({ summary, specimens }) {
  const values = { ...summary, photos: specimens.filter(({ cover }) => cover).length };
  for (const node of figures.querySelectorAll('[data-figure]')) {
    node.textContent = values[node.dataset.figure];
  }
  figures.removeAttribute('aria-busy');
}

// ---------- Recolectas recientes ----------

// La API manda solo el mes, no el día; dentro de un mes, el código mayor
// es el más nuevo.
function chooseRecent(specimens, inMosaic) {
  const sorted = specimens
    .filter(({ cover }) => cover)
    .sort(
      (a, b) =>
        (b.collected_month ?? '').localeCompare(a.collected_month ?? '') ||
        b.code.localeCompare(a.code)
    );
  // Las del mosaico van de últimas: solo se repiten si faltan para completar.
  return [
    ...sorted.filter((specimen) => !inMosaic.includes(specimen)),
    ...sorted.filter((specimen) => inMosaic.includes(specimen)),
  ].slice(0, RECENT_SIZE);
}

function showRecent({ summary, specimens }, inMosaic) {
  const chosen = chooseRecent(specimens, inMosaic);
  if (!chosen.length) {
    recent.remove();
    return;
  }
  // Con una sola, se queda el texto del HTML, que no lleva número.
  if (summary.specimens > 1) {
    recent.querySelector('#home-recent-all').textContent =
      `Ver las ${summary.specimens} en el catálogo`;
  }
  recent
    .querySelector('#home-recent-grid')
    .replaceChildren(...chosen.map((specimen) => createCatalogCard(specimen, 'h3')));
  recent.removeAttribute('aria-busy');
}

// ---------- La colección en números ----------

// Cuántas recolectas hay de cada valor: Map { 'Polyporales' → 36, … }
function countBy(specimens, getValue) {
  const counts = new Map();
  for (const specimen of specimens) {
    const value = getValue(specimen);
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return counts;
}

function orderRows(specimens) {
  const counts = countBy(specimens, ({ taxon }) => taxon?.order || '');
  const unconfirmed = counts.get('') ?? 0;
  counts.delete('');

  const orders = [...counts]
    .map(([name, total]) => ({ name, total }))
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'es'));
  const rows = orders.slice(0, TOP_ORDERS);

  const rest = orders.slice(TOP_ORDERS);
  if (rest.length) {
    rows.push({
      name: rest.length === 1 ? 'Otro orden' : `Otros ${rest.length} órdenes`,
      total: rest.reduce((sum, { total }) => sum + total, 0),
      modifier: 'others',
    });
  }
  if (unconfirmed) {
    rows.push({ name: 'Sin orden confirmado', total: unconfirmed, modifier: 'unconfirmed' });
  }
  return rows;
}

function showOrders(specimens) {
  const rows = orderRows(specimens);
  const max = Math.max(...rows.map(({ total }) => total));

  const items = rows.map(({ name, total, modifier }) => {
    const bar = el('span', 'home-orders__bar');
    if (modifier) bar.classList.add(`home-orders__bar--${modifier}`);
    bar.style.width = `${(total / max) * 100}%`;

    // La barra repite el número: quien no la ve no se pierde nada.
    const track = el('span', 'home-orders__track');
    track.setAttribute('aria-hidden', 'true');
    track.append(bar);

    const item = el('li', 'home-orders__row');
    item.append(el('span', '', name), track, el('b', '', String(total)));
    return item;
  });
  numbers.querySelector('#home-orders').replaceChildren(...items);
}

function showStatuses(specimens) {
  const counts = countBy(specimens, (specimen) => specimen.identification_status);
  const present = STATUS_ORDER.filter((status) => counts.has(status));

  const segments = present.map((status) => {
    const segment = el('span', 'home-status__color');
    segment.dataset.status = status;
    segment.style.flexGrow = counts.get(status);
    return segment;
  });
  const legend = present.map((status) => {
    const swatch = el('span', 'home-status__color home-status__swatch');
    swatch.dataset.status = status;
    swatch.setAttribute('aria-hidden', 'true');

    const item = el('li');
    item.append(
      swatch,
      el('span', '', IDENTIFICATION_STATUS[status]),
      el('b', '', String(counts.get(status)))
    );
    return item;
  });
  numbers.querySelector('#home-status-bar').replaceChildren(...segments);
  numbers.querySelector('#home-status-legend').replaceChildren(...legend);
}

function showNumbers(specimens) {
  if (!specimens.length) {
    numbers.remove();
    return;
  }
  showOrders(specimens);
  showStatuses(specimens);
  numbers.removeAttribute('aria-busy');
}

// ---------- Inicio ----------

async function start() {
  let catalog;
  try {
    catalog = await getPublicCatalog();
  } catch (error) {
    console.error('No se pudieron cargar las recolectas de la portada', error);
    mosaic.removeAttribute('aria-busy'); // se queda el fondo azul
    figures.remove();
    recent.remove();
    numbers.remove();
    return;
  }

  const inMosaic = chooseMosaic(catalog.specimens);
  showMosaic(inMosaic);
  showFigures(catalog);
  showRecent(catalog, inMosaic);
  showNumbers(catalog.specimens);
}

protectPhotos();
start();
