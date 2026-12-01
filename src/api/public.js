// Consultas de las páginas públicas (sin cuenta).
//
// No usa supabase-js: la ficha del QR es la página que más se abre desde
// el celular y solo hace una consulta. supabase-js pesa unos 57 kB
// comprimidos (medido el 30 nov con npm run build); con fetch, la ficha
// carga solo su propio código. Es la misma API que usa supabase-js:
//   supabase.rpc('public_specimen', { p_key })
//   = POST /rest/v1/rpc/public_specimen con el cuerpo {"p_key": "..."}
// La clave pública va en el encabezado apikey. Sin sesión, la base solo
// deja llamar public_specimen, public_selection y ping (03_public_functions.sql).
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../config.js';

// Con señal débil en el campo, mejor un error con "Reintentar" que una
// pantalla cargando para siempre.
const TIMEOUT_MS = 15000;

async function callFunction(name, params) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`${name} respondió ${response.status}: ${await response.text()}`);
  }
  return response.json();
}

// Ficha pública de una recolecta. key: "CITTED-0077-k7f3q9".
// Devuelve null si la clave no coincide o si la recolecta no está
// publicada: la base no dice cuál de los dos pasó, a propósito.
export function getPublicSpecimen(key) {
  return callFunction('public_specimen', { p_key: key });
}
