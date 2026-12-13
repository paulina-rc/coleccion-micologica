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
//
// No usa apiFetch() para enviar, porque solo manda JSON y un archivo va
// como multipart. El token CSRF se pide justo antes: apiFetch() no lo
// comparte, y así tampoco falla si la página lleva horas abierta.
export async function uploadPhoto(specimen, kind, { full, thumb }) {
  const { csrf_token: csrfToken } = await apiFetch('GET', '/auth/me');

  const form = new FormData();
  form.append('kind', kind);
  form.append('full', full);
  form.append('thumb', thumb);

  // Sin Content-Type: el navegador lo pone con el separador del multipart.
  const response = await fetch(`/api/v1${photosPath(specimen.code)}`, {
    method: 'POST',
    headers: { 'X-CSRF-Token': csrfToken },
    credentials: 'same-origin',
    body: form,
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    throw new Error(data?.error?.message ?? `La subida respondió ${response.status}.`);
  }
  return data;
}

// Borra la foto: la fila y sus dos archivos.
export async function deletePhoto(photo) {
  await apiFetch('DELETE', `/photos/${photo.id}`);
}
