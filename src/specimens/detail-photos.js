// Fotos del detalle en mosaico, como el prototipo aprobado: la primera
// grande y las demás alrededor. Con más de cinco, la quinta casilla dice
// "+N fotos" y al tocarla se muestran todas.
//
// Cada foto es un enlace a la foto grande en otra pestaña: se puede
// ampliar con los dedos en el celular y guardar, sin código de visor.
import { teamPhotoUrls, PHOTO_KINDS } from '../photos/photo-paths.js';

// Casillas del mosaico antes de "+N fotos" (la grande y cuatro pequeñas).
const VISIBLE = 5;

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function photoLink(photo, index, total, name) {
  const urls = teamPhotoUrls(photo);
  const link = el('a', 'detail-photo');
  link.href = urls.full;
  link.target = '_blank';
  link.rel = 'noopener';

  const img = el('img');
  // La primera ocupa media fila: con la miniatura (480 px) se vería
  // borrosa. Las pequeñas usan la miniatura, que pesa mucho menos.
  img.src = index === 0 ? urls.full : urls.thumb;
  img.alt = `Foto ${index + 1} de ${total} de ${name} (${PHOTO_KINDS[photo.kind].toLowerCase()})`;
  img.decoding = 'async';
  if (index > 0) img.loading = 'lazy';
  img.addEventListener('error', () =>
    img.replaceWith(el('span', 'detail-photo__missing', 'Foto no disponible'))
  );

  link.append(img, el('span', 'detail-photo__kind', PHOTO_KINDS[photo.kind]));
  return link;
}

// photos: ya ordenadas por getSpecimenDetail(). name: el nombre que se
// muestra (para el texto alternativo). photographers: lista de créditos.
export function createDetailPhotos(photos, name, photographers = []) {
  const section = el('section', 'detail-photos');
  section.setAttribute('aria-label', 'Fotografías');

  if (!photos.length) {
    section.append(el('div', 'detail-photos__empty', 'Esta recolecta todavía no tiene fotos.'));
    return section;
  }

  const grid = el('div', 'detail-photos__grid');
  // El CSS acomoda el mosaico según cuántas fotos hay (1, 2, 3, 4 o 5+).
  grid.dataset.count = String(Math.min(photos.length, VISIBLE));

  const links = photos.map((photo, index) => photoLink(photo, index, photos.length, name));
  const hidden = links.slice(VISIBLE);

  if (hidden.length) {
    // La quinta foto se ve detrás del botón, oscurecida.
    const more = el('button', 'detail-photos__more');
    more.type = 'button';
    more.append(links[VISIBLE - 1].querySelector('img').cloneNode());
    more.append(el('span', '', `+${hidden.length + 1} fotos`));
    more.addEventListener('click', () => {
      grid.dataset.count = 'all';
      more.replaceWith(links[VISIBLE - 1], ...hidden);
      // El foco pasa a la primera foto nueva: con teclado no se pierde.
      links[VISIBLE - 1].focus();
    });
    grid.append(...links.slice(0, VISIBLE - 1), more);
  } else {
    grid.append(...links);
  }

  section.append(grid);

  if (photographers.length) {
    section.append(el('p', 'detail-photos__credit', `Fotografía: ${photographers.join(', ')}`));
  }
  return section;
}
