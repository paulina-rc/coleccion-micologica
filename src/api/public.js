// Consultas de las páginas públicas (sin cuenta).
//
// No usa http.js: la ficha del QR no tiene sesión ni token CSRF, y necesita
// un tiempo límite y distinguir "no disponible" de un error de conexión.

// Con señal débil en el campo, mejor un error con "Reintentar" que una
// pantalla cargando para siempre.
const TIMEOUT_MS = 15000;

// Ficha pública de una recolecta. key: "CITTED-0077-k7f3q9".
// Devuelve null si la clave no coincide o si la recolecta no está
// publicada: la API no dice cuál de los dos pasó, a propósito.
export async function getPublicSpecimen(key) {
  const response = await fetch(`/api/v1/public/specimens/${encodeURIComponent(key)}`, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  // Si responde otro servidor (API caída o mal instalada), no hay JSON y
  // esto lanza: la página muestra el error de conexión, no "no disponible".
  const data = await response.json();
  if (response.status === 404 && data.error?.code === 'NOT_FOUND') return null;
  if (!response.ok) {
    throw new Error(`La ficha pública respondió ${response.status}: ${data.error?.message}`);
  }
  return data;
}

// Recolectas publicadas y conteos, para la portada y el catálogo:
// { summary: { specimens, orders, trips }, specimens: [...] }.
// Cada una: { code, qr_token, name, identification_status, taxon,
// collected_month ("2026-10"), province, canton, cover }.
export async function getPublicCatalog() {
  const response = await fetch('/api/v1/public/catalog', {
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(`El catálogo respondió ${response.status}: ${data.error?.message}`);
  }
  return data;
}
