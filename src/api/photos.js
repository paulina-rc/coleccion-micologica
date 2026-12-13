// Fotos de una recolecta: el archivo vive en la carpeta de fotos del
// servidor y la tabla photos guarda su ruta, tipo y número. El nombre y el
// número los asigna la API (backend/src/Services/PhotoService.php); las
// direcciones públicas están en src/photos/photo-paths.js.
import { apiFetch } from './http.js';

const photosPath = (code) => `/specimens/${encodeURIComponent(code)}/photos`;

// Fotos de una recolecta ya ordenadas por tipo y número:
// { code, specimenId, folder, photos: [{ id, kind, position, storage_path }] }
// Devuelve null si la recolecta no existe.
export async function listPhotos(code) {
  try {
    const data = await apiFetch('GET', photosPath(code));
    return {
      code: data.code,
      specimenId: data.specimen_id,
      folder: data.folder,
      photos: data.photos,
    };
  } catch (error) {
    if (error.status === 404) return null;
    throw error;
  }
}

// Sube una foto ya comprimida (src/photos/compress-photo.js).
// specimen: lo que devuelve listPhotos(). Devuelve la fila creada:
// { id, kind, position, storage_path }.
export async function uploadPhoto(specimen, kind, { full, thumb }) {
  const form = new FormData();
  form.append('kind', kind);
  form.append('full', full);
  form.append('thumb', thumb);
  return apiFetch('POST', photosPath(specimen.code), form);
}

// Borra la foto: la fila y sus dos archivos.
export async function deletePhoto(photo) {
  await apiFetch('DELETE', `/photos/${photo.id}`);
}
