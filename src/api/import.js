// Importación del Excel del equipo (app/importar.html).
// Igual que el resto de src/api/: las páginas no llaman a Supabase directamente.
import { supabase } from '../core/supabase.js';

// Cuántos códigos se preguntan por consulta. .in() va en la dirección de
// la consulta: con cientos de códigos se haría demasiado larga.
const CODES_BATCH = 100;

// Códigos que ya están en la base. La vista previa los marca como "Ya
// existe" y no se mandan: import_specimens() no los sobrescribe.
export async function getExistingCodes(codes) {
  const existing = new Set();
  for (let start = 0; start < codes.length; start += CODES_BATCH) {
    const { data, error } = await supabase
      .from('specimens')
      .select('code')
      .in('code', codes.slice(start, start + CODES_BATCH));
    if (error) throw error;
    data.forEach(({ code }) => existing.add(code));
  }
  return existing;
}

// Guarda las filas con import_specimens() (06_import_specimens.sql), en
// una sola transacción: si una falla, no se guarda ninguna.
// Devuelve { importId, imported, skipped }.
export async function importSpecimens(fileName, rows) {
  const { data, error } = await supabase.rpc('import_specimens', {
    p_file_name: fileName,
    p_rows: rows,
  });

  if (error) {
    // 22023 (dato rechazado) y 42501 (sin permiso): la función ya da un
    // mensaje en español, con el código de la fila cuando aplica.
    if (error.code === '22023' || error.code === '42501') throw new Error(error.message);
    // Cualquier otro error: el detalle queda en la consola (F12). No se
    // afirma que no se guardó nada: si se cortó la conexión después de
    // guardar, al volver a cargar el archivo esas salen como "Ya existe".
    console.error('No se pudo importar el Excel', error);
    throw new Error(
      'No se pudo completar la importación. Revise su conexión y vuelva a cargar el archivo para ver qué quedó guardado.'
    );
  }

  return { importId: data.import_id, imported: data.imported, skipped: data.skipped };
}
