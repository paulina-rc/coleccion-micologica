// Nombre que se muestra de una recolecta. Lo usan la tarjeta del listado
// y el detalle, para que las dos digan siempre lo mismo. Orden:
// 1. Taxón: género (y especie) en cursiva; "sp." va sin cursiva, como se
//    escribe en biología ("Mycena sp.").
// 2. Lo que anotó el equipo en campo ("¿Xylaria?"), tal cual.
// 3. "Sin identificar".
//
// Todo se arma con textContent: un nombre escrito con "<" nunca se
// interpreta como HTML.
import { IDENTIFICATION_STATUS } from '../core/labels.js';

// Llena el elemento que recibe (un <h1> o un <h2>) y devuelve true si el
// nombre es científico, para que quien lo usa le ponga su estilo.
export function fillSpecimenName(node, { taxon, identification_text }) {
  if (taxon?.genus) {
    const italic = document.createElement('i');
    if (taxon.species) {
      italic.textContent = `${taxon.genus} ${taxon.species}`;
      node.replaceChildren(italic);
    } else {
      italic.textContent = taxon.genus;
      node.replaceChildren(italic, ' sp.');
    }
    return true;
  }

  node.textContent = identification_text || IDENTIFICATION_STATUS.unidentified;
  return false;
}
