// Bloque "Código QR" de la columna lateral del detalle: el mismo QR que
// va en la etiqueta impresa, para revisarlo o probarlo con el celular.
import { profileUrl, qrSvg } from './qr.js';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

// El SVG se convierte en elemento con DOMParser y no con innerHTML: así
// ningún texto se interpreta como HTML. Además el texto viene de la
// librería, no de datos que escribió alguien.
function svgElement(svgText) {
  const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml');
  return document.importNode(doc.documentElement, true);
}

export function qrCard(specimen) {
  const section = el('section', 'card detail-card qr-card');
  section.append(el('h2', 'card__title', 'Código QR'));

  const image = el('div', 'qr-card__image');
  section.append(image, el('p', 'qr-card__code', specimen.code));

  const fail = () =>
    image.replaceChildren(el('p', 'detail-empty', 'No se pudo generar el código QR.'));

  let address;
  try {
    address = profileUrl(specimen.code, specimen.qr_token);
  } catch (error) {
    console.error(error);
    fail();
    return section;
  }

  const link = el('a', 'qr-card__link', 'Abrir ficha pública');
  link.href = address;
  link.target = '_blank';
  link.rel = 'noopener';
  section.append(link);

  // Sin publicar, la ficha responde "no existe": se avisa para que nadie
  // piense que el QR está mal al probarlo.
  if (specimen.publication_status !== 'published') {
    section.append(
      el('p', 'detail-note', 'La ficha pública solo se ve cuando la recolecta está publicada.')
    );
  }

  // El bloque se muestra enseguida y el QR llega después: si la librería
  // falla, el resto del detalle no se entera.
  qrSvg(address)
    .then((svgText) => {
      const svg = svgElement(svgText);
      svg.setAttribute('role', 'img');
      svg.setAttribute('aria-label', `Código QR de la ficha pública de ${specimen.code}`);
      image.replaceChildren(svg);
    })
    .catch((error) => {
      console.error('No se pudo generar el código QR', error);
      fail();
    });

  return section;
}
