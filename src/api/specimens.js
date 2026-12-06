// Recolectas: listado, guardar y cargar para editar.
// Igual que el resto de src/api/: las páginas no llaman a Supabase directamente.
import { supabase } from '../core/supabase.js';

// Guarda el formulario completo con save_specimen (05_save_specimen.sql),
// que escribe todas las tablas en una sola transacción.
// code = null → recolecta nueva; 'CITTED-0077' → edita esa.
// Devuelve el código asignado. Si la base rechaza un dato, el error trae
// code '22023' y un mensaje en español listo para mostrar.
export async function saveSpecimen(code, data) {
  const { data: savedCode, error } = await supabase.rpc('save_specimen', {
    p_code: code,
    p_data: data,
  });
  if (error) throw error;
  return savedCode;
}

// Columnas del listado: solo lo que muestra cada tarjeta y lo que usan
// la búsqueda y los filtros. Las descripciones largas no se traen aquí.
const LIST_SELECT = `
  code, collected_on, locality, identification_text,
  identification_status, publication_status,
  taxa ( taxon_order, family, genus, species, scientific_name ),
  trips ( id, name, started_on ),
  sites ( id, name ),
  photos ( id, kind, position, storage_path )`;

// Supabase devuelve como máximo 1000 filas por consulta (max-rows).
// Se pide por páginas para que el listado no se corte en silencio
// cuando la colección pase de 1000 recolectas.
const PAGE_SIZE = 1000;

// Orden de los tipos de foto para elegir la portada de la tarjeta:
// la primera de campo; si no hay, la primera de laboratorio, etc.
const COVER_ORDER = ['field', 'lab', 'detail'];

function coverPhoto(photos) {
  return (
    [...photos].sort(
      (a, b) => COVER_ORDER.indexOf(a.kind) - COVER_ORDER.indexOf(b.kind) || a.position - b.position
    )[0] ?? null
  );
}

// Todas las recolectas que la cuenta puede ver, de la más nueva a la
// más antigua (por código). La búsqueda y los filtros se hacen en el
// navegador sobre esta lista: con unos cientos de recolectas es más
// rápido que preguntar a Supabase cada vez que se escribe una letra,
// y los contadores de los filtros salen sin consultas extra.
export async function listSpecimens() {
  const rows = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from('specimens')
      .select(LIST_SELECT)
      .order('code', { ascending: false })
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw error;
    rows.push(...data);
    if (data.length < PAGE_SIZE) break;
  }

  return rows.map(toListItem);
}

// Forma que usa la tarjeta (specimen-card.js). La usan el listado y
// "Otras recolectas del mismo taxón" del detalle.
function toListItem({ taxa, trips, sites, photos, ...specimen }) {
  return { ...specimen, taxon: taxa, trip: trips, site: sites, cover: coverPhoto(photos) };
}

// Cuántas se muestran en el detalle: una fila de tarjetas en computadora.
// Si hay más, el detalle enlaza al listado con la búsqueda hecha.
export const SAME_TAXON_LIMIT = 5;

// Otras recolectas del mismo taxón, sin la que se está viendo. Se pide una
// de más para saber si hay que mostrar el enlace "Ver todas".
export async function listSpecimensByTaxon(taxonId, exceptCode) {
  const { data, error } = await supabase
    .from('specimens')
    .select(LIST_SELECT)
    .eq('taxon_id', taxonId)
    .neq('code', exceptCode)
    .order('code', { ascending: false })
    .limit(SAME_TAXON_LIMIT + 1);
  if (error) throw error;
  return data.map(toListItem);
}

// Columnas de specimens que usa el formulario. Se nombran una por una
// (no "*") para no traer lo que el formulario no necesita, como qr_token.
const SPECIMEN_COLUMNS = `
  code, trip_id, site_id, locality, collected_on, time_start, time_end,
  environmental_conditions, latitude, longitude, coordinate_precision,
  altitude_min, altitude_max, substrate, uses, identification_text,
  identification_status, identified_on, cabinet, shelf, box, observations,
  publication_status`;

// Las tablas relacionadas vienen en la misma consulta: Supabase las une
// por sus llaves foráneas. field_descriptions y lab_descriptions tienen
// specimen_id como llave primaria, así que llegan como un objeto (o null),
// no como lista.
const SELECT = `${SPECIMEN_COLUMNS},
  taxa ( taxon_order, family, genus, species, authority ),
  field_descriptions ( body_shape, color_fresh, color_handled, odor_fresh, odor_collected,
    forest_location, fruiting_body_count, growth_habit, spore_print, humidity ),
  lab_descriptions ( pileus, hymenophore, stipe, associated_structures, organoleptic, described_on ),
  person_specimen ( role, position, people ( credit_name ) )`;

// Carga una recolecta con la MISMA forma que arma readForm() para
// guardarla (la que espera save_specimen). Así llenar el formulario es
// el camino inverso de guardarlo, sin una lista de campos aparte.
// Devuelve null si no existe (o si la cuenta no puede verla).
export async function getSpecimen(code) {
  const { data, error } = await supabase
    .from('specimens')
    .select(SELECT)
    .eq('code', code)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;

  const { taxa, field_descriptions, lab_descriptions, person_specimen, ...specimen } = data;

  // Créditos agrupados por rol y en su orden: { collector: ['S. Valerio', …] }
  const people = {};
  for (const credit of [...person_specimen].sort((a, b) => a.position - b.position)) {
    (people[credit.role] ??= []).push(credit.people.credit_name);
  }

  return {
    ...specimen,
    // La base devuelve las horas como "08:30:00"; el formulario usa "08:30".
    time_start: specimen.time_start?.slice(0, 5) ?? null,
    time_end: specimen.time_end?.slice(0, 5) ?? null,
    // En la base la columna es taxon_order ("order" es palabra reservada
    // de SQL); en el formulario es taxon.order.
    taxon: taxa
      ? {
          order: taxa.taxon_order,
          family: taxa.family,
          genus: taxa.genus,
          species: taxa.species,
          authority: taxa.authority,
        }
      : {},
    field: field_descriptions ?? {},
    lab: lab_descriptions ?? {},
    people,
  };
}

// Columnas del detalle (app/recolecta.html). Es otra consulta y no
// getSpecimen() porque el detalle muestra nombres y no ids: el nombre de
// la gira y del sitio, el permiso SINAC, la provincia y el cantón, y las
// fotos. Trae qr_token para armar el QR de la columna lateral: con el
// código forma la dirección impresa en la etiqueta.
// Los propietarios de la finca (site_owners) tampoco se piden: RLS solo
// se los muestra a la cuenta administradora.
const DETAIL_SELECT = `
  code, qr_token, field_code, locality, collected_on, time_start, time_end,
  environmental_conditions, latitude, longitude, coordinate_precision,
  altitude_min, altitude_max, substrate, uses, identification_text,
  identification_status, identified_on, cabinet, shelf, box, observations,
  publication_status, published_at,
  taxa ( id, taxon_order, family, genus, species, authority ),
  trips ( name, started_on, ended_on, sinac_permit ),
  sites ( name, province, canton, district ),
  field_descriptions ( body_shape, color_fresh, color_handled, odor_fresh, odor_collected,
    forest_location, fruiting_body_count, growth_habit, spore_print, humidity ),
  lab_descriptions ( pileus, hymenophore, stipe, associated_structures, organoleptic, described_on ),
  person_specimen ( role, position, people ( credit_name ) ),
  photos ( id, kind, position, storage_path )`;

// Una recolecta lista para mostrar. Devuelve null si no existe o si la
// cuenta no puede verla (la página muestra "no existe" en los dos casos).
export async function getSpecimenDetail(code) {
  const { data, error } = await supabase
    .from('specimens')
    .select(DETAIL_SELECT)
    .eq('code', code)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return toDetail(data);
}

// Forma del detalle. La usan el detalle y las etiquetas, para que la
// etiqueta reciba exactamente lo mismo que muestra la ficha interna.
function toDetail(data) {
  const {
    taxa,
    trips,
    sites,
    field_descriptions,
    lab_descriptions,
    person_specimen,
    photos,
    ...specimen
  } = data;

  // Mismo agrupado que getSpecimen(): { collector: ['S. Valerio', …] }
  const people = {};
  for (const credit of [...person_specimen].sort((a, b) => a.position - b.position)) {
    (people[credit.role] ??= []).push(credit.people.credit_name);
  }

  return {
    ...specimen,
    // Mismos nombres que usa la tarjeta (taxon, trip, site), así las dos
    // muestran el nombre de la recolecta con la misma regla.
    taxon: taxa,
    trip: trips,
    site: sites,
    field: field_descriptions ?? {},
    lab: lab_descriptions ?? {},
    people,
    // Mismo orden que la portada de la tarjeta: campo, laboratorio,
    // detalle, y dentro de cada tipo por número. La primera es la grande.
    // El crédito de las fotos está en people.photographer, no en cada foto.
    photos: [...photos].sort(
      (a, b) => COVER_ORDER.indexOf(a.kind) - COVER_ORDER.indexOf(b.kind) || a.position - b.position
    ),
  };
}

// Cuántos códigos se piden por consulta. .in() va en la dirección de la
// consulta: con cientos de códigos se haría demasiado larga y el servidor
// la rechazaría. En tandas de 100 tampoco se llega al límite de 1000 filas.
const LABELS_BATCH = 100;

// Recolectas para imprimir sus etiquetas, ordenadas por código de menor
// a mayor. Mismo DETAIL_SELECT que el detalle.
export async function getSpecimensForLabels(codes) {
  if (!codes.length) return [];

  const rows = [];
  for (let start = 0; start < codes.length; start += LABELS_BATCH) {
    const { data, error } = await supabase
      .from('specimens')
      .select(DETAIL_SELECT)
      .in('code', codes.slice(start, start + LABELS_BATCH))
      .order('code', { ascending: true });
    if (error) throw error;
    rows.push(...data);
  }

  // Cada tanda viene ordenada, pero los códigos recibidos pueden venir en
  // cualquier orden: se ordena el total.
  return rows.sort((a, b) => a.code.localeCompare(b.code)).map(toDetail);
}
