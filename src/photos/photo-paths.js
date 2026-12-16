// Regla de nombres y direcciones de las fotos (estructura-y-nomenclatura.md, 4.5):
//   CITTED-0077-k7f3q9/CITTED-0077_field_01.webp        foto grande
//   CITTED-0077-k7f3q9/CITTED-0077_field_01_thumb.webp  miniatura
// La carpeta lleva la clave del QR: las fotos se ven sin cuenta, pero sin
// la clave no se puede adivinar la dirección de una foto solo con el código.

// Nombres de los tipos (enum photo_kind) en la interfaz.
export const PHOTO_KINDS = { field: 'Campo', lab: 'Laboratorio', detail: 'Detalle' };

// "…/CITTED-0077_field_01.webp" → "…/CITTED-0077_field_01_thumb.webp"
// La ruta de la miniatura no se guarda en la base: sale de esta regla.
export function thumbPath(storagePath) {
  return storagePath.replace(/(\.\w+)$/, '_thumb$1');
}

// Cambia la dirección de todas las fotos públicas: los navegadores guardan un
// año la que ya tenían. Subir el número si cambia la marca de agua.
const MARK = '-m2';

// Dirección de un archivo de la carpeta de fotos del servidor, que está en
// el mismo dominio del sitio. Si cambia de lugar, solo cambia esta función.
function publicUrl(path) {
  return encodeURI(`${import.meta.env.BASE_URL}fotos/${path}`);
}

// Copias con marca de agua, las que ve el público: foto grande y miniatura.
// ?v=<id>: si se borra la última foto de un tipo, la próxima vuelve a usar
// su número y su nombre. El caché del navegador o del CDN podría mostrar
// la foto vieja; el id de la fila es nuevo, así que la dirección también.
export function photoUrls(photo) {
  return {
    full: `${publicUrl(photo.storage_path)}?v=${photo.id}${MARK}`,
    thumb: `${publicUrl(thumbPath(photo.storage_path))}?v=${photo.id}${MARK}`,
  };
}

// Originales sin marca, para las páginas del equipo. Sin sesión, la API
// responde 401.
export function teamPhotoUrls(photo) {
  const file = `/api/v1/photos/${photo.id}/file`;
  return { full: file, thumb: `${file}?size=thumb` };
}
