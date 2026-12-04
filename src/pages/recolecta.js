// app/recolecta.html?c=CITTED-0077
// Detalle de una recolecta, de solo lectura, con el diseño del prototipo
// (detail.html). Para cambiar algo está el botón "Editar".
// Las piezas se arman en src/specimens/; esta página solo las ordena.
import '../css/specimen-detail.css';
import { requireSession } from '../core/auth-guard.js';
import { renderHeader } from '../core/layout.js';
import { PAGES, url, go, SPECIMEN_CODE } from '../core/paths.js';
import { PUBLICATION_STATUS } from '../core/labels.js';
import { getSpecimenDetail, listSpecimensByTaxon, SAME_TAXON_LIMIT } from '../api/specimens.js';
import { fillSpecimenName } from '../specimens/specimen-name.js';
import { createSpecimenCard } from '../specimens/specimen-card.js';
import { createDetailPhotos } from '../specimens/detail-photos.js';
import { collectionCard, fieldCard, labCard, notesCard } from '../specimens/detail-sections.js';
import { determinavitCard, creditsCard } from '../specimens/detail-aside.js';
import { qrCard } from '../qr/qr-card.js';

const { profile } = await requireSession();
renderHeader(profile, 'recolectas');

const code = new URLSearchParams(window.location.search).get('c');
// Sin ?c= o con un código mal escrito no hay nada que mostrar.
if (!SPECIMEN_CODE.test(code ?? '')) go(PAGES.home);

const message = document.querySelector('#detail-message');
const detail = document.querySelector('#detail');

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

// ---------- Volver al listado ----------
// Si se llegó desde el listado, "Atrás" del historial vuelve con la misma
// búsqueda y los mismos filtros (el listado los guarda en su dirección).
// Si se entró por un enlace directo, va al listado sin filtros.
const back = document.querySelector('#back-link');
back.href = url(PAGES.home);
back.addEventListener('click', (event) => {
  const from = document.referrer ? new URL(document.referrer) : null;
  const listPath = new URL(url(PAGES.home), window.location.origin).pathname;
  if (from?.origin === window.location.origin && from.pathname === listPath) {
    event.preventDefault();
    history.back();
  }
});

function showMessage(...children) {
  message.replaceChildren(...children);
  message.hidden = false;
  detail.hidden = true;
}

// ---------- Encabezado ----------
function renderHead(specimen) {
  document.querySelector('#detail-code').textContent = specimen.code;

  const name = document.querySelector('#detail-name');
  const scientific = fillSpecimenName(name, specimen);
  name.classList.toggle('detail-head__name--scientific', scientific);
  document.title = `${specimen.code} · ${name.textContent} · Colección Micológica`;

  // "AGARICALES · MYCENACEAE": solo si hay taxón con orden o familia.
  const taxa = [specimen.taxon?.taxon_order, specimen.taxon?.family].filter(Boolean);
  const taxaLine = document.querySelector('#detail-taxa');
  taxaLine.textContent = taxa.join(' · ');
  taxaLine.hidden = !taxa.length;

  document
    .querySelector('#detail-status')
    .replaceWith(
      el(
        'span',
        `status status--${specimen.publication_status}`,
        PUBLICATION_STATUS[specimen.publication_status]
      )
    );

  document.querySelector('#edit-link').href = url(PAGES.specimenEdit, { c: specimen.code });
  return name.textContent;
}

// ---------- Otras recolectas del mismo taxón ----------
// Se cargan después del resto: si tardan o fallan, el detalle ya se ve.
async function loadRelated(specimen, displayName) {
  if (!specimen.taxon) return;
  try {
    const others = await listSpecimensByTaxon(specimen.taxon.id, specimen.code);
    if (!others.length) return;

    const shown = others.slice(0, SAME_TAXON_LIMIT);
    document.querySelector('#related-list').replaceChildren(...shown.map(createSpecimenCard));

    const title = document.querySelector('#related-title');
    title.replaceChildren('Otras recolectas de ');
    fillSpecimenName(title.appendChild(el('span', 'detail-related__name')), specimen);

    // Hay más de las que caben: enlace al listado con la búsqueda hecha.
    if (others.length > SAME_TAXON_LIMIT) {
      const more = document.querySelector('#related-more');
      const link = el('a', '', 'Ver todas en el listado');
      link.href = url(PAGES.home, { q: displayName });
      more.replaceChildren(link);
      more.hidden = false;
    }
    document.querySelector('#related').hidden = false;
  } catch (error) {
    // No es esencial: queda en la consola y el detalle sigue igual.
    console.error('No se pudieron cargar las otras recolectas del taxón', error);
  }
}

// ---------- Carga ----------
async function load() {
  showMessage('Cargando recolecta…');
  message.setAttribute('aria-busy', 'true');

  let specimen;
  try {
    specimen = await getSpecimenDetail(code);
  } catch (error) {
    console.error('No se pudo cargar la recolecta', error);
    const retry = el('button', 'btn btn--outline', 'Reintentar');
    retry.type = 'button';
    retry.addEventListener('click', load);
    const row = el('p');
    row.append(retry);
    showMessage(el('p', '', 'No se pudo cargar la recolecta. Revise su conexión.'), row);
    return;
  } finally {
    message.removeAttribute('aria-busy');
  }

  if (!specimen) {
    const link = el('a', 'btn btn--outline', 'Ir al listado');
    link.href = url(PAGES.home);
    const row = el('p');
    row.append(link);
    showMessage(el('p', '', `No existe la recolecta ${code}.`), row);
    return;
  }

  const displayName = renderHead(specimen);
  const { people } = specimen;

  const main = document.querySelector('#detail-main');
  const pair = el('div', 'card-row');
  pair.append(fieldCard(specimen), labCard(specimen));
  main.replaceChildren(
    createDetailPhotos(specimen.photos, displayName, people.photographer),
    collectionCard(specimen),
    pair,
    // notesCard devuelve null si no hay observaciones
    ...[notesCard(specimen)].filter(Boolean)
  );

  document
    .querySelector('#detail-aside')
    .replaceChildren(
      determinavitCard(specimen, people.identifier),
      creditsCard(people),
      qrCard(specimen)
    );

  message.hidden = true;
  detail.hidden = false;
  loadRelated(specimen, displayName);
}

load();
