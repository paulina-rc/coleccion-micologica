// Columna derecha del detalle: la etiqueta "Determinavit" (taxonomía,
// como las etiquetas de herbario) y la autoría. Los científicos exigen
// que se vea quién colectó, identificó, describió y fotografió
// (contexto-diseno.md, 3b).
//
// La lista de autoría (createCreditsList) también la usa la ficha pública
// del QR: así las dos dicen lo mismo de cada persona.
import '../css/credits.css';
import { IDENTIFICATION_STATUS, formatDate } from '../core/labels.js';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

// ---------- Determinavit ----------

function taxonRow(label, value, science = false) {
  const dd = el('dd', science ? 'determinavit__science' : '', value || '—');
  if (!value) dd.classList.add('is-empty');
  return [el('dt', '', label), dd];
}

export function determinavitCard(specimen, identifiers = []) {
  const { taxon, identification_status, identification_text, identified_on } = specimen;
  const section = el('section', 'determinavit');
  section.setAttribute('aria-label', 'Determinavit: identificación');

  const head = el('div', 'determinavit__head');
  head.append(
    el('span', '', 'Determinavit'),
    el(
      'span',
      `ident ident--${identification_status}`,
      IDENTIFICATION_STATUS[identification_status]
    )
  );

  const rows = el('dl', 'determinavit__rows');
  rows.append(
    ...taxonRow('Orden', taxon?.taxon_order),
    ...taxonRow('Familia', taxon?.family),
    ...taxonRow('Género', taxon?.genus, true),
    ...taxonRow('Especie', taxon ? taxon.species || 'sp.' : '', true),
    ...taxonRow('Autoridad', taxon?.authority)
  );

  section.append(head, rows);

  // Lo que anotó el equipo en campo se guarda siempre tal cual, aunque ya
  // haya taxón: sirve para revisar de dónde salió la identificación.
  if (identification_text) {
    const field = el('p', 'determinavit__field');
    field.append(el('span', '', 'En campo: '), identification_text);
    section.append(field);
  }

  // Pie como en las etiquetas de herbario: "Det. M. Mata · 7 nov 2026"
  const foot = el('div', 'determinavit__foot');
  foot.append(
    el('span', '', identifiers.length ? `Det. ${identifiers.join(', ')}` : 'Det. —'),
    el('span', '', formatDate(identified_on))
  );
  section.append(foot);

  return section;
}

// ---------- Autoría ----------

// Cómo se lee cada rol junto al nombre: "Colectó · describió".
const ROLE_VERBS = {
  collector: 'Colectó',
  co_investigator: 'Coinvestigó',
  identifier: 'Identificó',
  describer: 'Describió',
  photographer: 'Fotografió',
};

// Iniciales para el círculo: "S. Valerio" → "SV".
function initials(name) {
  return name
    .split(/[\s.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
}

// people: { collector: ['S. Valerio'], identifier: [...] }.
// Una fila por persona con todos sus roles, en el orden de ROLE_VERBS y,
// dentro de cada rol, en el orden en que se escribieron los nombres.
// Devuelve null si no hay ningún crédito.
export function createCreditsList(people) {
  const byPerson = new Map();
  for (const role of Object.keys(ROLE_VERBS)) {
    for (const name of people[role] ?? []) {
      if (!byPerson.has(name)) byPerson.set(name, []);
      byPerson.get(name).push(ROLE_VERBS[role]);
    }
  }
  if (!byPerson.size) return null;

  const list = el('ul', 'credits');
  let index = 0;
  for (const [name, roles] of byPerson) {
    const item = el('li', 'credits__item');
    // Tres colores que se turnan, como el prototipo. Son solo decoración:
    // el nombre y el rol van siempre escritos.
    const avatar = el('span', `credits__avatar credits__avatar--${index % 3}`, initials(name));
    avatar.setAttribute('aria-hidden', 'true');
    const text = el('div');
    // "Colectó · describió": solo el primer rol con mayúscula.
    const rolesText = roles.map((role, i) => (i ? role.toLowerCase() : role)).join(' · ');
    text.append(el('span', 'credits__roles', rolesText), el('span', 'credits__name', name));
    item.append(avatar, text);
    list.append(item);
    index += 1;
  }
  return list;
}

export function creditsCard(people) {
  const section = el('section', 'card detail-card');
  section.append(
    el('h2', 'card__title', 'Autoría'),
    createCreditsList(people) ?? el('p', 'detail-empty', 'Sin créditos registrados.')
  );
  return section;
}
