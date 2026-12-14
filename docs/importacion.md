# Importación del Excel

Carga en el sistema las recolectas del Excel del equipo. Se usa para cargar los datos de antes del sistema; lo nuevo se registra con el formulario. Se hace desde `app/importar.html`.

Datos ya cargados (14 de diciembre de 2026): CITTED-0001 a CITTED-0106, del archivo con la hoja "Datos 2026".

## Quién puede usarla

Solo la cuenta de administración. El enlace "Importar" del menú solo aparece para esa cuenta. Si otra cuenta abre la página, ve "Solo la cuenta de administración puede importar.". Las rutas de la API (`POST /imports/check-codes` y `POST /imports`) también la rechazan.

## Cómo funciona

1. Se elige el archivo `.xlsx`. Se lee en el navegador: no se guarda nada todavía.
2. La página usa la hoja que tenga todos los encabezados (en el Excel del equipo, "Datos 2026"; la hoja "Indicaciones" se salta). Si ninguna los tiene, dice cuáles faltan.
3. Vista previa: resumen, advertencias y una tabla con cada recolecta. Las que ya existen en el sistema se marcan "Ya existe".
4. Con la casilla "Revisé la vista previa" se habilita el botón de importar. Otra casilla, desmarcada al inicio, decide si las recolectas quedan publicadas: publicadas, se ven en el catálogo público y en sus fichas QR.
5. La API guarda todas en una sola transacción: si una fila falla, no se guarda ninguna y el mensaje dice cuál fue.

La API vuelve a validar todo al importar (`backend/src/Services/ImportService.php`), aunque la página ya lo haya revisado.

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
| Gira o colecta suelta | Una fecha con 2 o más recolectas es una gira; con una sola, una colecta suelta. Las giras se crean con el nombre "Gira DD/MM/AAAA"; si ya hay una gira con esa fecha, se usa esa                                     |

El texto original del ID se guarda siempre en "Identificación aproximada", aunque el estado se calcule.

## Qué se omite

- Filas con código de campo (M2, M10…): no entran en esta importación.
- CITTED-0000: muestra descartada.
- Filas vacías y códigos con otro formato.
- Códigos que ya existen en el sistema: no se tocan. Volver a importar el mismo Excel no sobrescribe lo que el equipo corrigió.

## Código de las recolectas nuevas

Las recolectas importadas traen su propio código. Al terminar, el contador del formulario sube hasta el siguiente al código más alto (con 0106, la próxima recolecta del formulario es CITTED-0107). El contador nunca baja: un número de una recolecta borrada no se vuelve a dar.

## Las fotos van aparte

La importación solo carga datos. Las fotos de las giras anteriores se cargan con `database/seeds/import-photos.php` ([backend/README.md](../backend/README.md)), que toma el código del nombre de cada archivo.

## El Excel no va al repositorio

El Excel nunca se sube al repositorio porque trae coordenadas de fincas privadas. `.gitignore` ya excluye los `.xlsx`.
