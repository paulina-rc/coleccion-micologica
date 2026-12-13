// Sitios, giras y resumen de la importación del Excel del equipo.
// Toma lo que devuelve parseRow() (parse-row.js) y deja las filas con la
// forma de "rows" de POST /imports (backend/src/Services/ImportService.php).
//
// Funciones puras: no tocan la página ni llaman a la API.

// ---------- Sitios ----------

// El equipo escribe el mismo sitio de varias formas ("San Vicente P.N.
// Juan Castro Blanco", "Rancho Alegre, San Vicente"). Cada regla junta
// las formas de un sitio: la parte que coincide con una de sus formas es
// el sitio y lo que sobra del texto va a la localidad, para no perder
// datos. Las formas se escriben normalizadas (ver normalize): sin
// tildes, en minúsculas y sin puntos.
// Para agregar un sitio: una regla más, con su nombre y sus formas.
// Si una forma contiene a otra, va primero la más larga.
const SITE_RULES = [
  { site: 'P.N. Juan Castro Blanco', forms: ['pn juan castro blanco', 'juan castro blanco'] },
  // Distinto de Juan Castro Blanco aunque los dos estén en San Vicente
  // (decisión del equipo del 14 nov).
  { site: 'Hideaway', forms: ['hotel hideaway', 'hotel hideway', 'hideaway', 'hideway'] },
  { site: 'Proyecto Asís', forms: ['proyecto asis'] },
  { site: 'El Tucanito', forms: ['el tucanito'] },
  { site: "Finca D'Altura", forms: ["finca d'altura"] },
  // Con "sendero" incluido en la forma, esa palabra no queda como localidad.
  { site: 'Rancho Alegre', forms: ['sendero rancho alegre', 'rancho alegre'] },
  { site: 'CITTED', forms: ['citted'] },
  { site: 'Finca Maracuyá Don Jesús', forms: ['finca maracuya don jesus'] },
  { site: 'Casa de Rox', forms: ['casa de rox'] },
  { site: 'Hotel Lomas del Volcán', forms: ['hotel lomas del volcan'] },
];

// Normaliza carácter por carácter y recuerda de qué posición del texto
// original salió cada uno. Así, cuando una forma coincide en el texto
// normalizado, se puede cortar el texto ORIGINAL (con sus tildes y
// mayúsculas) para la localidad.
function normalize(text) {
  let value = '';
  const origin = [];
  for (let i = 0; i < text.length; i += 1) {
    let char = text[i].normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    if (char === '.') continue; // "P.N." y "P.N" → "pn"
    if (char === '’') char = "'";
    if (/\s/.test(char)) {
      if (value === '' || value.endsWith(' ')) continue; // espacios colapsados
      char = ' ';
    }
    value += char;
    origin.push(i);
  }
  return { value, origin };
}

// Posición de la forma en el texto normalizado, solo como palabra entera:
// "citted" coincide en "CITTED-Bosque demostrativo", no dentro de otra
// palabra.
function findForm(value, form) {
  let index = value.indexOf(form);
  while (index !== -1) {
    const before = value.charAt(index - 1);
    const after = value.charAt(index + form.length);
    if (!/[a-z0-9]/.test(before) && !/[a-z0-9]/.test(after)) return index;
    index = value.indexOf(form, index + 1);
  }
  return -1;
}

// Separadores que quedan sueltos al quitar el sitio: ", San Vicente",
// ". Sector "perezosos"", "-Bosque demostrativo", "/ La Perla".
const EDGE_SEPARATORS = /^[\s,.\-/]+|[\s,.\-/]+$/g;

// "Proyecto Asís. Sector "perezosos"" → { site_name: 'Proyecto Asís',
// locality: 'Sector "perezosos"', known: true }
// known = false: el sitio no está en la tabla y se va a crear uno nuevo
// con el texto tal cual (la vista previa lo avisa). Sin lugar no se crea
// ningún sitio, así que no hay nada que avisar: known = true.
export function resolvePlace(text) {
  const original = (text ?? '').trim();
  if (!original) return { site_name: null, locality: null, known: true };

  const { value, origin } = normalize(original);
  for (const { site, forms } of SITE_RULES) {
    for (const form of forms) {
      const index = findForm(value, form);
      if (index === -1) continue;

      const start = origin[index];
      const end = origin[index + form.length - 1] + 1;
      const rest = (original.slice(0, start) + ' ' + original.slice(end))
        .replace(/\s+/g, ' ')
        .replace(EDGE_SEPARATORS, '');
      return { site_name: site, locality: rest || null, known: true };
    }
  }

  return { site_name: original.replace(/\s+/g, ' '), locality: null, known: false };
}

// ---------- Giras ----------

// Regla del equipo: una fecha con 2 o más recolectas es una gira; con una
// sola, una colecta suelta. No se usa la columna "Equipo de campo" para
// decidirlo porque en el Excel es igual en todas las filas ("M. Mata y
// S. Valerio"), también en las colectas sueltas: no distingue nada.
export function markTrips(rows) {
  const perDate = new Map();
  for (const row of rows) {
    if (row.collected_on) perDate.set(row.collected_on, (perDate.get(row.collected_on) ?? 0) + 1);
  }
  return rows.map((row) => ({
    ...row,
    is_trip: Boolean(row.collected_on) && perDate.get(row.collected_on) >= 2,
  }));
}

// ---------- Resumen para la vista previa ----------

// Nombre científico como lo arma la base (columna generada de taxa):
// género + " sp." o género + epíteto.
function scientificName({ genus, species }) {
  return species ? `${genus} ${species}` : `${genus} sp.`;
}

// [{ name, count }] ordenado por nombre
function countBy(values) {
  const counts = new Map();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => a.name.localeCompare(b.name, 'es'));
}

function buildSummary(rows, places) {
  const sites = countBy(rows.map((row) => row.site_name).filter(Boolean)).map((site) => ({
    ...site,
    known: places.get(site.name),
  }));

  const trips = countBy(rows.filter((row) => row.is_trip).map((row) => row.collected_on)).map(
    ({ name, count }) => ({ date: name, count })
  );

  const loose = rows
    .filter((row) => !row.is_trip)
    .map((row) => ({ code: row.code, date: row.collected_on }));

  // Las personas que se van a buscar o crear en people, por nombre exacto
  // (el crédito no se normaliza). El equipo de campo solo cuenta en las
  // giras: la API no lo usa en las colectas sueltas.
  const names = new Set();
  for (const row of rows) {
    Object.values(row.people).forEach((list) => list.forEach((name) => names.add(name)));
    if (row.is_trip) row.field_team.forEach((name) => names.add(name));
  }

  return {
    sites,
    trips,
    loose,
    people: [...names].sort((a, b) => a.localeCompare(b, 'es')),
    taxa: countBy(rows.filter((row) => row.taxon).map((row) => scientificName(row.taxon))),
  };
}

// ---------- Preparar la importación ----------

// parsedResults: lo que devuelve parseRow() para cada fila del Excel.
// { rows, omitted, discarded, warnings, summary }
// rows va tal cual a importSpecimens() (src/api/import.js).
// discarded: muestras descartadas por el equipo, [{ code, reason }].
export function prepareImport(parsedResults) {
  const omitted = { field_code: 0, empty: 0, invalid: 0 };
  const discarded = [];
  const warnings = [];
  const prepared = [];
  // Sitio → ¿estaba en la tabla? Para avisar una sola vez por sitio nuevo.
  const places = new Map();

  for (const { kind, code, row, warnings: rowWarnings, reason } of parsedResults) {
    rowWarnings.forEach((message) => warnings.push({ code, message }));
    if (kind === 'discarded') {
      discarded.push({ code, reason });
      continue;
    }
    if (kind !== 'specimen') {
      omitted[kind] += 1;
      continue;
    }

    const { place, ...data } = row;
    const { site_name, locality, known } = resolvePlace(place);
    if (site_name) places.set(site_name, known);
    if (!known) {
      warnings.push({
        code,
        message: `Lugar de colecta: «${place}» no está en la lista de sitios conocidos; se crea el sitio nuevo "${site_name}".`,
      });
    }
    prepared.push({ ...data, site_name, locality });
  }

  const rows = markTrips(prepared);
  return { rows, omitted, discarded, warnings, summary: buildSummary(rows, places) };
}
