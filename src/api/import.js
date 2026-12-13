// Importación del Excel del equipo (app/importar.html). Solo administración.
import { apiFetch } from './http.js';

// Códigos que ya están en la base (un Set). La vista previa los marca como
// "Ya existe" y no se mandan: la API tampoco los sobrescribe.
export async function getExistingCodes(codes) {
  const { existing } = await apiFetch('POST', '/imports/check-codes', { codes });
  return new Set(existing);
}

// Guarda las filas en una sola transacción: si una falla, no se guarda
// ninguna. publish = true las deja publicadas (catálogo y fichas QR).
// Devuelve { importId, imported, skipped }.
export async function importSpecimens(fileName, rows, { publish = false } = {}) {
  try {
    const data = await apiFetch('POST', '/imports', { file_name: fileName, rows, publish });
    return { importId: data.import_id, imported: data.imported, skipped: data.skipped };
  } catch (error) {
    // Dato rechazado (422) o sin permiso (403): la API ya da un mensaje en
    // español, con el código de la fila cuando aplica.
    if (error.status === 422 || error.status === 403) throw error;
    // Cualquier otro error: el detalle queda en la consola (F12). No se
    // afirma que no se guardó nada: si se cortó la conexión después de
    // guardar, al volver a cargar el archivo esas salen como "Ya existe".
    console.error('No se pudo importar el Excel', error);
    throw new Error(
      'No se pudo completar la importación. Revise su conexión y vuelva a cargar el archivo para ver qué quedó guardado.',
      { cause: error }
    );
  }
}
