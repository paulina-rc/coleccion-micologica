// Cita de una recolecta en APA 7, como pieza de una colección:
//   Mata, M. y Valerio, S. (2026). Mycena sp. (CITTED-0005) [Espécimen de
//   colección]. Colección Micológica, CITTED, Universidad Estatal a
//   Distancia. Recuperado el 16 de diciembre de 2026, de https://…
// Lleva fecha de consulta porque la ficha puede cambiar (APA la pide así).
const COLLECTION = 'Colección Micológica, CITTED, Universidad Estatal a Distancia';

// Roles que cuentan como autoría, en orden. Cambiar aquí si el equipo decide
// otra cosa.
const AUTHOR_ROLES = ['describer', 'identifier', 'collector'];

const dateFormat = new Intl.DateTimeFormat('es-CR', { dateStyle: 'long' });

// "S. Valerio" → "Valerio, S."; "M. Mata" → "Mata, M.". Si el nombre no
// empieza con iniciales se deja como lo escribió el equipo: adivinar cuál
// palabra es el apellido daría citas equivocadas.
export function apaName(name) {
  const match = /^((?:\p{Lu}\.[\s-]*)+)(\p{L}.*)$/u.exec(name.trim());
  return match ? `${match[2]}, ${match[1].trim()}` : name.trim();
}

// APA en español: "A", "A y B", "A, B y C". Sin repetir a nadie. Con más de
// 20, los primeros 19, puntos suspensivos y el último.
export function apaAuthors(people) {
  const names = AUTHOR_ROLES.flatMap((role) => people[role] ?? []);
  const authors = [...new Set(names.map(apaName))];
  if (authors.length > 20) return `${authors.slice(0, 19).join(', ')}, … ${authors.at(-1)}`;
  if (authors.length < 2) return authors[0] ?? '';
  return `${authors.slice(0, -1).join(', ')} y ${authors.at(-1)}`;
}

// Partes de la cita. name: nodo con el nombre, para conservar la cursiva
// científica; address: dirección completa de la ficha.
export function citationNodes({ code, published_year: year }, people, name, address) {
  const date = `(${year ?? 's. f.'}). `;
  const authors = apaAuthors(people);
  // Sin autoría, APA pone el título primero y la fecha después.
  const start = authors ? [`${authors}${authors.endsWith('.') ? '' : '.'} ${date}`] : [];
  const title = [name, ` (${code}) [Espécimen de colección]. `];
  return [
    ...start,
    ...title,
    ...(authors ? [] : [date]),
    `${COLLECTION}. Recuperado el ${dateFormat.format(new Date())}, de ${address}`,
  ];
}
