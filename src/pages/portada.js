// Portada pública (index.html). El texto ya está en el HTML; aquí se agrega
// lo que sale de la base: foto principal, cifras y una muestra del catálogo.
// Si la API no responde, esas partes se quitan y la portada sigue sirviendo.
import { getPublicCatalog } from '../api/public.js';
import { photoUrls } from '../photos/photo-paths.js';
import { createCatalogCard, el, nameNode, profileUrl } from './catalogo.js';

const SAMPLE_SIZE = 6;

const photo = document.querySelector('#home-photo');
const figures = document.querySelector('#home-figures');
const sample = document.querySelector('#home-sample');

// La foto con su rótulo, como en una vitrina. Toda ella enlaza a la ficha.
function showPhoto(specimen) {
  const { full, thumb } = photoUrls(specimen.cover);
  const name = nameNode('span', specimen);

  const link = el('a', 'home-hero__link');
  link.href = profileUrl(specimen);

  const img = el('img');
  // Es lo más grande de la página: se pide antes que las miniaturas.
  img.fetchPriority = 'high';
  img.width = 1600;
  img.height = 1200;
  img.alt = `Foto de ${name.textContent}, ${specimen.code}`;
  // Sin la foto queda el fondo azul, no un ícono de imagen rota.
  img.addEventListener('error', () => link.remove());
  img.sizes = '(min-width: 900px) 560px, 100vw';
  img.srcset = `${thumb} 480w, ${full} 1600w`;
  img.src = full;

  const label = el('span', 'home-hero__label');
  label.append(el('span', 'catalog-code', specimen.code), name);
  link.append(img, label);
  photo.append(link);
}

async function start() {
  let catalog;
  try {
    catalog = await getPublicCatalog();
  } catch (error) {
    console.error('No se pudieron cargar las recolectas de la portada', error);
    figures.remove();
    sample.remove();
    return;
  }

  for (const node of figures.querySelectorAll('[data-figure]')) {
    node.textContent = catalog.summary[node.dataset.figure];
  }
  figures.removeAttribute('aria-busy');

  const withPhoto = catalog.specimens.filter(({ cover }) => cover);
  if (!withPhoto.length) {
    sample.remove();
    return;
  }
  showPhoto(withPhoto[0]);

  // La de la foto principal no se repite, salvo que falten para completar.
  const from = withPhoto.length > SAMPLE_SIZE ? 1 : 0;
  const cards = withPhoto
    .slice(from, from + SAMPLE_SIZE)
    .map((specimen) => createCatalogCard(specimen, 'h3'));
  sample.querySelector('#home-grid').replaceChildren(...cards);
  sample.removeAttribute('aria-busy');
}

start();
