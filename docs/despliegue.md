# Despliegue en el hosting

Cómo publicar el sistema en un cPanel con PHP 8.5 y MariaDB 10.3. Los pasos van en orden. El sistema está publicado desde el 14 de diciembre de 2026 en `https://coleccion-micologica-citted.com`; para subir una versión nueva, ir directo al paso 8.

En los comandos y archivos se cambia:

- `USUARIO`: el usuario de cPanel.
- `DOMINIO`: la dirección del sitio, sin `https://` ni `/` al final. Hoy, `coleccion-micologica-citted.com`.

Los comandos de la computadora son para PowerShell, desde la carpeta del proyecto. Los archivos que generan van a `backups/`, que git ignora. Si la carpeta no existe:

```powershell
New-Item -ItemType Directory -Force backups
```

`tar.exe` se escribe con la ruta completa porque Git instala otro con el mismo nombre. Ese no hace un zip de verdad, aunque el archivo termine en `.zip`, y cPanel no podría extraerlo.

## El servidor actual

Lo que tiene de particular y cambia algún paso:

| Qué                      | Cómo es                                                                | Qué se hace                                                     |
| ------------------------ | ---------------------------------------------------------------------- | --------------------------------------------------------------- |
| Directorio de inicio     | `/media/USUARIO`, no `/home/USUARIO`                                   | Se usa en todas las rutas                                       |
| Terminal                 | No hay SSH ni Terminal                                                 | Un trabajo de cron de una sola vez ("Comandos sin SSH")         |
| Permisos al extraer      | Los zip hechos en Windows quedan con carpetas `0777` y archivos `0666` | Corregirlos después de cada extracción (paso 1.5)               |
| Extensión de la base     | Se llama `nd_pdo_mysql`                                                | Se activa en lugar de `pdo_mysql` (paso 2.2)                    |
| `session.gc_maxlifetime` | El selector de PHP no la deja cambiar                                  | Las sesiones van en una carpeta propia (paso 2.3)               |
| Disco                    | 500 MB                                                                 | Borrar los zip después de extraerlos; un solo respaldo de fotos |

### Comandos sin SSH

Donde la guía trae un comando de Linux (`bash`), se corre con **Trabajos de cron**:

1. Crear un trabajo para dentro de dos o tres minutos, con la hora, el día y el mes de hoy. La hora es la del servidor, que cPanel muestra en esa página.
2. Pegar el comando en una sola línea, con `$HOME` en lugar de `~` y con `\%` en lugar de `%`. Para ver el resultado, agregar al final `> $HOME/resultado.txt 2>&1`.
3. Revisar el resultado en el Administrador de archivos y **borrar el trabajo**: si queda, se repite cada año.

## 1. Estructura en el servidor

```
/home/USUARIO/
├── coleccion/                  no se ve desde internet
│   ├── backend/                código de la API y config.php
│   ├── database/               esquema y scripts de consola
│   └── sesiones/               sesiones abiertas (paso 2.3)
└── public_html/                lo único público
    ├── .htaccess, index.html, 404.html, robots.txt
    ├── app/, assets/, catalogo/, h/
    ├── api/
    │   ├── .htaccess           copia de backend/public/.htaccess
    │   └── index.php           dos líneas, ver abajo
    └── fotos/                  una carpeta por recolecta
```

La ruta completa se ve en la página principal de cPanel, en **Directorio de inicio**. Si no es `/home/USUARIO` (en el servidor actual es `/media/USUARIO`), se cambia en todos los pasos. Si el sitio va en un subdominio, cPanel puede darle otra carpeta: se ve en **Dominios → Raíz del documento**, y es la que se usa en lugar de `public_html`.

### 1.1 Código de la API

```powershell
C:\Windows\System32\tar.exe -a -cf backups\codigo.zip --exclude=backend/config.php backend database
```

El `config.php` local no se sube: en el servidor se crea otro (paso 4). En el **Administrador de archivos** de cPanel:

1. Crear la carpeta `coleccion` en el directorio de inicio, al lado de `public_html` y no adentro.
2. Subir `codigo.zip` a `coleccion`, extraerlo y borrar el zip.

### 1.2 Limpiar public_html

Quitar lo que cPanel pone por defecto (`index.html`, `default.html`, imágenes de bienvenida). **No borrar** `.well-known` (la usa el certificado HTTPS) ni `cgi-bin`.

Para ver los archivos que empiezan con punto: **Configuración → Mostrar archivos ocultos**.

### 1.3 Sitio

```powershell
npm ci
npm run build:hosting
Select-String -Path dist\index.html -Pattern '/coleccion-micologica/'
C:\Windows\System32\tar.exe -a -cf backups\sitio.zip -C dist .
```

El tercer comando no debe mostrar nada.

> **Atención:** `npm run build`, sin `:hosting`, compila para la carpeta `/coleccion-micologica/`. Subido a la raíz del dominio, el sitio sale en blanco o sin estilos.

Subir `sitio.zip` a `public_html`, extraerlo y borrar el zip. Comprobar que quedaron `.htaccess`, `404.html`, `robots.txt` y `favicon.ico`.

> **Si ya había un `.htaccess`:** cPanel guarda ahí la versión de PHP, algunas opciones y las redirecciones, y al extraer el zip se pierden. Antes de reemplazarlo, copiar los bloques que dicen `cPanel-generated` y pegarlos al final del nuevo, o repetir después los pasos 2.1 y 2.3. Vale también para cada actualización del sitio.

### 1.4 Puerta de entrada de la API

Crear la carpeta `public_html/api` con dos archivos:

- `.htaccess`: copia exacta de `coleccion/backend/public/.htaccess`.
- `index.php`, con la ruta real del servidor:

  ```php
  <?php
  require '/home/USUARIO/coleccion/backend/public/index.php';
  ```

Así `config.php`, que lleva la contraseña de la base, y `src/` nunca están en la carpeta pública. Si un día PHP dejara de funcionar y el servidor mostrara los archivos como texto, solo se verían esas dos líneas.

### 1.5 Permisos

Carpetas `755` y archivos `644`, sin tocar `.well-known`, `cgi-bin`, las sesiones ni `config.php`, que tienen los suyos. Una carpeta en `777` la puede cambiar cualquier proceso del servidor.

```bash
find $HOME/coleccion $HOME/public_html -mindepth 1 \( -path "$HOME/public_html/.well-known" -o -path "$HOME/public_html/cgi-bin" -o -path "$HOME/coleccion/sesiones" -o -path "$HOME/coleccion/backend/config.php" \) -prune -o -type d -exec chmod 755 {} + -o -type f -exec chmod 644 {} +
```

## 2. Preparar cPanel

### 2.1 Dirección y HTTPS

Dirección del sitio: `https://coleccion-micologica-citted.com`.

1. La dirección principal va sin `www`. `public/.htaccess` redirige la otra con 301: no hace falta crear la redirección en cPanel. La cookie de sesión vale para una sola dirección, y los QR llevan escrita la que estaba abierta al imprimir las etiquetas.
2. En **SSL/TLS Status**, correr AutoSSL para las dos.
3. Abrir `https://DOMINIO` y comprobar que el navegador no muestra advertencias.

No seguir sin HTTPS: el `.htaccess` del sitio redirige todo a `https://`, la sesión no funciona sin él (paso 4) y el navegador no da la ubicación para el formulario.

**Las etiquetas definitivas se imprimen entrando por `https://DOMINIO`, nunca desde `localhost`:** el QR lleva la dirección desde la que se abre la página de etiquetas.

### 2.2 Versión de PHP y extensiones

En **Select PHP Version** o **MultiPHP Manager**, elegir para el dominio PHP 8.5 (mínimo 8.2).

| Extensión   | Para qué                                                      | Necesaria                      |
| ----------- | ------------------------------------------------------------- | ------------------------------ |
| `pdo_mysql` | Conexión a la base. En CloudLinux se llama `nd_pdo_mysql`     | Siempre                        |
| `mbstring`  | Largo y mayúsculas de textos con tildes                       | Siempre                        |
| `fileinfo`  | Revisar que una foto subida sea de verdad una imagen          | Siempre                        |
| `gd`        | Comprimir a WebP las fotos que carga `import-photos.php`      | Solo en la opción B del paso 3 |
| `exif`      | Girar esas fotos según la cámara, también `import-photos.php` | Solo en la opción B del paso 3 |

Las fotos que se suben desde la página las comprime el navegador: ahí el servidor no usa `gd`. El código también usa `session`, `json`, `hash` y `ctype`, que PHP trae activas.

### 2.3 Opciones de PHP

En **Select PHP Version → Options** o **MultiPHP INI Editor**:

| Opción                   | Valor   | Por qué                                                                                        |
| ------------------------ | ------- | ---------------------------------------------------------------------------------------------- |
| `upload_max_filesize`    | `4M`    | La API acepta hasta 2 MB por archivo. Con margen, es ella la que responde con un mensaje claro |
| `post_max_size`          | `8M`    | La foto y su miniatura van en la misma petición: hasta 4 MB, más lo que agrega el formulario   |
| `session.gc_maxlifetime` | `28800` | 8 horas en segundos, igual que `lifetime_minutes` en `config.php`                              |
| `display_errors`         | `Off`   | Los errores van al registro del servidor, no a la pantalla                                     |

`Session.php` ya pide las 8 horas, pero en algunos cPanel una tarea del sistema borra las sesiones según el valor del `php.ini`. Con el valor por defecto (1440 segundos), la sesión se cerraría tras 24 minutos sin uso.

**Si `session.gc_maxlifetime` no está en la lista** (es el caso del servidor actual), se guardan las sesiones en una carpeta propia, que esa tarea no revisa:

1. Crear `~/coleccion/sesiones` con permisos `700`.
2. Poner `session.save_path` en `/home/USUARIO/coleccion/sesiones`.
3. Iniciar sesión y comprobar que aparece un archivo en esa carpeta.

### 2.4 Base de datos

1. En **Bases de datos MySQL**, crear la base y un usuario con una contraseña generada por cPanel. cPanel antepone `USUARIO_` a los dos nombres.
2. Agregar el usuario a esa base, y a ninguna otra, con los permisos `SELECT`, `INSERT`, `UPDATE` y `DELETE`. La API no crea ni cambia tablas; eso se hace en phpMyAdmin, que entra con otro usuario.
3. En **phpMyAdmin**, **seleccionar esa base** en la lista de la izquierda, abrir la pestaña **Importar**, elegir `database/migrations/001_schema.sql` y dar **Continuar**. Tienen que quedar 19 tablas.

El esquema se corre una sola vez, en una base vacía. Si falla a la mitad, borrar las tablas creadas y correrlo de nuevo.

## 3. Datos

Se copia la base local. **No se vuelve a importar el Excel:** crearía claves de QR nuevas, y las carpetas de fotos, que llevan la clave en el nombre, ya no coincidirían.

Desde que se hace el volcado, nadie registra nada en la base local: ese cambio no llegaría al servidor.

### 3.1 Borrar las cuentas de prueba

En el phpMyAdmin **local**, base `coleccion_micologica`. Primero ver cuáles son:

```sql
SELECT id, email, full_name, role, is_active FROM users ORDER BY id;
SELECT id, email FROM users WHERE email LIKE '%@ejemplo.com';
```

Si la segunda lista solo trae cuentas de prueba:

```sql
DELETE FROM users WHERE email LIKE '%@ejemplo.com';
```

Debe quedar al menos una cuenta `admin` activa, con una contraseña que se conozca: las cuentas se copian con la contraseña que tienen.

### 3.2 Volcado

Con MySQL encendido en XAMPP:

```powershell
C:\xampp\mysql\bin\mariadb-dump.exe --user=root --no-create-info --replace --ignore-table=coleccion_micologica.login_attempts --default-character-set=utf8mb4 --result-file=backups\datos.sql coleccion_micologica
```

Si ese archivo no existe, es `mysqldump.exe`, en la misma carpeta y con las mismas opciones. Si `root` tiene contraseña, agregar `--password`.

| Opción                    | Por qué                                                                                               |
| ------------------------- | ----------------------------------------------------------------------------------------------------- |
| `--no-create-info`        | Solo datos: las tablas ya las creó `001_schema.sql`                                                   |
| `--replace`               | El esquema ya inserta la fila de `counters`. Un `INSERT` chocaría con ella; así queda el número local |
| `--ignore-table`          | Los intentos fallidos de ingreso son correos e IP que no hacen falta                                  |
| `--default-character-set` | Conserva tildes y eñes                                                                                |
| `--result-file`           | **Nunca usar `>`:** PowerShell 5 guardaría el archivo en UTF-16 y la importación fallaría             |

> **El archivo lleva los hash de las contraseñas y datos que no son públicos.** No se comparte, no se sube a Drive ni al repositorio, y se borra al terminar (paso 3.4).

### 3.3 Quitar la primera línea

Las versiones nuevas de `mariadb-dump` empiezan el archivo con una línea que dice `enable the sandbox mode`. MariaDB 10.3 no la entiende y la importación fallaría. Esto la quita solo si está:

```powershell
$archivo = Join-Path (Get-Location) 'backups\datos.sql'
$lineas = [IO.File]::ReadAllLines($archivo)
if ($lineas[0] -match 'sandbox mode') { [IO.File]::WriteAllLines($archivo, [string[]]$lineas[1..($lineas.Count - 1)]) }
Get-Content $archivo -TotalCount 1
```

El último comando debe mostrar `-- MariaDB dump …`.

### 3.4 Importar y comparar

1. En el phpMyAdmin **del hosting**, seleccionar la base, pestaña **Importar**, elegir `datos.sql`, juego de caracteres `utf-8`, **Continuar**.
2. Correr esto en la base local y en la del hosting. Los cinco números tienen que ser iguales:

   ```sql
   SELECT 'recolectas' AS dato, COUNT(*) AS total FROM specimens
   UNION ALL SELECT 'publicadas', COUNT(*) FROM specimens WHERE publication_status = 'published'
   UNION ALL SELECT 'fotos', COUNT(*) FROM photos
   UNION ALL SELECT 'cuentas', COUNT(*) FROM users
   UNION ALL SELECT 'próximo código', next_value FROM counters WHERE name = 'specimen_code';
   ```

3. Borrar el volcado de la computadora:

   ```powershell
   Remove-Item backups\datos.sql
   ```

Si aparecen avisos 1906 sobre `scientific_name` o `species_key` en `taxa`, no hay que hacer nada: son columnas que la base calcula sola y por eso ignora el valor del archivo.

Quedan en aviso gracias a una línea del inicio del volcado, que **no se debe borrar**:

```sql
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
```

Esa línea quita el modo estricto mientras dura la importación. MariaDB 10.3 lo trae activo, y con él el mismo aviso es un error que detiene la importación en `taxa`. Si aparece `ERROR 1906`, el archivo perdió esa línea o se importó por partes: repetir el volcado e importarlo entero. Como usa `REPLACE`, se puede importar otra vez sobre la misma base.

### 3.5 Fotos

```powershell
C:\Windows\System32\tar.exe -a -cf backups\fotos.zip -C data/fotos .
```

1. Crear la carpeta `public_html/fotos`.
2. Subir ahí `fotos.zip`, extraerlo y **borrar el zip**: en esa carpeta cualquiera podría descargarlo.
3. Comprobar que las carpetas quedaron directamente en `fotos/` (`fotos/CITTED-0001-…/`) y no en `fotos/fotos/`.
4. Corregir los permisos (paso 1.5).

Cada foto son dos archivos, la grande y la miniatura: tiene que haber el doble de archivos que de fotos en la base.

```bash
find ~/public_html/fotos -type f | wc -l
```

### 3.6 Opción B: empezar de cero

Solo si no hay una base local que conservar. Reemplaza los pasos 3.1 a 3.5:

1. Dejar la base solo con `001_schema.sql` y hacer el paso 4, incluida la primera cuenta.
2. Entrar como administración y cargar el Excel en **Importar** ([importacion.md](importacion.md)).
3. Subir las fotos originales a una carpeta **fuera** de `public_html` y correr por SSH, primero en modo prueba. Necesita `gd` con WebP y `exif` en el PHP de la consola:

   ```bash
   php ~/coleccion/database/seeds/import-photos.php ~/FOTOS
   php ~/coleccion/database/seeds/import-photos.php ~/FOTOS --run
   ```

4. Borrar la carpeta de las fotos originales: traen la ubicación GPS de la cámara.

## 4. Configuración de la API

En `~/coleccion/backend`, copiar `config.example.php` como `config.php` y cambiar estos valores:

| Valor                     | En el hosting                     | Por qué                                                                                       |
| ------------------------- | --------------------------------- | --------------------------------------------------------------------------------------------- |
| `db.host`                 | `localhost`                       | cPanel da los permisos a `USUARIO_x@localhost`; con `127.0.0.1` la base puede negar el acceso |
| `db.name`                 | `USUARIO_` + nombre de la base    | Como aparece en cPanel (paso 2.4)                                                             |
| `db.user`                 | `USUARIO_` + nombre del usuario   | Igual                                                                                         |
| `db.pass`                 | La contraseña de ese usuario      | Solo va aquí y en `~/.my.cnf` (paso 7.1)                                                      |
| `app.env`                 | `production`                      | Con `local`, los errores muestran detalles internos                                           |
| `session.cookie_secure`   | `true`                            | La cookie de sesión solo viaja por HTTPS                                                      |
| `paths.public_photos_dir` | `/home/USUARIO/public_html/fotos` | Copias con marca de agua                                                                      |
| `paths.photos_dir`        | `/home/USUARIO/coleccion/fotos`   | Donde se copiaron las fotos. Sin `/` al final                                                 |

Los demás valores quedan igual.

Permisos `600`, para que solo lo lea la cuenta de cPanel. En el Administrador de archivos, **Permisos**; por consola:

```bash
chmod 600 ~/coleccion/backend/config.php
```

### Primera cuenta

Si se copió la base local, las cuentas ya están y este paso no hace falta. Si no hay ninguna, se crea por SSH:

```bash
php -v
php ~/coleccion/database/seeds/create-admin.php correo@ejemplo.com "Nombre Completo" admin
```

La contraseña temporal se muestra una sola vez y el sistema pide cambiarla al entrar. Las demás cuentas se crean desde la página **Cuentas**.

El `php` de la consola puede ser otra versión que la del sitio. Si `php -v` muestra una menor que 8.2, usar la ruta completa. En servidores con CloudLinux suele ser `/opt/alt/phpXX/usr/bin/php`; para PHP 8.5, `/opt/alt/php85/usr/bin/php`.

## 5. Verificación

Se hace completa al publicar y después de cada actualización.

> **No crear recolectas de prueba en el hosting: cada una gasta un código que no se reutiliza.** Para probar se usa una recolecta que ya existe.

### En el navegador

- [ ] `https://DOMINIO` abre sin advertencias, y `http://DOMINIO` pasa solo a `https://`.
- [ ] `https://www.DOMINIO/catalogo/` pasa a `https://DOMINIO/catalogo/`.
- [ ] La pestaña muestra el ícono (puede tardar: el navegador lo guarda aparte) y `https://DOMINIO/favicon.ico` abre.
- [ ] La portada muestra fotos y cifras.
- [ ] El catálogo muestra las recolectas, y el buscador funciona.
- [ ] Una ficha pública abre desde el catálogo, con sus fotos y su QR (el QR solo sale en computadora).
- [ ] Se puede ingresar, y **Cerrar sesión** vuelve al ingreso.
- [ ] En el detalle de una recolecta, el QR **en pantalla** se escanea con el celular, sin imprimirlo, y abre su ficha en `https://DOMINIO/h/`.
- [ ] En una recolecta existente se sube una foto, se ve y se borra.
- [ ] `https://DOMINIO/fotos/` da 403 y no una lista de carpetas.
- [ ] `https://DOMINIO/robots.txt` abre.
- [ ] `https://DOMINIO/privacidad.html` abre, también desde el enlace del ingreso.
- [ ] `https://DOMINIO/no-existe/` muestra "No encontramos esta página", con logos y estilos.

### Con curl

En PowerShell se escribe `curl.exe`: `curl` solo es otro comando. Primero, la dirección:

```powershell
$sitio = 'DOMINIO'
```

**API.** Con `-i` y no con `-I`: la API solo atiende `GET`, y `-I` manda otro tipo de petición.

```powershell
curl.exe -s -i "https://$sitio/api/v1/auth/me"
curl.exe -s -i "http://$sitio/api/v1/auth/me"
```

- [ ] La primera da `401` con `{"error":{"code":"UNAUTHENTICATED", …`.
- [ ] La segunda da `301` con `Location: https://…`.

**Cabeceras.** Se corre en la carpeta del proyecto, con el mismo `dist/` que se subió:

```powershell
$css = (Get-ChildItem dist\assets\app-*.css | Select-Object -First 1).Name
$foto = ((Invoke-RestMethod "https://$sitio/api/v1/public/catalog").specimens | Where-Object cover | Select-Object -First 1).cover.storage_path
curl.exe -s -I "https://$sitio/"
curl.exe -s -I "https://$sitio/assets/$css"
curl.exe -s -I "https://$sitio/fotos/$foto"
```

- [ ] Las tres dan `200` y traen:
  - `X-Content-Type-Options: nosniff`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `Content-Security-Policy: frame-ancestors 'self'`
  - `Strict-Transport-Security: max-age=86400`
- [ ] `Cache-Control` es distinto en cada una:
  - página: `no-cache`
  - assets: `public, max-age=31536000, immutable`
  - foto: `public, max-age=31536000`

Desde el 21 de diciembre de 2026, si el HTTPS no dio problemas, subir `max-age=86400` a `31536000` en `public/.htaccess`.

## 6. Problemas comunes

Los errores se ven en **Errores** (cPanel) y en los archivos `error_log`, que suelen quedar en la carpeta del PHP que falló (`public_html/api/error_log`). La pantalla solo muestra un mensaje general, a propósito.

| Síntoma                                                               | Causa probable                                                                                                               | Arreglo                                                                                                 |
| --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Página en blanco o sin estilos; `/assets/…` da 404                    | Se compiló con `npm run build`, sin `:hosting`                                                                               | Compilar con `npm run build:hosting` y subir de nuevo (paso 1.3)                                        |
| Error 500 en todo el sitio, también en `robots.txt`                   | El servidor no acepta una regla de `public_html/.htaccess`                                                                   | El registro de errores de cPanel dice cuál. Para confirmarlo, cambiarle el nombre al archivo un momento |
| Error 500 solo en la API                                              | Falta `config.php`, la ruta del `require` de `api/index.php` está mal o falta una extensión de PHP                           | Ver `error_log`. Revisar los pasos 1.4, 2.2 y 4                                                         |
| Error 500 en la API y `Access denied` en el registro                  | `db.host` no es `localhost`, falta `USUARIO_` en el nombre de la base o del usuario, o el usuario no está agregado a la base | Revisar los pasos 2.4 y 4                                                                               |
| `/api/…` da 404 con la página "No encontramos esta página"            | Falta `public_html/api/.htaccess`, o el servidor no tiene `mod_rewrite`                                                      | Copiar el archivo (paso 1.4); si ya está, pedir `mod_rewrite` al proveedor                              |
| La persona ingresa y vuelve al ingreso                                | `cookie_secure` es `true` y se entró por HTTP, o se pasa de la dirección con `www` a la que no lo lleva                      | Entrar siempre por HTTPS y por la dirección principal; redirigir la otra (paso 2.1)                     |
| La sesión se cierra sola a los pocos minutos                          | `session.gc_maxlifetime` quedó en el valor por defecto                                                                       | Ponerlo en `28800` o usar una carpeta de sesiones propia (paso 2.3)                                     |
| La foto no sube y dice que es más grande de lo que acepta el servidor | La petición pasó de `post_max_size` y PHP la descartó entera                                                                 | Ponerlo en `8M` (paso 2.3)                                                                              |
| Las fotos no se suben                                                 | Límites de PHP muy bajos, `paths.photos_dir` mal escrito o PHP no puede escribir en `fotos/`                                 | Revisar los pasos 2.3 y 4; la carpeta `fotos/` debe ser de `USUARIO` y tener permisos `755`             |
| El sitio usa otra versión de PHP                                      | Al reemplazar `.htaccess` se perdió el bloque de cPanel                                                                      | Elegir la versión otra vez (paso 2.2)                                                                   |
| El servidor es LiteSpeed y no Apache                                  | Lee `.htaccess`, pero puede ignorar algunas reglas                                                                           | Repetir toda la verificación del paso 5                                                                 |
| La página no carga y dice "demasiadas redirecciones"                  | Quedó una redirección de `www` o de HTTPS creada en cPanel que choca con la de `.htaccess`                                   | Borrarla en **Dominios → Redirige** y quitar su bloque del final de `public_html/.htaccess`             |

## 7. Respaldos

Dónde se guardan las copias y cada cuánto se prueban está en [respaldos.md](respaldos.md). Aquí, cómo se hacen en este servidor.

### 7.1 Contraseña para el respaldo

Crear `~/.my.cnf` con el usuario de la aplicación (el del paso 2.4), para no escribir la contraseña en el cron. Si ya existe, editarlo en lugar de reemplazarlo. Las comillas hacen falta si la contraseña tiene `#`:

```ini
[client]
user="USUARIO_x"
password="la contraseña de ese usuario"
```

```bash
chmod 600 ~/.my.cnf
mkdir -p ~/respaldos
chmod 700 ~/respaldos
```

### 7.2 Base de datos, todos los días

En **Trabajos de cron**, uno diario (por ejemplo `15 3 * * *`), en una sola línea y con el nombre real de la base:

```bash
f=$HOME/respaldos/base-$(date +\%F).sql; mysqldump --single-transaction --no-tablespaces --default-character-set=utf8mb4 USUARIO_base > $f && gzip -f $f && find $HOME/respaldos -name 'base-*.sql.gz' -mtime +30 -delete
```

- `--single-transaction` y `--no-tablespaces`: el usuario de la aplicación no tiene los permisos `LOCK TABLES` ni `PROCESS`, y sin estas opciones el respaldo puede fallar.
- `\%`: en cron, un `%` sin la barra corta el comando. Para probarlo por SSH, se quita la barra.
- `&&`: si el volcado falla, no se comprime ni se borran los respaldos viejos.

Al día siguiente, comprobar en el Administrador de archivos que hay un archivo en `respaldos` y que pesa más de unos pocos KB.

### 7.3 Fotos, una vez al mes

Otro trabajo de cron, el día 1 de cada mes (`30 3 1 * *`):

```bash
rm -f $HOME/respaldos/fotos-*.tar; tar -cf $HOME/respaldos/fotos-$(date +\%Y-\%m).tar -C $HOME/coleccion fotos
```

- **Bajarlo en los primeros días del mes.** El siguiente borra el anterior antes de empezar, porque en los 500 MB del disco no caben dos.
- `.tar` y no `.tar.gz`: las fotos WebP ya están comprimidas y volver a comprimirlas no ahorra espacio.
- Para hacer el primero sin esperar al día 1, usar un trabajo de una sola vez ("Comandos sin SSH").

### 7.4 Copias fuera del servidor

Un respaldo que solo está en el servidor se pierde con el servidor: bajar también el último de la base, al menos una vez por semana. Lleva los hash de las contraseñas y datos que no son públicos, así que se guarda cifrado.

### 7.5 Prueba de restauración

Se hace en la computadora, con XAMPP, y nunca sobre la base del hosting:

1. En el phpMyAdmin local, crear una base vacía `prueba_restauracion`, con cotejamiento `utf8mb4_unicode_ci`.
2. Seleccionarla e importar el `.sql.gz` (phpMyAdmin lo abre sin descomprimir). Este respaldo ya trae las tablas: no hay que correr `001_schema.sql`. Si la importación falla en la primera línea, descomprimirlo y quitarla como en el paso 3.3.
3. Correr la consulta del paso 3.4 y comparar con el hosting. Puede haber diferencias si se registró algo después del respaldo.
4. Borrar la base `prueba_restauracion`.

## 8. Cómo actualizar

1. Hacer un respaldo de la base (paso 7.2).
2. Si hay una migración nueva (`database/migrations/002_…sql`), correrla en el phpMyAdmin del hosting **antes** de subir el código que la usa. Las que ya se corrieron no se repiten.
3. **API:** crear `codigo.zip` (paso 1.1), subirlo a `~/coleccion` y extraerlo encima de lo que hay. No trae `config.php`, así que el del servidor no se toca. Borrar el zip.
4. **Sitio:**
   - Compilar y crear `sitio.zip` (paso 1.3), siempre con `npm run build:hosting`.
   - Copiar los bloques `cPanel-generated` del `.htaccess` actual.
   - Subir el zip a `public_html`, extraerlo encima y borrarlo. Eso reemplaza todo menos `api/` y `fotos/`, que no vienen en el zip. **Nunca borrar `fotos/`:** las que se subieron desde la página solo están ahí.
   - Pegar los bloques de cPanel al final del `.htaccess` nuevo. Si hay uno que redirige `www`, no se pega: el archivo ya trae esa regla.
5. Si cambió `backend/public/.htaccess`, copiarlo otra vez a `public_html/api/`.
6. Corregir los permisos (paso 1.5).
7. Repetir la verificación del paso 5.

Los archivos viejos de `assets/` se pueden borrar: son los que no están en el `dist/assets/` nuevo. Conviene esperar un día, por si alguien tiene una página abierta de antes.

## Estado de esta guía

- **Probada en el hosting** el 14 de diciembre de 2026 (cPanel 110, Apache, PHP 8.5, MariaDB 10.3): estructura, base, importación en phpMyAdmin, fotos, sesiones, HTTPS, respaldo diario y toda la verificación del paso 5.
- **Sin probar en el hosting:** la opción B (paso 3.6), el respaldo mensual de las fotos (paso 7.3) y la prueba de restauración (paso 7.5).
