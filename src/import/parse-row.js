// Reglas para leer una fila del Excel del equipo ("Datos 2026") y
// convertirla en la forma que espera la API (POST /imports,
// backend/src/Services/ImportService.php). Esa forma está descrita en el
// encabezado de supabase/06_import_specimens.sql.
//
// Son funciones puras: no tocan la página, no llaman a la API y no
// importan SheetJS. Reciben las celdas tal como las da
// sheet_to_json(hoja, { header: 1, raw: true, defval: null }): las fechas
// y horas llegan como número de serie de Excel y lo demás como texto o
// número. Así se pueden probar solas.
//
// Las reglas salen de revisar el Excel real. La base vuelve a validar al
// importar; aquí se limpia y se avisa, para que la vista previa muestre
// los problemas antes de guardar.
import { parseDecimal, parseAltitude } from '../location/coordinates.js';

// ---------- Encabezados ----------

// Columna → encabezado del Excel. Se busca por nombre y no por posición:
// si el equipo agrega o mueve una columna, la importación sigue sirviendo.
// El encabezado es el inicio del texto: varios traen una explicación
// entre paréntesis ("Tipo de sustrato (madera,...)").
const HEADERS = {
  code: 'Código fotográfico',
  transcriber: 'Tabulador',
  collector: 'Nombre del colector',
  co_investigator: 'Coinvestigadores',
  identifier: 'Identifica',
  date: 'Fecha',
  time: 'Hora',
  field_team: 'Equipo de campo',
  place: 'Lugar de colecta',
  environmental_conditions: 'Condiciones ambientales',
  id: 'ID',
  order: 'Orden',
  substrate: 'Tipo de sustrato',
  altitude: 'Altitud',
  latitude: 'Latitud',
  longitude: 'Longitud',
  humidity: 'Humedad',
  body_shape: 'Forma general',
  color: 'Color en fresco',
  odor: 'Olor en fresco',
  forest_location: 'Ubicación en el bosque',
  fruiting_body_count: 'Cantidad de cuerpos',
  growth_habit: 'Hábito de crecimiento',
  spore_print: 'Mapa espórico',
  pileus: 'Píleo',
  hymenophore: 'Himenóforo',
  stipe: 'Estípite',
  associated_structures: 'Estructuras asociadas',
  organoleptic: 'Características organolépticas',
  observations: 'Observaciones',
};

// "  Píleo (tamaño-forma)  " → "pileo (tamano-forma)"
function normalize(text) {
  return String(text ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

// El encabezado empieza con el nombre buscado y justo después no sigue
// una letra: así "ID" no confunde la columna "Identifica".
function startsWithName(header, name) {
  return header.startsWith(name) && !/[a-z0-9]/.test(header.charAt(name.length));
}

// { columns: { code: 7, ... }, missing: ['Orden', ...] }
export function mapHeaders(headerRow) {
  const headers = headerRow.map(normalize);
  const columns = {};
  const missing = [];
  for (const [key, label] of Object.entries(HEADERS)) {
    const name = normalize(label);
    const index = headers.findIndex((header) => startsWithName(header, name));
    if (index === -1) missing.push(label);
    else columns[key] = index;
  }
  return { columns, missing };
}

// ---------- Texto ----------

// Valores que en el Excel significan "no hay dato". "No aplica", "No
// distintivo", "Ausentes" o "No anotadas" sí son datos (el equipo revisó
// y lo anotó así) y se conservan tal cual.
const EMPTY_VALUES = new Set(['', '-', 'NA']);

// Quita espacios y saltos de línea de los extremos (varias celdas traen
// "Trichaptum sector\n" o "S. Guzmán  "). Un número se pasa a texto.
function cleanText(value) {
  if (value === null || value === undefined) return null;
  const text = String(value).trim();
  return EMPTY_VALUES.has(text.toUpperCase()) ? null : text;
}

// Para mostrar el valor original en una advertencia
function shown(value) {
  return `«${String(value).trim()}»`;
}

// ---------- Personas ----------

// "Liz Corella, Delia Zavala y Jose Soro" → ['Liz Corella', 'Delia Zavala', 'Jose Soro']
// El nombre es el crédito del equipo y no se normaliza: "Jose Soro" y
// "J. Soro" quedan distintos. Un nombre repetido en la misma lista se
// guarda una vez, con advertencia (pasa con "A. Pérez y A. Pérez").
function parsePeople(value, label, warnings) {
  const text = cleanText(value);
  if (!text) return [];

  const names = [];
  for (const part of text.split(/,|\s+y\s+/)) {
    const name = cleanText(part);
    if (!name) continue;
    if (names.includes(name)) {
      warnings.push(`${label}: ${shown(value)} repite "${name}"; se guarda una sola vez.`);
      continue;
    }
    names.push(name);
  }
  return names;
}

// ---------- Fecha y hora ----------

// Día 0 de las fechas de Excel. Se calcula en UTC: con la hora local, la
// zona de Costa Rica (UTC-6) correría la fecha al día anterior.
const EXCEL_EPOCH = Date.UTC(1899, 11, 30);
const DAY_MS = 24 * 60 * 60 * 1000;

const pad = (number) => String(number).padStart(2, '0');

// Devuelve "YYYY-MM-DD" solo si el día existe (no 31/02/2026).
function isoDate(year, month, day) {
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1) return null;
  if (date.getUTCDate() !== day) return null;
  return `${year}-${pad(month)}-${pad(day)}`;
}

// 46140 → "2026-04-28" · "2026-04-28" · "28/04/2026"
function parseDate(value, warnings) {
  if (value === null || value === undefined) return null;

  let result = null;
  if (typeof value === 'number') {
    result = new Date(EXCEL_EPOCH + Math.floor(value) * DAY_MS).toISOString().slice(0, 10);
  } else {
    const text = cleanText(value);
    if (!text) return null;
    const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    const local = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (iso) result = isoDate(Number(iso[1]), Number(iso[2]), Number(iso[3]));
    else if (local) result = isoDate(Number(local[3]), Number(local[2]), Number(local[1]));
  }

  if (!result)
    warnings.push(`${HEADERS.date}: ${shown(value)} no es una fecha válida; queda vacía.`);
  return result;
}

// Hora de 24 h según el sufijo que escribe el equipo.
// 12:xx con "md" o "AM" es mediodía: el equipo escribe así el mediodía
// ("9:30-12:00 md", "11:30-12:00 AM"). Leído como medianoche, la hora de
// fin quedaría antes que la de inicio. Con "PM" se suman 12 a las horas
// de 1 a 11.
function toHour24(hours, suffix) {
  if (suffix === 'pm' && hours >= 1 && hours <= 11) return hours + 12;
  return hours;
}

// "9:30" + sufijo → "09:30", o null si no es una hora
function clockTime(hours, minutes, suffix) {
  if (minutes > 59) return null;
  if (suffix && (hours < 1 || hours > 12)) return null;
  const hour24 = toHour24(hours, suffix);
  if (hour24 > 23) return null;
  return `${pad(hour24)}:${pad(minutes)}`;
}

// Una hora con su sufijo opcional: "9:00", "9:00 am", "4:00 p. m."
const TIME = String.raw`(\d{1,2}):(\d{2})\s*(am|pm|md|a\.\s?m\.|p\.\s?m\.)?`;
const TIME_RANGE = new RegExp(`^${TIME}(?:\\s*-\\s*${TIME})?$`);

// Cada hora del rango puede traer su sufijo; a la que no trae le toca el
// de la otra. Formatos del Excel:
//   "9:00 am-12:00 md"  → 09:00–12:00    "11:40 am-4:00 pm" → 11:40–16:00
//   "8:30 am-12:00 md"  → 08:30–12:00    "11:00 am"         → 11:00
//   "9:30 am-12:00 md"  → 09:30–12:00    "10:00 am"         → 10:00
//   "10:30 am-12:00 md" → 10:30–12:00    "6:30 am"          → 06:30
//   "10:00 am-12:00 md" → 10:00–12:00    "1:00 pm"          → 13:00
//   "9:30-12:00 md"     → 09:30–12:00    "11:00-11:30 a. m." → 11:00–11:30
//   0.41666… (hora de Excel) → 10:00     "-" → vacío, sin advertencia
function parseTime(value, warnings) {
  const none = { time_start: null, time_end: null };
  if (value === null || value === undefined) return none;

  if (typeof value === 'number') {
    // Hora de Excel: fracción del día. Se redondea al minuto.
    const minutes = Math.round(value * 24 * 60);
    if (value >= 0 && value < 1 && minutes < 24 * 60) {
      return {
        time_start: `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`,
        time_end: null,
      };
    }
  } else {
    const text = cleanText(value);
    if (!text) return none;
    const match = text.toLowerCase().match(TIME_RANGE);
    if (match) {
      const [, startHours, startMinutes, startMark, endHours, endMinutes, endMark] = match;
      const startSuffix = (startMark ?? endMark)?.replace(/[.\s]/g, '');
      const endSuffix = (endMark ?? startMark)?.replace(/[.\s]/g, '');
      const start = clockTime(Number(startHours), Number(startMinutes), startSuffix);
      const end = endHours ? clockTime(Number(endHours), Number(endMinutes), endSuffix) : null;
      // "HH:MM" se compara bien como texto. La API rechaza el fin antes del inicio.
      const valid = start && (!endHours || (end && end >= start));
      if (valid) return { time_start: start, time_end: end };
    }
  }

  warnings.push(`${HEADERS.time}: ${shown(value)} no se entiende como hora; queda vacía.`);
  return none;
}

// ---------- Altitud y coordenadas ----------

// 1700 → 1700–1700 · "1700-1800" o " 1700 - 1800" → 1700–1800
function parseAltitudeCell(value, warnings) {
  const none = { altitude_min: null, altitude_max: null };
  const text = cleanText(value);
  if (!text) return none;

  const range = text.match(/^(\d+)\s*-\s*(\d+)$/);
  const min = range ? Number(range[1]) : parseAltitude(text);
  const max = range ? Number(range[2]) : min;

  if (Number.isNaN(min) || max < min) {
    warnings.push(`${HEADERS.altitude}: ${shown(value)} no es una altitud válida; queda vacía.`);
    return none;
  }
  return { altitude_min: min, altitude_max: max };
}

// " - 84.37510" → -84.3751. Devuelve null si está vacía y NaN si no se
// puede usar: hay celdas sin punto decimal (-843858433) y no se adivina
// dónde iba el punto, así que fuera de rango cuenta como inválida.
function parseCoordinate(value, limit) {
  const text = cleanText(value);
  if (!text) return null;
  const number = parseDecimal(text.replace(/\s+/g, ''));
  return Number.isNaN(number) || Math.abs(number) > limit ? NaN : number;
}

// Una sola advertencia por fila, con el valor que falló. Si una de las
// dos no sirve, la fila queda sin coordenadas: 06 rechaza la latitud sin
// longitud (o al revés).
function parseCoordinates(latValue, lonValue, warnings) {
  const latitude = parseCoordinate(latValue, 90);
  const longitude = parseCoordinate(lonValue, 180);
  const none = { latitude: null, longitude: null };

  const failed = [];
  if (Number.isNaN(latitude))
    failed.push(`${HEADERS.latitude} ${shown(latValue)} (entre -90 y 90)`);
  if (Number.isNaN(longitude)) {
    failed.push(`${HEADERS.longitude} ${shown(lonValue)} (entre -180 y 180)`);
  }
  if (failed.length) {
    const verb = failed.length > 1 ? 'no son válidas' : 'no es válida';
    warnings.push(`Coordenadas: ${failed.join(' y ')} ${verb}; la fila queda sin coordenadas.`);
    return none;
  }

  if ((latitude === null) !== (longitude === null)) {
    const missing = latitude === null ? HEADERS.latitude : HEADERS.longitude;
    warnings.push(`Coordenadas: falta la ${missing.toLowerCase()}; la fila queda sin coordenadas.`);
    return none;
  }
  return { latitude, longitude };
}

// ---------- Identificación ----------

// Nombre del género: una palabra con mayúscula inicial, solo letras.
const GENUS = '([A-Z][a-z]+)';
// "Ganoderma sp." o "Crepidotus sp" (lo que sigue se ignora:
// "Ganoderma sp. (hongos repisa)")
const GENUS_SP = new RegExp(`^${GENUS}\\s+sp\\.?(?:\\s|$)`);
// "Gymnopus dryophilus"
const GENUS_SPECIES = new RegExp(`^${GENUS}\\s+([a-z]+)$`);
// "Ganoderma ¿australe?": la duda es solo de la especie. Entre los signos
// solo se aceptan minúsculas: en "Trametes ¿Ganoderma?" la duda es el género.
const GENUS_UNSURE_SPECIES = new RegExp(`^${GENUS}\\s+(?:sp\\.?\\s*)?¿[a-z.\\s]+\\?`);

// identification_text guarda el texto original (limpio): es lo que anotó
// el equipo y sirve para revisar de dónde salió el taxón. Solo se le agrega
// el orden cuando no hay taxón donde guardarlo.
function parseIdentification(idValue, orderValue, warnings) {
  const text = cleanText(idValue);
  let order = cleanText(orderValue);

  // En hongos los órdenes terminan en -ales (código de nomenclatura):
  // "Polyporales", "Agaricales". Lo que no termina así no se guarda,
  // porque taxa es un catálogo compartido: un orden equivocado pasaría a
  // todas las recolectas de ese género.
  if (order && !/ales$/i.test(order)) {
    warnings.push(
      `${HEADERS.order}: ${shown(orderValue)} no parece un orden (los órdenes terminan en -ales); no se guarda.`
    );
    order = null;
  }

  const result = {
    identification_text: text,
    identification_status: 'unidentified',
    taxon: null,
  };

  if (!text || text === '?') {
    // sin identificar
  } else if (/[¿?]|\*\*/.test(text)) {
    // "¿Fomitopsis?" o "Ganoderma**": el equipo marca así lo que no es seguro.
    // Si el género quedó fuera de la duda, se guarda hasta género.
    result.identification_status = 'to_verify';
    const genus = text.match(GENUS_UNSURE_SPECIES)?.[1];
    if (genus) result.taxon = { genus, species: null, order };
  } else if (GENUS_SP.test(text)) {
    result.identification_status = 'genus';
    result.taxon = { genus: text.match(GENUS_SP)[1], species: null, order };
  } else if (GENUS_SPECIES.test(text)) {
    const [, genus, species] = text.match(GENUS_SPECIES);
    result.identification_status = 'species';
    result.taxon = { genus, species, order };
  } else {
    warnings.push(
      `${HEADERS.id}: ${shown(idValue)} no es género ni especie; queda sin identificar y el texto se conserva.`
    );
  }

  // El orden vive en el taxón. Sin taxón se anota en el texto, para que el
  // dato del equipo no se pierda: "¿Fomitopsis? · Orden: Polyporales".
  if (order && !result.taxon) {
    result.identification_text = [text, `Orden: ${order}`].filter(Boolean).join(' · ');
  }
  return result;
}

// ---------- Color y olor ----------

// "café/ café oscuro" → ["café", "café oscuro"]. La columna junta los dos
// datos del formulario: en fresco antes de "/", manipulado (o colectado)
// después. Sin "/" todo es "en fresco".
function splitFresh(value) {
  const text = cleanText(value);
  if (!text) return [null, null];
  const slash = text.indexOf('/');
  if (slash === -1) return [text, null];
  return [cleanText(text.slice(0, slash)), cleanText(text.slice(slash + 1))];
}

// ---------- Fila ----------

const SPECIMEN_CODE = /^CITTED-\d{4}$/;

// Códigos que el equipo descartó: están en el Excel, pero no son
// recolectas. No es un error del archivo, así que no lleva advertencia; la
// vista previa muestra el motivo.
const DISCARDED_CODES = { 'CITTED-0000': 'Código 0000: muestra descartada' };

// { kind, code, row, warnings }
// kind: 'specimen' (CITTED-####), 'field_code' (M##: no entra en esta
// importación), 'empty' (sin código) o 'invalid' (otro texto en la
// columna del código, para que la vista previa lo muestre y no se pierda
// sin aviso) o 'discarded' (muestra descartada, con su motivo en reason).
// Solo 'specimen' trae row.
export function parseRow(cells, columns) {
  const cell = (key) => (columns[key] === undefined ? null : (cells[columns[key]] ?? null));
  const warnings = [];

  // Hay códigos con espacios antes ("    CITTED-0051")
  const code = cleanText(cell('code'));
  if (!code) return { kind: 'empty', code: null, row: null, warnings };
  if (code.startsWith('M')) return { kind: 'field_code', code, row: null, warnings };
  if (!SPECIMEN_CODE.test(code)) {
    warnings.push(`${HEADERS.code}: ${shown(cell('code'))} no tiene el formato CITTED-0000.`);
    return { kind: 'invalid', code, row: null, warnings };
  }

  if (DISCARDED_CODES[code]) {
    return { kind: 'discarded', code, row: null, warnings, reason: DISCARDED_CODES[code] };
  }

  // CITTED-0023 solo trae el código: se avisa para que el equipo lo revise.
  const hasData = Object.keys(columns).some((key) => key !== 'code' && cleanText(cell(key)));
  if (!hasData)
    warnings.push(`${HEADERS.code}: la fila solo tiene el código, sin ningún otro dato.`);

  const [colorFresh, colorHandled] = splitFresh(cell('color'));
  const [odorFresh, odorCollected] = splitFresh(cell('odor'));

  const row = {
    code,
    collected_on: parseDate(cell('date'), warnings),
    ...parseTime(cell('time'), warnings),
    // Texto original del lugar: sitio y localidad los separa el paso siguiente
    place: cleanText(cell('place')),
    environmental_conditions: cleanText(cell('environmental_conditions')),
    substrate: cleanText(cell('substrate')),
    observations: cleanText(cell('observations')),
    transcriber: cleanText(cell('transcriber')),
    ...parseCoordinates(cell('latitude'), cell('longitude'), warnings),
    ...parseAltitudeCell(cell('altitude'), warnings),
    ...parseIdentification(cell('id'), cell('order'), warnings),
    people: {
      collector: parsePeople(cell('collector'), HEADERS.collector, warnings),
      co_investigator: parsePeople(cell('co_investigator'), HEADERS.co_investigator, warnings),
      identifier: parsePeople(cell('identifier'), HEADERS.identifier, warnings),
    },
    field_team: parsePeople(cell('field_team'), HEADERS.field_team, warnings),
    field: {
      body_shape: cleanText(cell('body_shape')),
      color_fresh: colorFresh,
      color_handled: colorHandled,
      odor_fresh: odorFresh,
      odor_collected: odorCollected,
      forest_location: cleanText(cell('forest_location')),
      fruiting_body_count: cleanText(cell('fruiting_body_count')),
      growth_habit: cleanText(cell('growth_habit')),
      spore_print: cleanText(cell('spore_print')),
      humidity: cleanText(cell('humidity')),
    },
    lab: {
      pileus: cleanText(cell('pileus')),
      hymenophore: cleanText(cell('hymenophore')),
      stipe: cleanText(cell('stipe')),
      associated_structures: cleanText(cell('associated_structures')),
      organoleptic: cleanText(cell('organoleptic')),
    },
  };

  return { kind: 'specimen', code, row, warnings };
}
