// Única puerta a la API en PHP (contrato: docs/api.md).
// Los demás archivos de src/api/ llaman a apiFetch() y no usan fetch().
const API_BASE = '/api/v1';

// Token que la API exige en toda petición que no sea GET. Se guarda solo
// en memoria: cada página lo recibe de nuevo con /auth/me al cargar.
let csrfToken = null;

// Error con el mensaje en español listo para mostrar. code, status y field
// permiten distinguir el caso sin comparar textos.
function apiError(message, { code, status, field }) {
  return Object.assign(new Error(message), { code, status, field });
}

// Devuelve el JSON de la respuesta, o null si no trae cuerpo (204).
// apiFetch('POST', '/auth/login', { email, password })
// body también puede ser un FormData, para mandar archivos.
export async function apiFetch(method, path, body) {
  const headers = { Accept: 'application/json' };
  // Con FormData el Content-Type lo pone el navegador: lleva un separador
  // que solo él conoce.
  const isForm = body instanceof FormData;
  if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json';
  if (method !== 'GET' && csrfToken) headers['X-CSRF-Token'] = csrfToken;

  let response;
  try {
    response = await fetch(API_BASE + path, {
      method,
      headers,
      credentials: 'same-origin', // envía la cookie de sesión
      body: body === undefined || isForm ? body : JSON.stringify(body),
    });
  } catch {
    // fetch() solo falla así cuando no hubo respuesta.
    throw apiError('No hay conexión con el servidor. Revise su internet.', {
      code: 'NETWORK',
      status: 0,
    });
  }

  if (response.status === 204) return null;

  // Si la API está caída, quien responde es el servidor web, sin JSON.
  const data = await response.json().catch(() => null);

  if (!response.ok || !data || data.error) {
    const error = data?.error;
    throw apiError(error?.message ?? 'Ocurrió un error inesperado. Inténtelo de nuevo.', {
      code: error?.code ?? 'SERVER',
      status: response.status,
      field: error?.field,
    });
  }

  if (data.csrf_token) csrfToken = data.csrf_token;
  return data;
}
