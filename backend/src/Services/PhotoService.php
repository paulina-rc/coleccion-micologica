<?php

declare(strict_types=1);

namespace App\Services;

use App\Config;
use App\Db\Database;
use App\Http\ApiError;
use finfo;
use Throwable;

// Fotos de una recolecta: la original vive en paths.photos_dir, fuera de la
// carpeta pública, y solo se entrega con sesión. En paths.public_photos_dir
// hay una copia con marca de agua y el mismo nombre, que ve cualquiera. La
// tabla photos guarda la ruta, el tipo y el número (docs/photos.md).
//
//   CITTED-0077-k7f3q9/CITTED-0077_field_01.webp        foto grande
//   CITTED-0077-k7f3q9/CITTED-0077_field_01_thumb.webp  miniatura
//
// La carpeta lleva la clave del QR: las fotos se ven sin cuenta, pero la
// dirección no se adivina solo con el código.
final class PhotoService
{
    private const KINDS = ['field', 'lab', 'detail'];
    private const EXTENSIONS = ['image/webp' => 'webp', 'image/jpeg' => 'jpg', 'image/png' => 'png'];
    private const MAX_BYTES = 2 * 1024 * 1024;

    // null si la recolecta no existe.
    public static function list(string $code): ?array
    {
        $specimen = Database::run('SELECT id, code, qr_token FROM specimens WHERE code = ?', [$code])->fetch();
        if (!$specimen) {
            return null;
        }
        return [
            'code' => $specimen['code'],
            'specimen_id' => $specimen['id'],
            'folder' => self::folder($specimen),
            'photos' => SpecimenReader::photos([$specimen['id']])[$specimen['id']] ?? [],
        ];
    }

    // $full y $thumb: archivos subidos (Request::file). Devuelve la fila creada.
    public static function upload(string $code, ?string $kind, ?array $full, ?array $thumb, array $user): array
    {
        if (!in_array($kind, self::KINDS, true)) {
            throw ApiError::validation('Elija el tipo de foto: campo, laboratorio o detalle.', 'kind');
        }
        $extension = self::checkImage($full, 'full');
        // El nombre de la miniatura sale del de la foto grande: las dos
        // tienen que tener la misma extensión.
        if (self::checkImage($thumb, 'thumb') !== $extension) {
            throw ApiError::validation('La foto y su miniatura deben tener el mismo formato.', 'thumb');
        }

        return Database::transaction(function () use ($code, $kind, $full, $thumb, $extension, $user): array {
            // FOR UPDATE: si dos personas suben a la vez a la misma recolecta,
            // la segunda espera y recibe el número siguiente.
            $specimen = Database::run('SELECT * FROM specimens WHERE code = ? FOR UPDATE', [$code])->fetch();
            if (!$specimen) {
                throw ApiError::notFound('No se encontró la recolecta.');
            }
            $row = self::save($specimen, $kind, $extension, $full['tmp_name'], $thumb['tmp_name'], 'move_uploaded_file', $user);
            return [
                'id' => $row['id'],
                'kind' => $row['kind'],
                'position' => $row['position'],
                'storage_path' => $row['storage_path'],
            ];
        });
    }

    // Guarda los dos archivos y la fila con el número siguiente; devuelve la
    // fila. La usan la API y database/seeds/import-photos.php, para que la
    // regla de nombres esté en un solo lugar.
    //
    // Se llama dentro de una transacción, con la fila de la recolecta ya
    // bloqueada (FOR UPDATE). $write($full, $destino) pone cada archivo en su
    // lugar: $full y $thumb son lo que esa función sepa guardar (la ruta de un
    // archivo subido o el contenido de la imagen).
    public static function save(
        array $specimen,
        string $kind,
        string $extension,
        string $full,
        string $thumb,
        callable $write,
        array $user
    ): array {
        $position = 1 + Database::run(
            'SELECT COALESCE(MAX(position), 0) FROM photos WHERE specimen_id = ? AND kind = ?',
            [$specimen['id'], $kind]
        )->fetchColumn();

        // El nombre lo arma el servidor; el del archivo original no se usa.
        // Si quedó un archivo suelto con este nombre (sin fila), se
        // reemplaza: no es de ninguna foto.
        $path = sprintf('%s/%s_%s_%02d.%s', self::folder($specimen), $specimen['code'], $kind, $position, $extension);
        try {
            self::store($full, $path, $write);
            self::store($thumb, self::thumbPath($path), $write);
            foreach ([$path, self::thumbPath($path)] as $file) {
                Watermark::apply(self::absolute($file), self::publicPath($file));
            }
            Database::run(
                'INSERT INTO photos (specimen_id, kind, position, storage_path, created_by) VALUES (?, ?, ?, ?, ?)',
                [$specimen['id'], $kind, $position, $path, $user['id']]
            );
            $row = self::row((int) Database::pdo()->lastInsertId());
            ChangeLog::record('photos', null, $row, $specimen, $user);
            return $row;
        } catch (Throwable $e) {
            // Sin fila nadie vería los archivos: solo ocuparían espacio.
            self::removeFiles($path);
            throw $e;
        }
    }

    public static function delete(int $id, array $user): void
    {
        $photo = self::row($id);
        if ($photo === null) {
            throw ApiError::notFound('No se encontró la foto.');
        }

        Database::transaction(function () use ($id, $photo, $user): void {
            // Mismo bloqueo que al subir: sin él, otra persona podría subir
            // una foto que reusa este número justo antes de borrar los
            // archivos, y se borraría la suya.
            $specimen = Database::run(
                'SELECT * FROM specimens WHERE id = ? FOR UPDATE',
                [$photo['specimen_id']]
            )->fetch();
            $deleted = Database::run('DELETE FROM photos WHERE id = ?', [$id])->rowCount();
            if (!$specimen || $deleted === 0) {
                throw ApiError::notFound('No se encontró la foto.'); // otra persona la quitó antes
            }
            ChangeLog::record('photos', $photo, null, $specimen, $user);
            // La fila primero y los archivos al final: si algo falla antes,
            // la foto sigue completa.
            self::removeFiles($photo['storage_path']);
        });
    }

    // Revisa el archivo por su contenido (no por el nombre ni el tipo que
    // dice el navegador, que se pueden inventar). Devuelve la extensión.
    private static function checkImage(?array $file, string $field): string
    {
        $error = $file['error'] ?? UPLOAD_ERR_NO_FILE;
        // INI_SIZE: pasó el límite de PHP (upload_max_filesize).
        if ($error === UPLOAD_ERR_INI_SIZE || ($file['size'] ?? 0) > self::MAX_BYTES) {
            throw ApiError::validation('La foto pesa más de 2 MB.', $field);
        }
        if ($error !== UPLOAD_ERR_OK) {
            throw ApiError::badRequest('La foto no llegó completa. Inténtelo de nuevo.');
        }

        $type = (new finfo(FILEINFO_MIME_TYPE))->file($file['tmp_name']);
        // @: con un archivo dañado getimagesize() avisa y devuelve false;
        // basta con el false.
        $size = isset(self::EXTENSIONS[$type]) ? @getimagesize($file['tmp_name']) : false;
        if ($size === false || $size['mime'] !== $type || $size[0] < 1 || $size[1] < 1) {
            throw ApiError::validation('El archivo no es una imagen WebP, JPG o PNG.', $field);
        }
        return self::EXTENSIONS[$type];
    }

    private static function store(string $source, string $path, callable $write): void
    {
        $target = self::absolute($path);
        if (!is_dir(dirname($target))) {
            mkdir(dirname($target), 0755, true);
        }
        if (!$write($source, $target)) {
            throw new \RuntimeException("No se pudo guardar $target");
        }
    }

    // Un archivo que no se pudo borrar solo ocupa espacio: se registra y se
    // sigue, para que no impida quitar la foto.
    public static function removeFiles(string $path): void
    {
        foreach ([$path, self::thumbPath($path)] as $file) {
            foreach ([self::absolute($file), self::publicPath($file)] as $target) {
                if (is_file($target) && !@unlink($target)) {
                    error_log("No se pudo borrar $target");
                }
            }
        }
    }

    // Archivo original para el equipo. La ruta sale de la base y no de la
    // dirección: nadie puede pedir otro archivo del servidor.
    public static function original(int $id, bool $thumb): string
    {
        $path = self::row($id)['storage_path'] ?? null;
        $file = $path === null ? null : self::absolute($thumb ? self::thumbPath($path) : $path);
        if ($file === null || !is_file($file)) {
            throw ApiError::notFound('No se encontró la foto.');
        }
        return $file;
    }

    private static function row(int $id): ?array
    {
        return Database::run('SELECT * FROM photos WHERE id = ?', [$id])->fetch() ?: null;
    }

    private static function folder(array $specimen): string
    {
        return $specimen['code'] . '-' . $specimen['qr_token'];
    }

    // Misma regla que thumbPath() en src/photos/photo-paths.js.
    private static function thumbPath(string $path): string
    {
        return preg_replace('/(\.\w+)$/', '_thumb$1', $path);
    }

    private static function absolute(string $path): string
    {
        return Config::get('paths.photos_dir') . '/' . $path;
    }

    private static function publicPath(string $path): string
    {
        return Config::get('paths.public_photos_dir') . '/' . $path;
    }
}
