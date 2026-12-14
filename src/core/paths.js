// Rutas internas del sitio.
//
// El sitio vive en /coleccion-micologica/ en local y en la raíz del dominio
// en el hosting (npm run build:hosting). BASE_URL lo pone Vite según el modo
// (ver vite.config.js), así que ninguna redirección tiene la ruta escrita a
// mano.
const BASE = import.meta.env.BASE_URL;

export const PAGES = {
  login: 'app/ingresar.html',
  changePassword: 'app/cambiar-contrasena.html',
  home: 'app/recolectas.html',
  specimen: 'app/recolecta.html',
  specimenEdit: 'app/recolecta-editar.html',
  tripsSites: 'app/giras.html',
  labels: 'app/etiquetas.html',
  reports: 'app/reportes.html',
  import: 'app/importar.html',
  accounts: 'app/cuentas.html',
  // Catálogo público, sin cuenta.
  catalog: 'catalogo/',
  // Ficha pública del QR. Termina en "/": la dirección impresa es
  // h/?c=CITTED-0077-k7f3q9 (sin index.html) y no se puede cambiar.
  profile: 'h/',
};

// Formato del código de recolecta. También lo revisan la base
// (specimens_code_check, en database/migrations/001_schema.sql) y la API
// (SpecimenService::CODE_PATTERN); si el formato cambia, se cambia en los tres.
export const SPECIMEN_CODE = /^CITTED-[0-9]{4}$/;

// Código + clave del QR ("CITTED-0077-k7f3q9"). Es la misma expresión que
// KEY_PATTERN de backend/src/Services/PublicSpecimenService.php. El primer
// grupo es el código.
export const PUBLIC_KEY = /^(CITTED-[0-9]{4})-[a-z0-9]+$/;

export function url(page, params) {
  const query = params ? `?${new URLSearchParams(params)}` : '';
  return `${BASE}${page}${query}`;
}

export function go(page, params) {
  // replace: la página que redirige no queda en el historial,
  // así el botón "Atrás" no devuelve a una página protegida.
  window.location.replace(url(page, params));
}

// Página actual dentro de app/, con su query (p. ej. "recolecta.html?c=CITTED-0001").
// Se usa para volver a ella después de iniciar sesión.
export function currentAppPage() {
  const name = window.location.pathname.split('/').pop();
  return name + window.location.search;
}

// Solo se acepta volver a una página de app/. Si "next" viniera de un
// enlace malicioso (p. ej. https://otro-sitio.com), se ignora.
export function safeNext(value) {
  if (value && /^[a-z0-9-]+\.html(\?[\w=&%.-]*)?$/.test(value)) {
    return `app/${value}`;
  }
  return PAGES.home;
}
