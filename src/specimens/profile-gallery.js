// Galería de la ficha pública del QR (h/): una foto grande, los botones para
// pasar de una a otra y las miniaturas. Con una sola foto no hay nada que
// pasar: se ve la foto con su crédito y nada más.
//
// Todo el texto que viene de la base se pone con textContent: nunca se
// interpreta como HTML.
import { photoUrls, PHOTO_KINDS } from '../photos/photo-paths.js';

// Ancho aproximado de la foto en cada pantalla, para que el navegador elija
// entre la miniatura (480 px) y la grande (1600 px).
const MAIN_SIZES =
  '(min-width: 1600px) 840px, (min-width: 900px) 55vw, (min-width: 640px) 640px, 100vw';

// Textos fijos escritos aquí (nunca datos de la base), por eso se pueden
// poner con innerHTML.
const arrow = (path) =>
  `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
const ARROWS = { prev: arrow('m15 5-7 7 7 7'), next: arrow('m9 5 7 7-7 7') };

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

const kindText = (photo) => PHOTO_KINDS[photo.kind].toLowerCase();

function missing() {
  return el('span', 'gallery__missing', 'Foto no disponible');
}

function navButton(direction, label, onClick) {
  const button = el('button', `gallery__nav gallery__nav--${direction}`);
  button.type = 'button';
  button.setAttribute('aria-label', label);
  button.innerHTML = ARROWS[direction];
  button.addEventListener('click', onClick);
  return button;
}

function thumbButton(photo, index, total, onClick) {
  const button = el('button', 'gallery__thumb');
  button.type = 'button';
  button.setAttribute('aria-label', `Ver foto ${index + 1} de ${total} (${kindText(photo)})`);
  button.addEventListener('click', onClick);

  const img = el('img');
  img.loading = 'lazy';
  img.decoding = 'async';
  img.alt = ''; // el botón ya dice qué foto es; con alt se leería dos veces
  img.addEventListener('error', () => img.replaceWith(missing()));
  img.src = photoUrls(photo).thumb;
  button.append(img);
  return button;
}

function emptyGallery(code) {
  const box = el('div', 'gallery__empty');
  box.append(
    el('span', '', 'Esta recolecta todavía no tiene fotos.'),
    el('span', 'profile-code', code)
  );
  return box;
}

// photographers: nombres con rol de fotografía. Son el crédito de las fotos
// que no tienen su propio autor.
export function profileGallery({ code, photos }, name, photographers) {
  const gallery = el('section', 'gallery');
  gallery.setAttribute('aria-label', 'Fotos');
  if (!photos.length) {
    gallery.append(emptyGallery(code));
    return gallery;
  }

  const total = photos.length;
  let current = 0;

  // ---------- Foto grande ----------
  // Sin enlace al archivo: abierto solo en otra pestaña se guarda con un
  // toque. Para ampliar, se acerca la página con los dedos.
  const frame = el('div', 'gallery__photo');

  const img = el('img');
  // Es lo primero que se ve (LCP): se pide antes que todo lo demás.
  img.fetchPriority = 'high';
  img.decoding = 'async';
  img.sizes = MAIN_SIZES;
  img.addEventListener('load', () => frame.classList.remove('is-loading'));
  img.addEventListener('error', () => {
    frame.classList.remove('is-loading');
    frame.replaceChildren(missing());
  });

  const stage = el('div', 'gallery__stage');
  stage.append(frame, el('span', 'profile-code', code));

  // aria-live: al cambiar de foto, el lector de pantalla lee la leyenda
  // aunque el foco siga en el botón. atomic: completa, no solo el número.
  const caption = el('figcaption', 'gallery__caption');
  caption.setAttribute('aria-live', 'polite');
  caption.setAttribute('aria-atomic', 'true');
  const credit = el('span');
  const counter = el('span', 'gallery__counter');
  caption.append(credit);

  const figure = el('figure', 'gallery__main');
  figure.append(stage, caption);
  gallery.append(figure);

  // ---------- Cambiar de foto ----------
  const thumbs = [];

  function render() {
    const photo = photos[current];
    const urls = photoUrls(photo);

    img.alt =
      total > 1
        ? `Foto ${current + 1} de ${total} de ${name} (${kindText(photo)})`
        : `Foto de ${name} (${kindText(photo)})`;
    // Hasta que llega la nueva, el navegador sigue mostrando la anterior:
    // se atenúa para que nadie la lea con la leyenda de la otra.
    frame.classList.add('is-loading');
    img.srcset = `${urls.thumb} 480w, ${urls.full} 1600w`;
    img.src = urls.full;
    frame.replaceChildren(img); // repone la imagen si la anterior falló

    const author = photo.author || photographers.join(', ');
    credit.textContent = [PHOTO_KINDS[photo.kind], author && `Foto: ${author}`]
      .filter(Boolean)
      .join(' · ');
    counter.textContent = `${current + 1} / ${total}`;

    thumbs.forEach((thumb, index) => {
      if (index === current) thumb.setAttribute('aria-current', 'true');
      else thumb.removeAttribute('aria-current');
    });
  }

  function show(index) {
    const next = (index + total) % total; // después de la última, la primera
    if (next === current) return;
    current = next;
    render();
    // En computadora las miniaturas bajan de línea: no hay nada que deslizar.
    const strip = thumbs[current].closest('ul');
    if (strip.scrollWidth > strip.clientWidth) {
      thumbs[current].scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }

  if (total > 1) {
    caption.append(counter);
    stage.append(
      navButton('prev', 'Foto anterior', () => show(current - 1)),
      navButton('next', 'Foto siguiente', () => show(current + 1))
    );

    const list = el('ul', 'gallery__thumbs');
    photos.forEach((photo, index) => {
      const button = thumbButton(photo, index, total, () => show(index));
      thumbs.push(button);
      const item = el('li');
      item.append(button);
      list.append(item);
    });
    gallery.append(list);

    // En la sección y no en window: fuera de la galería las flechas siguen
    // sirviendo para desplazar la página.
    gallery.addEventListener('keydown', (event) => {
      // Alt + flecha es "Atrás" y "Adelante" del navegador.
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      show(current + (event.key === 'ArrowRight' ? 1 : -1));
    });
  }

  render();
  return gallery;
}
