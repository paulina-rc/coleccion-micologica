// h/?c=CITTED-0077-k7f3q9
// Ficha pública del QR. La abre cualquier persona que escanea la etiqueta
// de la caja, sin cuenta. Tres resultados posibles:
// 1. La ficha, si la recolecta está publicada y la clave coincide.
// 2. "Ficha no disponible", si no (o si la dirección está incompleta).
// 3. Error de conexión con "Reintentar".
//
// La ficha se muestra sin esperar a nadie: carga lo mínimo
// (src/api/public.js). Después pregunta si hay sesión, porque solo el equipo
// puede descargar el PDF (enableTeamTools). Las piezas de la ficha están en
// src/specimens/profile-sections.js y las fotos en profile-gallery.js;
// esta página solo las ordena.
import '../css/public-profile.css';
import { PAGES, PUBLIC_KEY, url } from '../core/paths.js';
import { getPublicSpecimen } from '../api/public.js';
import { protectPhotos } from '../photos/protect-photos.js';
import { profileGallery } from '../specimens/profile-gallery.js';
import {
  profileTitle,
  profileFacts,
  profileActions,
  pdfButton,
  traitsSection,
  fieldSection,
  mapSection,
  teamSection,
  citationSection,
  profileWarning,
  rightsNotice,
} from '../specimens/profile-sections.js';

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

// El mismo QR de la etiqueta, para pasar la ficha al celular. Solo en
// computadora: en el celular la persona llegó escaneándolo, así que no le
// sirve. Por eso qr.js se importa aquí y no arriba: el celular no descarga
// la librería qrcode.
async function addQrCard(media) {
  if (!window.matchMedia('(min-width: 900px)').matches) return;
  try {
    const { profileUrl, qrSvg, svgElement } = await import('../qr/qr.js');
    // La clave es lo que sigue al código en ?c=. Con los mismos datos y la
    // misma función, el QR sale idéntico al de la etiqueta impresa.
    const token = key.slice(code.length + 1);
    const svg = svgElement(await qrSvg(profileUrl(code, token)));
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', `Código QR de la ficha de ${code}`);

    const image = el('div', 'profile-qr__image');
    image.append(svg);

    const title = el('h2', 'profile-qr__title', 'Código QR de esta recolecta');
    title.id = 'profile-qr-title';
    const text = el('div');
    text.append(
      title,
      el('span', 'profile-qr__code', code),
      el(
        'p',
        'profile-qr__text',
        'Es el mismo de la etiqueta de la caja. Escanéelo con el celular para abrir esta ficha.'
      )
    );

    const card = el('aside', 'profile-qr');
    card.setAttribute('aria-labelledby', title.id);
    card.append(image, text);
    media.append(card);
  } catch (error) {
    // Es un extra: sin él, la ficha sigue completa.
    console.error('No se pudo mostrar el código QR', error);
  }
}

// Con sesión: botón "Descargar PDF" y página sin protección. Sin sesión, la
// ficha queda como está en el HTML (body.is-protected): no se imprime.
// Es comodidad, no seguridad: lo que no debe ver nadie no lo manda la API.
async function enableTeamTools(actions) {
  const { getCurrentAccount } = await import('../api/auth.js');
  if (!(await getCurrentAccount())) return;
  document.body.classList.remove('is-protected');
  actions.prepend(pdfButton());
}

const profileAddress = () => new URL(url(PAGES.profile, { c: key }), window.location.origin).href;

// Solo sale en el PDF: en papel, quien lo lee necesita saber de dónde salió.
function printFoot() {
  return el('p', 'profile-print-foot', `${code} · ${profileAddress()}`);
}

function showProfile(specimen) {
  const people = groupByRole(specimen.people);
  const { section: title, name } = profileTitle(specimen);
  document.title = `${specimen.code} · ${name} · Colección Micológica`;

  const media = el('div', 'profile-media');
  media.append(profileGallery(specimen, name, people.photographer ?? []));

  const actions = profileActions();
  const info = el('div', 'profile-info');
  info.append(
    ...[
      title,
      profileFacts(specimen),
      actions,
      traitsSection(specimen),
      fieldSection(specimen),
      mapSection(specimen),
      teamSection(people, specimen.site),
      citationSection(specimen, people, profileAddress()),
      profileWarning(),
      rightsNotice(specimen, people, profileAddress()),
    ].filter(Boolean)
  );

  const layout = el('div', 'profile-layout');
  layout.append(media, info);
  // Solo la ficha usa el ancho: el error y "no disponible" siguen angostos.
  main.classList.add('profile--wide');
  done(layout, printFoot());
  addQrCard(media);
  enableTeamTools(actions).catch((error) => console.error('No se pudo revisar la sesión', error));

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

protectPhotos();
load();
