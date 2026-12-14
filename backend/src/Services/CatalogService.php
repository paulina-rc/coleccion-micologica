<?php

declare(strict_types=1);

namespace App\Services;

use App\Db\Database;
use App\Http\ApiError;
use PDOException;

// Giras y sitios. Contrato: docs/api.md, sección "Giras y sitios".
//
// Guardar escribe una sola tabla con una sola consulta: no hace falta
// transacción. No hay forma de borrar, así que una fila que existe al
// revisarla sigue existiendo al guardarla.
final class CatalogService
{
    // COUNT(s.id) y no COUNT(*): con LEFT JOIN, una gira sin recolectas
    // trae una fila vacía que COUNT(*) contaría como una.
    private const TRIPS =
        'SELECT t.id, t.name, t.started_on, t.ended_on, t.sinac_permit, t.notes, COUNT(s.id) AS specimen_count
         FROM trips t
         LEFT JOIN specimens s ON s.trip_id = t.id';

    // Los propietarios (site_owners) no salen aquí: son datos personales.
    private const SITES =
        'SELECT si.id, si.name, si.province, si.canton, si.district, si.latitude, si.longitude,
                si.allows_public_credit, si.notes, COUNT(s.id) AS specimen_count
         FROM sites si
         LEFT JOIN specimens s ON s.site_id = si.id';

    // El mismo límite de los textos largos de una recolecta (SpecimenInput):
    // TEXT de MariaDB guarda 65 535 bytes y una letra ocupa hasta 4.
    private const NOTES_MAX = 16000;
    private const DUPLICATE_KEY = 1062; // código de MariaDB: clave única repetida

    // ---------- Giras ----------

    // De la más reciente a la más antigua: en campo casi siempre se
    // registra la gira que se acaba de hacer.
    public static function listTrips(): array
    {
        return Database::run(self::TRIPS . ' GROUP BY t.id ORDER BY t.started_on DESC, t.id DESC')->fetchAll();
    }

    // $id = null: gira nueva. Al editar se reemplazan todos los campos: lo
    // que no viene queda vacío.
    public static function saveTrip(?int $id, array $data): array
    {
        $input = self::input($data, ['started_on', 'ended_on']);
        $name = self::text($data, 'name', 200, 'El nombre no puede tener más de 200 caracteres.');
        $startedOn = $input->date('started_on');
        if ($startedOn === null) {
            throw ApiError::validation('Escriba la fecha de inicio.', 'started_on');
        }
        $endedOn = $input->date('ended_on');
        // Fechas "AAAA-MM-DD": como texto se ordenan igual.
        if ($endedOn !== null && $endedOn < $startedOn) {
            throw ApiError::validation('La fecha de fin no puede ser anterior a la fecha de inicio.', 'ended_on');
        }
        if ($name === null) {
            // El mismo nombre que pone la importación (ImportService::tripFor):
            // en las listas no se distingue cómo se registró la gira.
            [$year, $month, $day] = explode('-', $startedOn);
            $name = "Gira $day/$month/$year";
        }

        $values = [
            $name,
            $startedOn,
            $endedOn,
            self::text($data, 'sinac_permit', 100, 'El permiso del SINAC no puede tener más de 100 caracteres.'),
            self::notes($data),
        ];
        if ($id === null) {
            Database::run(
                'INSERT INTO trips (name, started_on, ended_on, sinac_permit, notes) VALUES (?, ?, ?, ?, ?)',
                $values
            );
            return self::findTrip((int) Database::pdo()->lastInsertId());
        }

        // Se busca antes de guardar: un UPDATE de una gira que no existe no
        // da error, y sus filas cambiadas también son 0 si se guardó igual.
        self::findTrip($id);
        Database::run(
            'UPDATE trips SET name = ?, started_on = ?, ended_on = ?, sinac_permit = ?, notes = ? WHERE id = ?',
            [...$values, $id]
        );
        return self::findTrip($id);
    }

    private static function findTrip(int $id): array
    {
        $trip = Database::run(self::TRIPS . ' WHERE t.id = ? GROUP BY t.id', [$id])->fetch();
        if (!$trip) {
            throw ApiError::notFound('No se encontró la gira.');
        }
        return $trip;
    }

    // ---------- Sitios ----------

    public static function listSites(): array
    {
        $rows = Database::run(self::SITES . ' GROUP BY si.id ORDER BY si.name')->fetchAll();
        return array_map(self::formatSite(...), $rows);
    }

    // $id = null: sitio nuevo. Al editar se reemplazan todos los campos.
    public static function saveSite(?int $id, array $data): array
    {
        $name = self::text($data, 'name', 200, 'El nombre no puede tener más de 200 caracteres.');
        if ($name === null) {
            throw ApiError::validation('Escriba el nombre del sitio.', 'name');
        }
        $province = self::text($data, 'province', 100, 'La provincia no puede tener más de 100 caracteres.');
        $canton = self::text($data, 'canton', 100, 'El cantón no puede tener más de 100 caracteres.');
        $district = self::text($data, 'district', 100, 'El distrito no puede tener más de 100 caracteres.');
        [$latitude, $longitude] = self::coordinates($data);

        // Tiene que ser true o false de verdad: un texto como "false"
        // contaría como verdadero. Y si falta no se supone: es un permiso
        // que da la finca.
        $allowsCredit = $data['allows_public_credit'] ?? null;
        if (!is_bool($allowsCredit)) {
            throw ApiError::validation(
                'Indique si la finca acepta aparecer en la ficha pública.',
                'allows_public_credit'
            );
        }

        $values = [
            $name, $province, $canton, $district, $latitude, $longitude,
            (int) $allowsCredit, // PDO mandaría false como '' y la columna lo rechaza
            self::notes($data),
        ];

        if ($id !== null) {
            self::findSite($id); // 404 antes que 409: primero, que el sitio exista
        }
        try {
            if ($id === null) {
                Database::run(
                    'INSERT INTO sites
                        (name, province, canton, district, latitude, longitude, allows_public_credit, notes)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
                    $values
                );
                $id = (int) Database::pdo()->lastInsertId();
            } else {
                Database::run(
                    'UPDATE sites
                     SET name = ?, province = ?, canton = ?, district = ?, latitude = ?, longitude = ?,
                         allows_public_credit = ?, notes = ?
                     WHERE id = ?',
                    [...$values, $id]
                );
            }
        } catch (PDOException $e) {
            // Decide la clave única de la base, sin consultar antes: así no
            // se escapa un sitio creado en el último momento, y "Proyecto
            // asis" choca con "Proyecto Asís" (no distingue tildes ni
            // mayúsculas).
            if (($e->errorInfo[1] ?? null) === self::DUPLICATE_KEY) {
                throw ApiError::conflict('Ya existe un sitio con ese nombre.', 'name');
            }
            throw $e;
        }
        return self::findSite($id);
    }

    private static function findSite(int $id): array
    {
        $site = Database::run(self::SITES . ' WHERE si.id = ? GROUP BY si.id', [$id])->fetch();
        if (!$site) {
            throw ApiError::notFound('No se encontró el sitio.');
        }
        return self::formatSite($site);
    }

    // La fila de la base con la forma de docs/api.md.
    private static function formatSite(array $site): array
    {
        // PDO entrega DECIMAL como texto ("10.4500000") y MariaDB guarda
        // los booleanos como 0 y 1.
        foreach (['latitude', 'longitude'] as $column) {
            $site[$column] = $site[$column] === null ? null : (float) $site[$column];
        }
        $site['allows_public_credit'] = (bool) $site['allows_public_credit'];
        return $site;
    }

    // Las dos o ninguna: con una sola no se puede ubicar el sitio.
    // Mismas reglas y mensajes que las coordenadas de una recolecta.
    private static function coordinates(array $data): array
    {
        $input = self::input($data, ['latitude', 'longitude']);
        $latitude = $input->decimal('latitude');
        $longitude = $input->decimal('longitude');
        if (($latitude === null) !== ($longitude === null)) {
            throw ApiError::validation(
                'Escriba la latitud y la longitud, o deje las dos vacías.',
                $latitude === null ? 'latitude' : 'longitude'
            );
        }
        if ($latitude !== null && (abs($latitude) > 90 || abs($longitude) > 180)) {
            throw ApiError::validation(
                'Las coordenadas no son válidas. Use grados decimales, por ejemplo 10.4512 y -84.4321.',
                abs($latitude) > 90 ? 'latitude' : 'longitude'
            );
        }
        return [$latitude, $longitude];
    }

    // ---------- Lectura de los datos ----------

    // Un campo que se dejó en blanco en el formulario puede llegar como ''.
    // SpecimenInput lo tomaría como una fecha o un número mal escritos; aquí
    // cuenta como vacío, igual que en los textos.
    private static function input(array $data, array $fields): SpecimenInput
    {
        foreach ($fields as $field) {
            if (is_string($data[$field] ?? null)) {
                $data[$field] = SpecimenInput::clean($data[$field]);
            }
        }
        return new SpecimenInput($data);
    }

    // No se usa SpecimenInput::text(): su mensaje es general ("Uno de los
    // textos…") y aquí el contrato nombra cada campo.
    private static function text(array $data, string $field, int $max, string $tooLong): ?string
    {
        $value = $data[$field] ?? null;
        // Un formulario siempre manda texto. Otra cosa es una petición mal
        // armada: tomarla como vacía borraría el dato al editar.
        if ($value !== null && !is_string($value)) {
            throw ApiError::badRequest();
        }
        $text = SpecimenInput::clean($value);
        if ($text !== null && mb_strlen($text) > $max) {
            throw ApiError::validation($tooLong, $field);
        }
        return $text;
    }

    private static function notes(array $data): ?string
    {
        return self::text($data, 'notes', self::NOTES_MAX, 'Las notas no pueden tener más de 16000 caracteres.');
    }
}
