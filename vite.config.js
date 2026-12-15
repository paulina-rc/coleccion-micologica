// Configuración de Vite: sitio de varias páginas, sin framework.
import { readdirSync } from 'node:fs';
import { resolve, relative } from 'node:path';
import { defineConfig } from 'vite';
import basicSsl from '@vitejs/plugin-basic-ssl';

const root = import.meta.dirname;

// Carpetas que no tienen páginas del sitio.
const IGNORED = new Set([
  'node_modules',
  'dist',
  'public',
  'src',
  'supabase',
  'backend',
  'database',
  'data',
  'docs',
  '.git',
  '.github',
]);

// Busca todos los .html del proyecto para que Vite los publique.
// Así una página nueva entra sola en la compilación: si hubiera que
// listarlas a mano y se olvida una, no se publica y da 404.
function findPages(dir) {
  const pages = {};
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = resolve(dir, entry.name);
    if (entry.isDirectory()) {
      if (!IGNORED.has(entry.name)) Object.assign(pages, findPages(path));
    } else if (entry.name.endsWith('.html')) {
      // Nombre interno de la entrada: "h/index", "app/ingresar"…
      pages[
        relative(root, path)
          .replace(/\\/g, '/')
          .replace(/\.html$/, '')
      ] = path;
    }
  }
  return pages;
}

// Ruta donde vive el sitio: en el hosting, la raíz del dominio; en los demás
// casos, /coleccion-micologica/. Va como modo (npm run build:hosting) porque
// una variable se escribe distinto en PowerShell y en bash. Si BASE_PATH
// está puesta, manda ella.
function basePath(mode) {
  return process.env.BASE_PATH ?? (mode === 'hosting' ? '/' : '/coleccion-micologica/');
}

// La API en PHP no sabe en qué ruta vive el sitio: se le quita la base
// (/coleccion-micologica/fotos/x.webp → /fotos/x.webp).
function phpProxy(base) {
  return {
    target: 'http://localhost:8000',
    rewrite: (path) => (path.startsWith(base) ? `/${path.slice(base.length)}` : path),
  };
}

// Ícono de la pestaña (public/favicon.ico) en todas las páginas, también en
// las nuevas: si fuera una línea en cada .html, alguna se quedaría sin ella.
// El navegador lo busca solo en la raíz del dominio; con el enlace también
// sale en local, donde el sitio vive en /coleccion-micologica/.
function favicon(base) {
  return {
    name: 'favicon',
    transformIndexHtml: () => [
      { tag: 'link', attrs: { rel: 'icon', href: `${base}favicon.ico` }, injectTo: 'head' },
    ],
  };
}

// mode es 'development' con npm run dev, 'production' con npm run build,
// 'hosting' con npm run build:hosting y 'phone' con npm run dev:phone.
export default defineConfig(({ mode }) => {
  const base = basePath(mode);
  const php = phpProxy(base);
  return {
    base,
    // Sitio de varias páginas: si una página no existe, el servidor de
    // desarrollo responde 404, como el hosting. Con el valor por defecto
    // ('spa') mostraría index.html, la portada pública, y un enlace mal
    // escrito pasaría sin notarse.
    appType: 'mpa',
    // Solo con "npm run dev:phone": servidor local con HTTPS para probar en
    // el celular. El GPS del navegador exige HTTPS (o localhost); el
    // certificado es de prueba, por eso el celular muestra una advertencia.
    plugins: [favicon(base), mode === 'phone' && basicSsl()],
    server: {
      // La API corre aparte (npm run api). Con el proxy, el navegador ve un
      // solo dominio, igual que en el hosting: la cookie de sesión funciona
      // sin CORS, también desde el celular con dev:phone.
      proxy: {
        '/api': php,
        '/fotos': php,
        [`${base}api`]: php,
        [`${base}fotos`]: php,
      },
      // Vite entrega como texto los archivos del proyecto, y con dev:phone
      // los ve toda la red: config.php lleva la contraseña de la base.
      // Esta lista reemplaza la de Vite, por eso repite sus valores por defecto.
      fs: {
        deny: [
          '.env',
          '.env.*',
          '*.{crt,pem,key,p12,pfx,cer,der}',
          '.npmrc',
          '.yarnrc.yml',
          '**/.git/**',
          '**/backend/config.php',
        ],
      },
    },
    build: {
      outDir: 'dist',
      emptyOutDir: true,
      rollupOptions: {
        input: findPages(root),
      },
    },
  };
});
