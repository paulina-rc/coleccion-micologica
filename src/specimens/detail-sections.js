// Tarjetas de datos del detalle: Recolecta, Registro de campo,
// Observación en laboratorio y Observaciones.
//
// Regla de los vacíos:
// - En "Recolecta" se ven todos los datos, con "—" si falta alguno: son
//   los que se esperan en toda recolecta y así se nota qué falta llenar.
// - En campo y laboratorio solo se ven los que tienen texto: son muchos
//   y casi nunca están todos.
// Los nombres de los campos son los mismos del formulario.
import { formatDate, formatTime } from '../core/labels.js';

const EMPTY = '—';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function card(title, ...children) {
  const section = el('section', 'card detail-card');
  section.append(el('h2', 'card__title', title), ...children);
  return section;
}

// ---------- Recolecta ----------

// "Caño Negro · 19 oct 2026". Sin nombre, solo la fecha.
function tripText(trip) {
  if (!trip) return 'Sin gira (colecta suelta)';
  return [trip.name, formatDate(trip.started_on)].filter(Boolean).join(' · ');
}

// "19 oct 2026 · 8:30 AM – 11:00 AM"
function dateText({ collected_on, time_start, time_end }) {
  const times = [formatTime(time_start), formatTime(time_end)].filter(Boolean).join(' – ');
  return [formatDate(collected_on), times].filter(Boolean).join(' · ');
}

// "Pital, San Carlos, Alajuela": de lo más cercano a lo más general.
function placeText(site) {
  if (!site) return '';
  return [site.district, site.canton, site.province].filter(Boolean).join(', ');
}

// "120 m s.n.m." o "120–150 m s.n.m." (también lo usa la ficha pública).
export function altitudeText({ altitude_min, altitude_max }) {
  const values = [altitude_min, altitude_max].filter((value) => value !== null);
  if (!values.length) return '';
  const range = altitude_min === altitude_max ? [values[0]] : values;
  return `${range.join('–')} m s.n.m.`;
}

// "G-01 · A-02 · C-004" (gabinete, anaquel, caja)
function storageText({ cabinet, shelf, box }) {
  return [cabinet, shelf, box].filter(Boolean).join(' · ');
}

const PRECISION = {
  point: 'Punto del hallazgo',
  site: 'Aproximada (del sitio)',
};

// "10.4512, -84.1234". Vacío si falta alguna de las dos. También lo usa
// la etiqueta impresa, que no lleva el enlace al mapa.
export function coordinatesText({ latitude, longitude }) {
  if (latitude === null || longitude === null) return '';
  return `${latitude}, ${longitude}`;
}

function coordinatesNode(specimen) {
  const { latitude, longitude, coordinate_precision } = specimen;
  const text = coordinatesText(specimen);
  if (!text) return EMPTY;

  // Enlace a OpenStreetMap, el mismo mapa del formulario. La página es
  // interna (solo con cuenta), por eso aquí sí se muestran las coordenadas.
  const link = el('a', 'detail-mono', text);
  link.href = `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=16/${latitude}/${longitude}`;
  link.target = '_blank';
  link.rel = 'noopener';

  const wrap = el('span');
  wrap.append(link);
  if (coordinate_precision) {
    wrap.append(el('span', 'detail-note', PRECISION[coordinate_precision]));
  }
  return wrap;
}

// Un dato con su etiqueta arriba (Gira / Caño Negro · 19 oct 2026).
function fact(label, value, { wide = false, mono = false } = {}) {
  const item = el('div', wide ? 'detail-fact detail-fact--wide' : 'detail-fact');
  const dd = el('dd');
  if (value instanceof Node) dd.append(value);
  else dd.textContent = value || EMPTY;
  if (mono) dd.classList.add('detail-mono');
  if (!value || value === EMPTY) dd.classList.add('is-empty');
  item.append(el('dt', '', label), dd);
  return item;
}

export function collectionCard(specimen) {
  const facts = el('dl', 'detail-facts');
  facts.append(
    fact('Gira', tripText(specimen.trip)),
    fact('Sitio', specimen.site?.name),
    fact('Lugar', placeText(specimen.site)),
    fact('Localidad', specimen.locality),
    fact('Fecha', dateText(specimen)),
    fact('Permiso SINAC', specimen.trip?.sinac_permit),
    fact('Coordenadas', coordinatesNode(specimen)),
    fact('Altitud', altitudeText(specimen)),
    fact('Ubicación en la colección', storageText(specimen), { mono: true })
  );

  // Código de campo ("M12"): solo lo traen las recolectas importadas del Excel.
  if (specimen.field_code) {
    facts.append(fact('Código de campo', specimen.field_code, { mono: true }));
  }
  if (specimen.environmental_conditions) {
    facts.append(
      fact('Condiciones ambientales', specimen.environmental_conditions, { wide: true })
    );
  }

  return card('Recolecta', facts);
}

// ---------- Campo y laboratorio ----------

// Lista "Etiqueta · texto" como el prototipo. Devuelve null si todas las
// filas están vacías.
function textList(rows) {
  const filled = rows.filter(([, value]) => value);
  if (!filled.length) return null;

  const list = el('dl', 'detail-list');
  for (const [label, value] of filled) {
    const row = el('div');
    row.append(el('dt', '', label), el('dd', '', value));
    list.append(row);
  }
  return list;
}

function emptyText(text) {
  return el('p', 'detail-empty', text);
}

export function fieldCard({ field, substrate, uses }) {
  const list = textList([
    ['Tipo de sustrato', substrate],
    ['Ubicación en el bosque o sitio', field.forest_location],
    ['Forma general del cuerpo fructífero', field.body_shape],
    ['Color en fresco', field.color_fresh],
    ['Color manipulado', field.color_handled],
    ['Olor en fresco', field.odor_fresh],
    ['Olor colectado', field.odor_collected],
    ['Cantidad de cuerpos fructíferos', field.fruiting_body_count],
    ['Hábito de crecimiento', field.growth_habit],
    ['Mapa espórico', field.spore_print],
    ['Humedad', field.humidity],
    ['Usos', uses],
  ]);
  return card('Registro de campo', list ?? emptyText('Sin datos de campo.'));
}

export function labCard({ lab }) {
  const list = textList([
    ['Píleo', lab.pileus],
    ['Himenóforo', lab.hymenophore],
    ['Estípite o pie', lab.stipe],
    ['Estructuras asociadas', lab.associated_structures],
    ['Características organolépticas', lab.organoleptic],
  ]);
  const section = card('Observación en laboratorio', list ?? emptyText('Sin descripción todavía.'));
  if (lab.described_on) {
    section.append(el('p', 'detail-note', `Descrita el ${formatDate(lab.described_on)}`));
  }
  return section;
}

// Solo aparece si hay observaciones.
export function notesCard({ observations }) {
  if (!observations) return null;
  return card('Observaciones', el('p', 'detail-text', observations));
}
