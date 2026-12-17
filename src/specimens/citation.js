// Citas en APA 7, con el formato que pidió el equipo: recurso en línea con
// autor de grupo (el CITTED), como base de datos.
//
//   De una ficha:    Centro de… (2026). Mycena sp. (CITTED-0005). Colección
//                    micológica CITTED [base de datos]. Universidad Estatal a
//                    Distancia. https://…/h/?c=…
//   De todo el sitio: Centro de… (2026). Colección micológica CITTED [base de
//                    datos]. Universidad Estatal a Distancia. https://…/
//
// Si cambia el formato, se cambia aquí y queda igual en todas las fichas.
const AUTHOR = 'Centro de Investigación, Transferencia Tecnológica y Educación para el Desarrollo';
const DATABASE = 'Colección micológica CITTED';
const PUBLISHER = 'Universidad Estatal a Distancia';
const SITE_YEAR = 2026; // año en que se publicó el sistema

// name: nodo con el nombre del hongo, para conservar la cursiva científica.
export function specimenCitation({ code, published_year: year }, name, address) {
  return [
    `${AUTHOR}. (${year ?? 's. f.'}). `,
    name,
    ` (${code}). ${DATABASE} [base de datos]. ${PUBLISHER}. ${address}`,
  ];
}

export function siteCitation(address) {
  const title = document.createElement('i');
  title.textContent = DATABASE;
  return [`${AUTHOR}. (${SITE_YEAR}). `, title, ` [base de datos]. ${PUBLISHER}. ${address}`];
}

// La primera vez va el nombre completo con la sigla; después, solo la sigla.
export function inTextCitation({ published_year: year }) {
  const date = year ?? 's. f.';
  return `En el texto: (${AUTHOR} [CITTED], ${date}) la primera vez; después, (CITTED, ${date}).`;
}
