// Regla de nombres y direcciones de las fotos (estructura-y-nomenclatura.md, 4.5):
//   CITTED-0077-k7f3q9/CITTED-0077_field_01.webp        foto grande
//   CITTED-0077-k7f3q9/CITTED-0077_field_01_thumb.webp  miniatura
// La carpeta lleva la clave del QR: el bucket es público, pero sin la
// clave no se puede adivinar la dirección de una foto solo con el código.
//
// Este archivo no importa supabase-js a propósito: la ficha pública del QR
// (h/) arma las direcciones de las fotos sin cargar esa librería, que es
// casi todo el JavaScript de las demás páginas.
import { SUPABASE_URL } from '../config.js';

export const PHOTO_BUCKET = 'photos';

// Nombres de los tipos (enum photo_kind) en la interfaz.
export const PHOTO_KINDS = { field: 'Campo', lab: 'Laboratorio', detail: 'Detalle' };

// "…/CITTED-0077_field_01.webp" → "…/CITTED-0077_field_01_thumb.webp"
// La ruta de la miniatura no se guarda en la base: sale de esta regla.
export function thumbPath(storagePath) {
  return storagePath.replace(/(\.\w+)$/, '_thumb$1');
}

// Dirección pública de un archivo del bucket. Es la misma que arma
// getPublicUrl() de supabase-js. Al migrar a otro almacenamiento solo
// cambia esta función.
function publicUrl(path) {
  return encodeURI(`${SUPABASE_URL}/storage/v1/object/public/${PHOTO_BUCKET}/${path}`);
}

// Dirección de la foto grande y de la miniatura.
// ?v=<id>: si se borra la última foto de un tipo, la próxima vuelve a usar
// su número y su nombre. El caché del navegador o del CDN podría mostrar
// la foto vieja; el id de la fila es nuevo, así que la dirección también.
export function photoUrls(photo) {
  return {
    full: `${publicUrl(photo.storage_path)}?v=${photo.id}`,
    thumb: `${publicUrl(thumbPath(photo.storage_path))}?v=${photo.id}`,
  };
}
