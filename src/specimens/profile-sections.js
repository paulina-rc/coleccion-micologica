// Partes de la ficha pública del QR (h/), en el orden del prototipo:
// nombre, datos rápidos, botones, "Cómo reconocerlo", "En el campo",
// equipo y el aviso de no consumo. Las fotos están en profile-gallery.js.
//
// Reciben lo que devuelve GET /public/specimens
// (backend/src/Services/PublicSpecimenService.php), que ya viene sin
// coordenadas, sin propietario, sin localidad exacta y sin ubicación en la
// colección. Esta página no puede mostrar lo que la API no le manda.
//
// Regla de los vacíos: un dato vacío no se muestra, y una sección sin
// ningún dato tampoco. Quien escanea no necesita ver "—".
//
// Todo el texto que viene de la base se pone con textContent: nunca se
// interpreta como HTML.
import { formatDate, IDENTIFICATION_STATUS } from '../core/labels.js';
import { fillSpecimenName } from './specimen-name.js';
import { altitudeText } from './detail-sections.js';
import { createCreditsList } from './detail-aside.js';
import { PAGES, url } from '../core/paths.js';
import { inTextCitation, siteCitation, specimenCitation } from './citation.js';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

// Íconos del prototipo. Son textos fijos escritos aquí (nunca datos de la
// base), por eso se pueden poner con innerHTML.
function icon(svg) {
  const span = el('span');
  span.innerHTML = svg;
  const node = span.firstElementChild;
  node.setAttribute('aria-hidden', 'true');
  return node;
}

const LINE = 'fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
const FACT_ICONS = {
  date: `<svg viewBox="0 0 24 24" ${LINE}><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>`,
  place: `<svg viewBox="0 0 24 24" ${LINE}><path d="M12 21s7-6.5 7-12a7 7 0 0 0-14 0c0 5.5 7 12 7 12z"/><circle cx="12" cy="9" r="2.5"/></svg>`,
  altitude: `<svg viewBox="0 0 24 24" ${LINE}><path d="m3 20 6-11 4 6 2-3 6 8z"/></svg>`,
  site: `<svg viewBox="0 0 24 24" ${LINE}><path d="M5 19c0-9 6-14 15-14 0 9-5 15-14 15"/><path d="M5 19 13 11"/></svg>`,
};

// Relleno verde y borde verde oscuro, como el prototipo.
const FILL = 'fill="#1F6B4A" stroke="#143F2C" stroke-width="1.4" stroke-linejoin="round"';
const TRAIT_ICONS = {
  pileus: `<svg width="38" height="38" viewBox="0 0 40 40" fill="none"><path d="M5 19C5 11 11.5 6 20 6S35 11 35 19C35 20 34 20.5 33 20.5H7C6 20.5 5 20 5 19Z" ${FILL}/><path d="M17 21.5L16 33.5C18.5 34.5 21.5 34.5 24 33.5L23 21.5Z" stroke="#C4AE93" stroke-width="1.4"/></svg>`,
  hymenophore: `<svg width="38" height="38" viewBox="0 0 40 40" fill="none"><path d="M7 20.5H33L25 24.5H15Z" ${FILL}/></svg>`,
  stipe: `<svg width="38" height="38" viewBox="0 0 40 40" fill="none"><path d="M17 21.5L16 33.5C18.5 34.5 21.5 34.5 24 33.5L23 21.5Z" ${FILL}/></svg>`,
  spores: `<svg width="38" height="38" viewBox="0 0 40 40" fill="none"><ellipse cx="20" cy="30" rx="12" ry="4" ${FILL}/></svg>`,
  structures: `<svg width="38" height="38" viewBox="0 0 40 40" fill="none"><path d="M14.6 24.5C18 27 22 27 25.4 24.5" fill="#FBB92A" stroke="#143F2C" stroke-width="1.4"/></svg>`,
  growth: `<svg width="38" height="38" viewBox="0 0 40 40" fill="none"><path d="M5.5 22C5.5 17 9 14.5 12.5 14.5S19.5 17 19.5 22Z" ${FILL}/><path d="M14 18C14 11 18.5 8 23 8S32 11 32 18Z" ${FILL}/></svg>`,
  senses: `<svg width="38" height="38" viewBox="0 0 40 40" fill="none" stroke="#1F6B4A" stroke-width="1.6" stroke-linecap="round"><path d="M13 31c-3-4 3-6 0-10s3-6 0-10M20 31c-3-4 3-6 0-10s3-6 0-10M27 31c-3-4 3-6 0-10s3-6 0-10"/></svg>`,
};

// ---------- Nombre ----------

// Solo se muestra el taxón si la identificación llegó a género o especie.
// Es la misma regla que usa public_specimen para 'name': con "Por
// verificar" se ve lo que anotó el equipo ("¿Xylaria?"), no un taxón que
// todavía nadie confirmó.
function confirmedTaxon({ taxon, identification_status }) {
  return ['genus', 'species'].includes(identification_status) ? taxon : null;
}

// Devuelve el nombre en texto, para el título de la pestaña y los alt.
export function profileTitle(specimen) {
  const taxon = confirmedTaxon(specimen);
  const section = el('section', 'profile-title');

  // "AGARICALES · MYCENACEAE"
  const taxa = [taxon?.order, taxon?.family].filter(Boolean);
  if (taxa.length) section.append(el('p', 'profile-title__taxa', taxa.join(' · ')));

  const name = el('h1', 'profile-title__name');
  // Sin taxón confirmado, specimen.name es el texto de campo (o null).
  const scientific = fillSpecimenName(name, { taxon, identification_text: specimen.name });
  name.classList.toggle('profile-title__name--scientific', scientific);
  section.append(name);

  const meta = el('p', 'profile-title__meta');
  const status = specimen.identification_status;
  meta.append(el('span', `profile-ident profile-ident--${status}`, IDENTIFICATION_STATUS[status]));
  if (specimen.identified_on) {
    meta.append(el('span', '', `Identificada el ${formatDate(specimen.identified_on)}`));
  }
  section.append(meta);

  return { section, name: name.textContent };
}

// ---------- Datos rápidos ----------

function fact(iconName, label, value) {
  const item = el('div', 'profile-fact');
  item.append(icon(FACT_ICONS[iconName]), el('dt', '', label), el('dd', '', value));
  return item;
}

export function profileFacts(specimen) {
  const place = [specimen.canton, specimen.province].filter(Boolean).join(', ');
  const altitude = altitudeText(specimen);

  const facts = el('dl', 'profile-facts');
  if (specimen.collected_on)
    facts.append(fact('date', 'Recolecta', formatDate(specimen.collected_on)));
  if (place) facts.append(fact('place', 'Lugar', place));
  if (altitude) facts.append(fact('altitude', 'Altitud', altitude));
  return facts.children.length ? facts : null;
}

// ---------- Botones ----------

const DOWNLOAD_ICON = `<svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" ${LINE}><path d="M12 4v11M7 11l5 5 5-5M5 20h14"/></svg>`;

// Las miniaturas que no se han visto todavía no se descargaron (loading
// lazy) y saldrían en blanco en el PDF: se piden y se esperan antes de
// imprimir. Con mala señal no se espera más de 3 segundos.
async function printProfile() {
  const pending = [...document.querySelectorAll('img[loading="lazy"]')];
  for (const img of pending) img.loading = 'eager';
  await Promise.race([
    Promise.allSettled(pending.map((img) => img.decode())),
    new Promise((resolve) => setTimeout(resolve, 3000)),
  ]);
  window.print();
}

export function profileActions() {
  const catalog = el('a', 'profile-actions__link', 'Ver catálogo');
  catalog.href = url(PAGES.catalog);

  const actions = el('div', 'profile-actions');
  actions.append(catalog);
  return actions;
}

// Solo para el equipo: ficha.js lo agrega cuando hay sesión.
// "Descargar PDF" abre la ventana de imprimir, que en computadoras y
// celulares permite guardar como PDF: no hace falta ninguna librería.
// Lo que sale en el papel está en @media print, en public-profile.css.
export function pdfButton() {
  const pdf = el('button', 'btn btn--outline');
  pdf.type = 'button';
  pdf.append(icon(DOWNLOAD_ICON), 'Descargar PDF');
  pdf.addEventListener('click', printProfile);
  return pdf;
}

// ---------- Secciones con título ----------

function section(title, ...children) {
  const node = el('section', 'profile-section');
  node.append(el('h2', 'profile-section__title', title), ...children);
  return node;
}

// Cómo reconocerlo: las partes del hongo, con los textos de la
// observación en laboratorio y del registro de campo.
export function traitsSection({ lab, field }) {
  const rows = [
    ['pileus', 'Píleo', lab?.pileus],
    ['hymenophore', 'Himenóforo', lab?.hymenophore],
    ['stipe', 'Pie', lab?.stipe],
    ['structures', 'Estructuras asociadas', lab?.associated_structures],
    ['spores', 'Esporada', field?.spore_print],
    ['growth', 'Crecimiento', field?.growth_habit],
    ['senses', 'Características organolépticas', lab?.organoleptic],
  ].filter(([, , value]) => value);
  if (!rows.length) return null;

  // Cada fila es <div><dt>ícono + parte</dt><dd>texto</dd></div>: dentro
  // de un <dl> solo pueden ir <dt> y <dd> (o un <div> con solo esos dos).
  // El ícono va dentro del <dt> y el CSS lo pone a la izquierda.
  const list = el('dl', 'profile-traits');
  for (const [iconName, label, value] of rows) {
    const iconWrap = el('span', 'profile-trait__icon');
    iconWrap.append(icon(TRAIT_ICONS[iconName]));
    const term = el('dt');
    term.append(iconWrap, label);
    const item = el('div', 'profile-trait');
    item.append(term, el('dd', '', value));
    list.append(item);
  }
  return section('Cómo reconocerlo', list);
}

// En el campo: cómo y dónde se encontró.
// "Usos" no se muestra mientras la UNED no lo confirme (plan de mejoras,
// 3.4): en una ficha abierta podría leerse como permiso para consumirlo.
export function fieldSection({ field, substrate, environmental_conditions }) {
  const rows = [
    ['Sustrato', substrate],
    ['Ubicación en el sitio', field?.forest_location],
    ['Forma general', field?.body_shape],
    ['Color en fresco', field?.color_fresh],
    ['Color manipulado', field?.color_handled],
    ['Olor en fresco', field?.odor_fresh],
    ['Olor colectado', field?.odor_collected],
    ['Cuerpos fructíferos', field?.fruiting_body_count],
    ['Condiciones ambientales', environmental_conditions],
  ].filter(([, value]) => value);
  if (!rows.length) return null;

  const list = el('dl', 'profile-list');
  for (const [label, value] of rows) {
    const row = el('div');
    row.append(el('dt', '', label), el('dd', '', value));
    list.append(row);
  }
  return section('En el campo', list);
}

// Equipo: quién colectó, identificó, describió y fotografió (los
// científicos exigen que se vea), y el sitio colaborador si la persona
// propietaria aceptó el reconocimiento público (allows_public_credit).
export function teamSection(people, siteName) {
  const list = createCreditsList(people);
  if (!list && !siteName) return null;

  const children = [];
  if (list) {
    const card = el('div', 'profile-team');
    card.append(list);
    children.push(card);
  }
  if (siteName) {
    const site = el('div', 'profile-site');
    const text = el('div');
    text.append(el('span', '', 'Sitio colaborador'), el('strong', '', siteName));
    site.append(icon(FACT_ICONS.site), text);
    children.push(site);
  }
  return section('Equipo', ...children);
}

// Aviso fijo en toda ficha (plan de mejoras, 3.4).
export function profileWarning() {
  const box = el('aside', 'profile-warning');
  box.setAttribute('aria-label', 'Aviso');
  box.append(
    el('strong', '', 'Esta ficha es material de estudio.'),
    'No use esta información para decidir si un hongo es comestible.'
  );
  return box;
}

// ---------- Dónde se encontró ----------

// El mapa se carga hasta que la persona llega a esta parte: Leaflet pesa y
// con la señal de campo retrasaría la ficha. Quien no baja tampoco le pide
// nada a OpenStreetMap.
export function mapSection({ area }) {
  if (!area) return null;

  const box = el('div', 'profile-map');
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', 'Mapa de la zona aproximada');
  const note = el(
    'p',
    'profile-map__note',
    `Zona aproximada, en un radio de unos ${area.radius_km} km. El punto exacto no se publica, para proteger el sitio.`
  );

  const observer = new IntersectionObserver(
    async ([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      try {
        const { createAreaMap } = await import('../location/area-map.js');
        createAreaMap(box, area);
      } catch (error) {
        console.error('No se pudo cargar el mapa', error);
        box.textContent = 'No se pudo cargar el mapa.';
      }
    },
    { rootMargin: '200px' }
  );
  observer.observe(box);

  const node = section('Dónde se encontró', box, note);
  node.classList.add('profile-section--map');
  return node;
}

// ---------- Cómo citar ----------

export function citationSection(specimen, address) {
  // APA pone el título en cursiva. Sin nombre científico va todo en cursiva;
  // con él, "sp." queda derecho, como se escribe en biología.
  const taxon = confirmedTaxon(specimen);
  const name = el(taxon?.genus ? 'span' : 'i');
  fillSpecimenName(name, { taxon, identification_text: specimen.name });

  const text = el('p', 'profile-cite__text');
  text.append(...specimenCitation(specimen, name, address));

  const button = el('button', 'btn btn--outline', 'Copiar cita');
  button.type = 'button';
  const status = el('span', 'profile-cite__status');
  status.setAttribute('role', 'status');
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(text.textContent);
      status.textContent = 'Cita copiada';
    } catch {
      status.textContent = 'No se pudo copiar. Seleccione el texto.';
    }
  });

  const actions = el('div', 'profile-cite__actions');
  actions.append(button, status);
  const card = el('div', 'profile-cite');
  card.append(text, el('p', 'profile-cite__note', inTextCitation(specimen)), actions);
  return section('Cómo citar (APA 7)', card);
}

// ---------- Derechos ----------

// Texto del equipo de la UNED, debajo del aviso de no consumo. Habla de toda
// la página web, por eso termina con la cita del sitio; la del hongo va arriba.
export function rightsNotice() {
  const cite = el('p', 'profile-cite__text');
  cite.append(...siteCitation(new URL(url(''), window.location.origin).href));

  const box = el('aside', 'profile-warning profile-rights');
  box.setAttribute('aria-label', 'Derechos de uso');
  box.append(
    el(
      'p',
      '',
      'Prohibida la reproducción no autorizada por cualquier medio, mecánico o electrónico, del contenido total o parcial de esta página web.'
    ),
    el('p', '', 'Página con fines educativos. Prohibida su reproducción.'),
    el('p', '', 'Se puede citar con formato APA 7:'),
    cite
  );
  return box;
}
