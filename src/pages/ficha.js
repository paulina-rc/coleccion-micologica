// h/?c=CITTED-0077-k7f3q9
// Ficha pública del QR. La abre cualquier persona que escanea la etiqueta
// de la caja, sin cuenta. Tres resultados posibles:
// 1. La ficha, si la recolecta está publicada y la clave coincide.
// 2. "Ficha no disponible", si no (o si la dirección está incompleta).
// 3. Error de conexión con "Reintentar".
//
// Esta página no importa supabase-js ni auth-guard: carga lo mínimo
// (src/api/public.js). Las piezas de la ficha están en
// src/specimens/profile-sections.js; esta página solo las ordena.
import '../css/public-profile.css';
import { SUPABASE_URL } from '../config.js';
import { PAGES, PUBLIC_KEY, url } from '../core/paths.js';
import { getPublicSpecimen } from '../api/public.js';
import {
  profileHero,
  profileTitle,
  profileFacts,
  traitsSection,
  fieldSection,
  photosSection,
  teamSection,
  profileWarning,
} from '../specimens/profile-sections.js';

// La foto principal es lo que más tarda (LCP, medido con Lighthouse el
// 30 nov). Se pide recién cuando llega la respuesta de public_specimen, y
// el navegador la descarga por otra conexión que la consulta (las imágenes
// no usan CORS). preconnect abre esa conexión ya, mientras se espera la
// respuesta, y la foto empieza a bajar sin esperar el saludo con el servidor.
const preconnect = document.createElement('link');
preconnect.rel = 'preconnect';
preconnect.href = SUPABASE_URL;
document.head.append(preconnect);

const main = document.querySelector('#profile');
const key = new URLSearchParams(window.location.search).get('c')?.trim() ?? '';
// match[1] es el código ("CITTED-0077"); null si la dirección no tiene
// la forma de un QR del sistema.
const match = PUBLIC_KEY.exec(key);
const code = match?.[1] ?? null;

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function done(...children) {
  main.replaceChildren(...children.filter(Boolean));
  main.removeAttribute('aria-busy');
}

// "Soy del equipo": al detalle interno de esta recolecta. auth-guard pide
// la sesión y, después de ingresar, vuelve al detalle (?next=).
function teamUrl() {
  return code ? url(PAGES.specimen, { c: code }) : url(PAGES.login);
}

// ---------- Ficha no disponible ----------
// La base devuelve lo mismo si la recolecta no existe, si no está
// publicada o si la clave no coincide, para no revelar qué códigos
// existen. Por eso el texto no afirma ninguno de los tres casos.
function showUnavailable() {
  document.title = 'Ficha no disponible · Colección Micológica';
  document.body.classList.add('is-unavailable');

  const spores = el('div', 'profile-off__spores');
  spores.setAttribute('aria-hidden', 'true');
  const center = el('span');
  center.innerHTML =
    '<svg width="54" height="54" viewBox="0 0 40 40" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19C5 11 11.5 6 20 6S35 11 35 19C35 20 34 20.5 33 20.5H7C6 20.5 5 20 5 19Z"/><path d="M17 21.5L16 33.5C18.5 34.5 21.5 34.5 24 33.5L23 21.5Z"/></svg>';
  spores.append(center);

  const title = el('h1', 'profile-off__title', 'Esta ficha ');
  title.append(document.createElement('br'), el('i', '', 'no está disponible'));

  const body = el('div', 'profile-off__body');
  body.append(
    spores,
    title,
    el(
      'p',
      'profile-off__text',
      'Puede que la recolecta siga en estudio en el CITTED o que la dirección esté incompleta. Si escaneó una etiqueta, revise que el código QR se vea completo.'
    )
  );
  if (code) body.append(el('span', 'profile-off__code', code));

  const link = el('a', 'profile-off__link', 'Soy del equipo');
  link.href = teamUrl();

  const wrap = el('div', 'profile-off');
  wrap.append(body, link);
  done(wrap);
}

// ---------- Error de conexión ----------
function showError() {
  const retry = el('button', 'btn', 'Reintentar');
  retry.type = 'button';
  retry.addEventListener('click', () => window.location.reload());

  const box = el('div', 'profile-error');
  box.setAttribute('role', 'alert');
  box.append(el('p', '', 'No se pudo cargar la ficha. Revise su conexión.'), retry);
  done(box);
}

// ---------- Ficha ----------
// public_specimen trae los créditos como lista [{ name, role }]; la lista
// de autoría (createCreditsList) los usa agrupados por rol.
function groupByRole(people) {
  const byRole = {};
  for (const { name, role } of people) (byRole[role] ??= []).push(name);
  return byRole;
}

function showProfile(specimen) {
  const people = groupByRole(specimen.people);
  const { section: title, name } = profileTitle(specimen);
  document.title = `${specimen.code} · ${name} · Colección Micológica`;

  done(
    profileHero(specimen, name, people.photographer ?? []),
    title,
    profileFacts(specimen),
    traitsSection(specimen),
    fieldSection(specimen),
    photosSection(specimen.photos, name),
    teamSection(people, specimen.site),
    profileWarning()
  );

  document.querySelector('#team-link').href = teamUrl();
  document.querySelector('#profile-foot').hidden = false;
}

async function load() {
  // Una dirección que no tiene la forma de un QR ni se consulta.
  if (!code) return showUnavailable();

  let specimen;
  try {
    specimen = await getPublicSpecimen(key);
  } catch (error) {
    console.error('No se pudo cargar la ficha', error);
    return showError();
  }
  if (!specimen) return showUnavailable();
  showProfile(specimen);
}

load();
