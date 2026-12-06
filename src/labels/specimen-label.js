// Etiqueta impresa de una recolecta, con la forma del diseño oficial de la
// UNED: encabezado con logos, datos en dos columnas, el QR a la derecha y
// la franja azul abajo. La página que imprime las etiquetas solo las ordena.
//
// Los datos van siempre con textContent: un valor escrito con "<" nunca
// se interpreta como HTML. El QR viene de la librería y entra como elemento.
import '../css/labels.css';
import unedLogo from '../img/uned.png';
import ecenLogo from '../img/ecen.png';
import cittedLogo from '../img/citted.png';
import { formatDate } from '../core/labels.js';
import { fillSpecimenName } from '../specimens/specimen-name.js';
import { altitudeText, coordinatesText } from '../specimens/detail-sections.js';
import { profileUrl, qrSvg } from '../qr/qr.js';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function logo(src, alt, className) {
  const img = el('img', className);
  img.src = src;
  img.alt = alt;
  return img;
}

// ---------- Encabezado ----------

function header() {
  const head = el('header', 'label__head');
  const title = el('div', 'label__title');
  title.append(
    el('p', '', 'Universidad Estatal a Distancia'),
    el('p', '', 'Escuela de Ciencias Exactas y Naturales'),
    el('p', 'label__collection', 'Colección Micológica')
  );
  const right = el('div', 'label__logos');
  right.append(
    logo(ecenLogo, 'Escuela de Ciencias Exactas y Naturales', 'label__logo'),
    logo(cittedLogo, 'CITTED', 'label__logo')
  );
  head.append(logo(unedLogo, 'UNED', 'label__logo label__logo--uned'), title, right);
  return head;
}

// ---------- Datos ----------

// Sin dato, la etiqueta del campo se ve y el valor queda en blanco con una
// línea: el equipo lo completa a mano. Nunca "—" ni un valor de ejemplo,
// porque en papel parecería un dato real.
function row(label, value) {
  const item = el('div', 'label__row');
  const dd = el('dd', 'label__value');
  if (value instanceof Node) dd.append(value);
  else if (value) dd.textContent = value;
  else dd.classList.add('is-blank');
  item.append(el('dt', '', label), dd);
  return item;
}

// Misma regla de nombre que el listado y el detalle (specimen-name.js).
// Nunca queda vacío: sin taxón ni texto de campo dice "Sin identificar".
// El nombre científico entero va con la fuente científica, también el
// " sp." (sin cursiva), como en el título del detalle.
function nameNode(specimen) {
  const span = el('span');
  if (fillSpecimenName(span, specimen)) span.classList.add('label__science');
  return span;
}

// "Alajuela / San Carlos", como dice el encabezado del campo. No es
// placeText() del detalle: aquel va del distrito a la provincia.
function provinceCantonText(site) {
  return [site?.province, site?.canton].filter(Boolean).join(' / ');
}

function data(specimen) {
  const first = el('dl', 'label__column');
  first.append(
    row('Identificación', nameNode(specimen)),
    row('Código de la recolecta', specimen.code),
    row('Fecha de recolecta', formatDate(specimen.collected_on)),
    row('Provincia / Cantón', provinceCantonText(specimen.site)),
    row('Localidad', specimen.locality)
  );

  const second = el('dl', 'label__column');
  second.append(
    // Solo el texto: el enlace al mapa del detalle no sirve en papel
    row('Coordenadas', coordinatesText(specimen)),
    row('Altitud', altitudeText(specimen)),
    row('Identifica', (specimen.people?.identifier ?? []).join(', ')),
    row('Fecha de identificación', formatDate(specimen.identified_on))
  );

  return [first, second];
}

// ---------- QR ----------

// Si el QR no se puede generar, el recuadro queda vacío con borde: se
// imprime igual y se pega el QR a mano, en vez de perder la etiqueta.
function qrBox(specimen) {
  const box = el('div', 'label__qr');
  const empty = () => box.classList.add('is-blank');

  let address;
  try {
    address = profileUrl(specimen.code, specimen.qr_token);
  } catch (error) {
    console.error(error);
    empty();
    return box;
  }

  qrSvg(address)
    .then((svgText) => {
      const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml');
      const svg = document.importNode(doc.documentElement, true);
      svg.setAttribute('role', 'img');
      svg.setAttribute('aria-label', `Código QR de la ficha pública de ${specimen.code}`);
      box.replaceChildren(svg);
    })
    .catch((error) => {
      console.error('No se pudo generar el código QR de la etiqueta', error);
      empty();
    });

  return box;
}

// ---------- Etiqueta ----------

export function specimenLabel(specimen) {
  const article = el('article', 'label');
  article.setAttribute('aria-label', `Etiqueta de ${specimen.code}`);

  const body = el('div', 'label__body');
  body.append(...data(specimen), qrBox(specimen));

  // Franja azul con línea dorada, como el pie del diseño oficial. Es solo
  // decoración: no lleva texto.
  const stripe = el('div', 'label__stripe');
  stripe.setAttribute('aria-hidden', 'true');

  article.append(header(), body, stripe);
  return article;
}
