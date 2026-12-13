# API en PHP

API del sistema: PHP puro, sin Composer ni dependencias. El contrato de las rutas está en [docs/api.md](../docs/api.md) y las razones en la [decisión 0001](../docs/decisiones/0001-hosting-propio-php-mariadb.md).

## Correrla en local (XAMPP)

1. En XAMPP, encender MySQL (es MariaDB).
2. En phpMyAdmin, crear la base `coleccion_micologica` con cotejamiento `utf8mb4_unicode_ci` y correr `database/migrations/001_schema.sql` en la pestaña SQL.
3. Copiar `backend/config.example.php` como `backend/config.php`. Los valores ya son los de XAMPP.
4. Crear la primera cuenta:

   ```
   php database/seeds/create-admin.php correo@ejemplo.com "Nombre Completo" admin
   ```

5. En una terminal `npm run api` y en otra `npm run dev`. Vite envía `/api` y `/fotos` al puerto 8000.

`php` tiene que estar en el PATH. Si la terminal no lo encuentra, agregar `C:\xampp\php` al PATH de Windows, o solo para esa terminal de PowerShell:

```
$env:Path += ";C:\xampp\php"
```

## Cargar las fotos de Drive

Para las fotos que ya existían antes del sistema. Lee una carpeta local con sus subcarpetas y asigna cada foto a su recolecta por el código del nombre (`CITTED 0054 Mycena sp (4).jpg` → CITTED-0054).

```
php database/seeds/import-photos.php "C:\ruta\FOTOS"
php database/seeds/import-photos.php "C:\ruta\FOTOS" --run
```

El primero es el modo prueba: solo muestra el reporte, no escribe nada. Con `--run` hace la carga.

- Todas quedan como fotos de campo, sin crédito de fotógrafo, y en el historial a nombre de la primera cuenta administradora.
- Se comprimen igual que en la página y sin los metadatos de la cámara (incluido el GPS).
- Se salta lo que no es de la colección (descartes, evidencias, nombres sin código) y dice el motivo. Las reglas están en `skipReason()`.
- Se puede volver a correr: las recolectas que ya tienen fotos se saltan enteras. Si se corta a la mitad, continúa con las que faltan.
- Necesita las extensiones `gd` (con WebP) y `exif` de PHP; en XAMPP ya vienen.

## Carpetas

| Ruta                 | Qué tiene                                                        |
| -------------------- | ---------------------------------------------------------------- |
| `public/`            | Único punto de entrada. Es lo único que se publica (como `/api`) |
| `src/Http/`          | Petición, respuesta, rutas y errores                             |
| `src/Db/`            | Conexión a MariaDB y transacciones                               |
| `src/Auth/`          | Sesión, CSRF, permisos y límite de intentos                      |
| `src/Routes/`        | Un archivo por módulo con sus rutas                              |
| `config.example.php` | Plantilla de `config.php`, que nunca va al repositorio           |
| `dev-router.php`     | Solo para el servidor local de PHP                               |

Los errores inesperados salen en la terminal de `npm run api` (en el hosting, en el registro de errores de PHP).
