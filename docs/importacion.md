# Importación del Excel

Carga en el sistema las recolectas del Excel del equipo (CITTED-0001 a CITTED-0076). Se hace una sola vez, desde `app/importar.html`.

## Quién puede usarla

Solo la cuenta de administración. El enlace "Importar" del menú solo aparece para esa cuenta. Si otra cuenta abre la página, ve "Solo la cuenta de administración puede importar.". La función `import_specimens` (`supabase/06_import_specimens.sql`) también lo rechaza.

## Cómo funciona

1. Se elige el archivo `.xlsx`. Se lee en el navegador: no se guarda nada todavía.
2. La página usa la hoja que tenga todos los encabezados (en el Excel del equipo, "Datos 2026"; la hoja "Indicaciones" se salta). Si ninguna los tiene, dice cuáles faltan.
3. Vista previa: resumen, advertencias y una tabla con cada recolecta.
4. Con la casilla "Revisé la vista previa" se habilita "Importar N recolectas". Se guardan todas en una sola transacción: si una fila falla, no se guarda ninguna y el mensaje dice cuál fue.

La base vuelve a validar todo al importar, aunque la página ya lo haya revisado.

## Columnas que lee

Se buscan por nombre, no por posición: el encabezado del Excel tiene que empezar con este texto (sin importar tildes ni mayúsculas).

Código fotográfico, Tabulador, Nombre del colector, Coinvestigadores, Identifica, Fecha, Hora, Equipo de campo, Lugar de colecta, Condiciones ambientales, ID, Orden, Tipo de sustrato, Altitud, Latitud, Longitud, Humedad, Forma general, Color en fresco, Olor en fresco, Ubicación en el bosque, Cantidad de cuerpos, Hábito de crecimiento, Mapa espórico, Píleo, Himenóforo, Estípite, Estructuras asociadas, Características organolépticas y Observaciones.

Las reglas están en `src/import/parse-row.js` y `src/import/sites-and-trips.js`.

## Reglas principales

| Dato                  | Regla                                                                                                                                                                                                                |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Texto                 | Sin espacios al inicio ni al final. "-", "NA" y vacío quedan sin dato. "No aplica", "Ausentes" y similares se conservan                                                                                              |
| Personas              | Se separan por "," y por " y ". El nombre queda tal como se escribió: "Jose Soro" y "J. Soro" son personas distintas. Un nombre repetido en la misma lista se guarda una vez                                         |
| Fecha                 | Fecha de Excel, "AAAA-MM-DD" o "DD/MM/AAAA"                                                                                                                                                                          |
| Hora                  | Hora de Excel o rangos como "9:30-12:00 md". Un 12:xx con "md" o "AM" es mediodía, como lo escribe el equipo                                                                                                         |
| Altitud               | Un número o un rango "1700-1800"                                                                                                                                                                                     |
| Coordenadas           | Se quitan los espacios (" - 84.37"). Un valor fuera de rango (por ejemplo, sin punto decimal) no se adivina: la fila queda sin coordenadas, con advertencia. Se guardan como "del sitio"                             |
| ID → estado           | Vacío o "?": sin identificar. Con "¿", "?" o "\*\*": por verificar. "Género sp.": hasta género. "Género epíteto": hasta especie. Otra cosa: sin identificar, con advertencia                                         |
| Orden                 | Solo si termina en "-ales" (así terminan los órdenes de hongos). Si no, no se guarda: el taxón lo comparten todas las recolectas de ese género                                                                       |
| Sitio y localidad     | Las formas de escribir un mismo sitio se juntan en uno ("San Vicente P.N. Juan Castro Blanco" → sitio "P.N. Juan Castro Blanco", localidad "San Vicente"). Un lugar desconocido crea un sitio nuevo, con advertencia |
| Gira o colecta suelta | Una fecha con 2 o más recolectas es una gira; con una sola, una colecta suelta. Las giras se crean con el nombre "Gira DD/MM/AAAA"                                                                                   |

El texto original del ID se guarda siempre en "Identificación aproximada", aunque el estado se calcule.

## Qué se omite

- Filas con código de campo (M2, M10…): no entran en esta importación.
- Filas vacías y códigos con otro formato.
- Códigos que ya existen en el sistema: se marcan "Ya existe" en la vista previa y no se tocan. Volver a importar el mismo Excel no sobrescribe lo que el equipo corrigió.

## El Excel no va al repositorio

El Excel nunca se sube al repositorio porque trae coordenadas de fincas privadas.
