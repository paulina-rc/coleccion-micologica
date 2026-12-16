# Fotografías de las recolectas

Cómo se guardan, se nombran y se borran las fotos. Sirve para mantener el sistema, hacer respaldos y cambiar de hosting.

## Dónde viven

| Qué                             | Dónde                                                                       |
| ------------------------------- | --------------------------------------------------------------------------- |
| El archivo                      | Carpeta `paths.photos_dir` de `backend/config.php`                          |
| En local                        | `data/fotos/` (ignorada por git: las fotos reales nunca van al repositorio) |
| En el hosting, originales       | `coleccion/fotos/`, fuera de la carpeta pública                             |
| En el hosting, copias públicas  | `public_html/fotos/` (`paths.public_photos_dir`), con marca de agua         |
| Tipo, número, ruta y recolecta  | Tabla `photos` de la base                                                   |
| Crédito de quien tomó las fotos | Tabla `person_specimen`, rol `photographer`                                 |

El público ve una copia de hasta 1200 px con el logo del CITTED visible en la esquina y otro casi transparente en el centro (`backend/src/Services/Watermark.php`). La original solo se entrega con sesión, por `GET /api/v1/photos/{id}/file`. Las dos carpetas usan los mismos nombres. La copia se crea al subir la foto y se borra con ella.

Si cambia el logo o su tamaño: reemplazar los `watermark-*.png` de `backend/assets/` o las constantes de `Watermark.php`, subir el número de `MARK` en `src/photos/photo-paths.js` y correr `php database/seeds/watermark-photos.php --all`.

Solo el personal con sesión puede subir o borrar fotos. Ninguna de las carpetas se puede listar.

## Nombres

```
CITTED-0077-k7f3q9/                       carpeta: código + clave del QR
├── CITTED-0077_field_01.webp             foto grande
├── CITTED-0077_field_01_thumb.webp       miniatura
├── CITTED-0077_lab_01.webp
└── CITTED-0077_lab_01_thumb.webp
```

- **Carpeta con la clave del QR:** cualquiera con la dirección ve la foto. Con la clave en la carpeta, la dirección no se adivina solo con el código.
- **Tipos** (columna `kind`): `field` (Campo), `lab` (Laboratorio), `detail` (Detalle).
- **Número:** consecutivo por tipo, con dos dígitos. Si se borra la última foto de un tipo, la siguiente vuelve a usar su número.
- **Miniatura:** mismo nombre con `_thumb` antes de la extensión. Su ruta no se guarda en la base: la calculan `thumbPath()` en `src/photos/photo-paths.js` y la misma regla en `PhotoService.php`.
- El nombre lo arma el servidor. El nombre del archivo que subió la persona no se usa.
- La extensión es `.jpg` solo si el navegador no sabe crear WebP (algunos Safari viejos).

## Compresión

La hace el navegador antes de subir (`src/photos/compress-photo.js`). En campo se sube con datos móviles: mandar unos 400 KB en lugar de 6 MB es la diferencia entre que suba o no.

| Archivo     | Lado más largo | Formato | Calidad                                |
| ----------- | -------------- | ------- | -------------------------------------- |
| Foto grande | 1600 px        | WebP    | 0,8 (baja a 0,7 y 0,6 si pasa de 2 MB) |
| Miniatura   | 480 px         | WebP    | 0,8                                    |

- La foto se vuelve a dibujar en un `<canvas>`, así el archivo nuevo **no lleva los metadatos EXIF**, que en un celular incluyen las coordenadas GPS exactas.
- Se respeta la orientación de la cámara (`imageOrientation: 'from-image'`).
- Se rechazan archivos que no son imagen y originales de más de 30 MB.
- Las fotos HEIC de iPhone se convierten solas a JPEG al elegirlas en el iPhone; en Windows, Chrome no las puede abrir.

La API vuelve a revisar cada archivo: el tipo real por su contenido (WebP, JPG o PNG), máximo 2 MB, y que la foto y su miniatura tengan el mismo formato.

## Subir y quitar

En `app/recolecta-editar.html?c=CITTED-0077`, sección "Fotografías" (`src/photos/photo-gallery.js`).

- Las fotos se guardan **al subirlas**, sin el botón Guardar. Antes del primer guardado la sección está bloqueada: todavía no hay código ni clave para la carpeta.
- Se suben de una en una. Si una falla, las demás siguen y al final se dice cuáles no subieron y por qué.
- **Subir:** la foto grande y su miniatura van en la misma petición. La API toma el número siguiente, guarda los dos archivos y crea la fila, en una transacción. Si algo falla, borra los archivos que alcanzó a guardar.
- **Quitar:** primero la fila y después los dos archivos. Si un archivo no se puede borrar, queda suelto (solo ocupa espacio) y se anota en el registro del servidor; nunca queda una fila que apunta a una foto que no existe.
- Si dos personas suben a la vez a la misma recolecta, la segunda espera y recibe el número siguiente.
- El crédito de "Fotografía" sí se guarda con el botón Guardar, como los demás créditos.

## Fotos que ya existían (Drive)

Las fotos de las giras anteriores al sistema se cargan con `database/seeds/import-photos.php`, que lee una carpeta con subcarpetas y toma el código del nombre de cada archivo. Usa la misma regla de nombres y la misma compresión. Cómo correrlo: [backend/README.md](../backend/README.md).

## Caché

Las fotos se piden con `?v=<id de la fila>` al final de la dirección (`photoUrls()`). Cuando un número se vuelve a usar, el id es otro, así que el navegador no muestra la foto vieja. Por eso el servidor las deja guardar en caché un año.

## Límites conocidos

- No hay leyenda por foto ni se pueden reordenar. La tabla ya tiene `caption` y `author_person_id` para hacerlo después.
- Las fotos cargadas desde Drive no tienen crédito de fotógrafo.
- El espacio depende del disco del hosting: 500 MB en el actual, de los que el sistema usaba unos 124 MB al publicarse (14 de diciembre de 2026, 541 fotos). Cada foto con su miniatura pesa unos 250 a 400 KB; los respaldos también ocupan disco.

## Respaldo y cambio de hosting

Las fotos no están en el repositorio. Se respaldan una vez al mes ([respaldos.md](respaldos.md)) y, al cambiar de hosting, se copian con las mismas carpetas ([migracion.md](migracion.md)): así la tabla `photos` sigue sirviendo sin cambios.
