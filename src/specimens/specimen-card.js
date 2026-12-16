// Tarjeta de una recolecta: foto, código, nombre, gira y sitio, estados.
// Está aparte de la página porque el detalle la vuelve a usar para
// "Otras recolectas del mismo taxón".
//
// Todo se arma con textContent: un nombre o una localidad escritos con
// "<" nunca se interpretan como HTML.
import '../css/specimens.css';
import { teamPhotoUrls } from '../photos/photo-paths.js';
import { PUBLICATION_STATUS, IDENTIFICATION_STATUS, formatDate } from '../core/labels.js';
import { PAGES, url } from '../core/paths.js';
import { fillSpecimenName } from './specimen-name.js';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

// Nombre: la regla está en specimen-name.js, compartida con el detalle.
function nameNode(specimen) {
  const name = el('h2', 'specimen-card__name');
  if (fillSpecimenName(name, specimen)) name.classList.add('specimen-card__name--scientific');
  return name;
}

// "Gira Caño Negro · Finca X". Si la gira no tiene nombre se usa su fecha;
// si la recolecta no tiene gira, la fecha de la colecta.
function metaText({ trip, site, collected_on }) {
  const tripText = trip ? trip.name || `Gira del ${formatDate(trip.started_on)}` : '';
  const parts = [tripText || formatDate(collected_on), site?.name].filter(Boolean);
  return parts.join(' · ');
}

function mediaNode(specimen, name) {
  const media = el('div', 'specimen-card__media');

  if (specimen.cover) {
    const img = el('img', 'specimen-card__img');
    img.src = teamPhotoUrls(specimen.cover).thumb;
    img.alt = `Foto de ${name}`;
    // El espacio ya lo reserva .specimen-card__media (aspect-ratio).
    // Solo se descargan las fotos que están cerca de la pantalla.
    img.loading = 'lazy';
    img.decoding = 'async';
    // Si la miniatura no carga (archivo borrado, sin conexión), se ve el
    // mismo aviso que una recolecta sin fotos y no el ícono de imagen rota.
    img.addEventListener('error', () =>
      img.replaceWith(el('span', 'specimen-card__no-photo', 'Foto no disponible'))
    );
    media.append(img);
  } else {
    media.append(el('span', 'specimen-card__no-photo', 'Sin foto'));
  }

  media.append(el('span', 'specimen-card__code', specimen.code));
  return media;
}

// Devuelve un <li> listo para meter en la cuadrícula (<ul class="specimen-grid">).
export function createSpecimenCard(specimen) {
  const name = nameNode(specimen);

  const body = el('div', 'specimen-card__body');
  body.append(name);
  const meta = metaText(specimen);
  if (meta) body.append(el('p', 'specimen-card__meta', meta));
  const foot = el('div', 'specimen-card__foot');
  foot.append(
    el(
      'span',
      `ident ident--${specimen.identification_status}`,
      IDENTIFICATION_STATUS[specimen.identification_status]
    ),
    el(
      'span',
      `status status--${specimen.publication_status}`,
      PUBLICATION_STATUS[specimen.publication_status]
    )
  );
  body.append(foot);

  const link = el('a', 'specimen-card');
  link.href = url(PAGES.specimen, { c: specimen.code });
  link.append(mediaNode(specimen, name.textContent), body);

  const item = el('li');
  item.append(link);
  return item;
}
