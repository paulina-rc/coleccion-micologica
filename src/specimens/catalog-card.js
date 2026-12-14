// Tarjeta pública de una recolecta. La usan la portada y el catálogo, para
// que las dos muestren lo mismo.
//
// La API solo manda el taxón (y con él el orden) cuando la identificación
// llegó a género o especie. Es a propósito (ver PublicCatalogService.php):
// un orden sin confirmar no se publica como dato. Por eso una recolecta
// "Por verificar" muestra su estado y el mes, sin orden.
//
// Todo se arma con textContent: un nombre escrito con "<" nunca se
// interpreta como HTML.
import { IDENTIFICATION_STATUS } from '../core/labels.js';
import { PAGES, url } from '../core/paths.js';
import { photoUrls } from '../photos/photo-paths.js';
import { fillSpecimenName } from './specimen-name.js';

export function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

const monthFormat = new Intl.DateTimeFormat('es-CR', { month: 'long', year: 'numeric' });

// "2026-10" → "octubre de 2026"
function formatMonth(month) {
  if (!month) return '';
  const [year, number] = month.split('-').map(Number);
  return monthFormat.format(new Date(year, number - 1, 1));
}

// Enlace a la ficha dentro del sitio, con el código y su clave. No es
// profileUrl() de qr.js: esa da la dirección completa, con dominio, que se
// imprime en el QR.
export function profileHref({ code, qr_token }) {
  return url(PAGES.profile, { c: `${code}-${qr_token}` });
}

// Nombre científico o, sin taxón confirmado, una pastilla con el estado.
// Lo que anotó el equipo en campo ("?", "¿Fomitopsis?") no va aquí: fuera
// de la ficha, sin su contexto, parecería una identificación.
export function nameNode(tag, { taxon, identification_status }) {
  if (!taxon?.genus) {
    return el(tag, 'catalog-pill', IDENTIFICATION_STATUS[identification_status]);
  }
  const node = el(tag, 'catalog-name');
  fillSpecimenName(node, { taxon });
  return node;
}

// "Foto de Ganoderma sp., CITTED-0012" o
// "Foto de recolecta por verificar, CITTED-0012".
export function photoAlt(specimen) {
  const name = nameNode('span', specimen).textContent;
  const subject = specimen.taxon?.genus ? name : `recolecta ${name.toLowerCase()}`;
  return `Foto de ${subject}, ${specimen.code}`;
}

function cardMedia(specimen) {
  const media = el('div', 'catalog-card__media');
  if (specimen.cover) {
    const img = el('img');
    // loading va antes que src: si no, el navegador ya empezó a descargarla.
    img.loading = 'lazy';
    img.decoding = 'async';
    img.alt = photoAlt(specimen);
    img.addEventListener('error', () =>
      img.replaceWith(el('span', 'catalog-card__no-photo', 'Foto no disponible'))
    );
    img.src = photoUrls(specimen.cover).thumb;
    media.append(img);
  } else {
    media.append(el('span', 'catalog-card__no-photo', 'Sin foto'));
  }
  media.append(el('span', 'catalog-code', specimen.code));
  return media;
}

// Devuelve un <li> para la cuadrícula (<ul class="catalog-grid">).
// headingTag: h2 en el catálogo; h3 en la portada, donde la sección ya
// tiene su h2.
export function createCatalogCard(specimen, headingTag = 'h2') {
  const { taxon, collected_month, canton, province } = specimen;

  const body = el('div', 'catalog-card__body');
  body.append(nameNode(headingTag, specimen));
  const lines = [
    [taxon?.order, formatMonth(collected_month)].filter(Boolean).join(' · '),
    [canton, province].filter(Boolean).join(', '),
  ];
  for (const text of lines) {
    if (text) body.append(el('p', 'catalog-card__meta', text));
  }

  const link = el('a', 'catalog-card');
  link.href = profileHref(specimen);
  link.append(cardMedia(specimen), body);

  const item = el('li');
  item.append(link);
  return item;
}
