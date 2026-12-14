<?php

declare(strict_types=1);

namespace App\Services;

use App\Db\Database;
use App\Http\ApiError;

// Importa las recolectas del Excel del equipo. Traducción de
// import_specimens(), de la versión anterior con Supabase. La forma de cada
// fila, que arma src/import/parse-row.js, está en docs/api.md, sección
// "POST /imports".
//
// Se valida TODO antes de escribir la primera fila y se guarda en una sola
// transacción: es más fácil corregir el Excel y volver a importar que
// buscar qué quedó a medias. Cada mensaje dice qué recolecta falló.
final class ImportService
{
    // Devuelve ['import_id' => 3, 'imported' => 74, 'skipped' => ['CITTED-0005', …]].
    // import_id es null si no se importó ninguna (todas ya existían).
    public static function import(mixed $fileName, mixed $rows, bool $publish, array $user): array
    {
        $file = is_string($fileName) ? SpecimenInput::clean($fileName) : null;
        if ($file === null) {
            throw ApiError::validation('Falta el nombre del archivo importado.', 'file_name');
        }
        if (!is_array($rows) || !array_is_list($rows) || !$rows) {
            throw ApiError::validation('El archivo no trae recolectas para importar.', 'rows');
        }

        $specimens = [];
        foreach ($rows as $row) {
            $specimen = self::readRow($row);
            if (isset($specimens[$specimen['code']])) {
                throw ApiError::validation("El código {$specimen['code']} está repetido en el archivo.", 'rows');
            }
            $specimens[$specimen['code']] = $specimen;
        }

        return Database::transaction(function () use ($file, $specimens, $publish, $user): array {
            // Bloquea el contador de una vez: quien guarde una recolecta nueva
            // mientras tanto espera, y no recibe un código que está entrando.
            Database::run("SELECT next_value FROM counters WHERE name = 'specimen_code' FOR UPDATE");

            // Las que ya existen no se tocan: importar dos veces el mismo
            // Excel no sobrescribe lo que el equipo ya corrigió.
            $skipped = self::existingCodes(array_keys($specimens));
            $new = array_diff_key($specimens, array_flip($skipped));
            if (!$new) {
                return ['import_id' => null, 'imported' => 0, 'skipped' => $skipped];
            }

            Database::run(
                'INSERT INTO imports (file_name, row_count, imported_by) VALUES (?, ?, ?)',
                [mb_substr($file, 0, 255), count($new), $user['id']]
            );
            $importId = (int) Database::pdo()->lastInsertId();

            foreach ($new as $specimen) {
                self::saveRow($specimen, $importId, $publish, $user);
            }
            self::advanceCounter();
            return ['import_id' => $importId, 'imported' => count($new), 'skipped' => $skipped];
        });
    }

    // Cuáles de estos códigos ya están en la base, en orden.
    public static function existingCodes(array $codes): array
    {
        $codes = array_values(preg_grep(SpecimenService::CODE_PATTERN, $codes));
        if (!$codes) {
            return [];
        }
        $marks = implode(', ', array_fill(0, count($codes), '?'));
        return Database::run("SELECT code FROM specimens WHERE code IN ($marks) ORDER BY code", $codes)
            ->fetchAll(\PDO::FETCH_COLUMN);
    }

    // ---- Validación de una fila ----

    private static function readRow(mixed $row): array
    {
        $code = is_array($row) && is_string($row['code'] ?? null) ? SpecimenInput::clean($row['code']) : null;
        if ($code === null || !preg_match(SpecimenService::CODE_PATTERN, $code)) {
            throw ApiError::validation(
                'Hay una fila con un código inválido (' . ($code ?? 'vacío') . '). El formato es CITTED-0001.',
                'rows'
            );
        }
        self::checkShape($code, $row);

        $input = new SpecimenInput($row);
        try {
            $isTrip = $row['is_trip'] ?? false;
            if (!is_bool($isTrip)) {
                throw ApiError::validation('is_trip');
            }
            $values = [
                'collected_on' => $input->date('collected_on'),
                'time_start' => $input->time('time_start'),
                'time_end' => $input->time('time_end'),
                'latitude' => $input->decimal('latitude'),
                'longitude' => $input->decimal('longitude'),
                'altitude_min' => $input->integer('altitude_min'),
                'altitude_max' => $input->integer('altitude_max'),
                'identification_status' => $input->enum(
                    'identification_status',
                    ['unidentified', 'to_verify', 'genus', 'species'],
                    'unidentified'
                ),
            ];
            $people = $input->people(SpecimenService::ROLES);
        } catch (ApiError) {
            // El mensaje del formulario no dice la fila; este sí.
            throw self::rowError("La recolecta $code tiene un dato con formato inválido (fecha, hora, número, estado de identificación o rol).");
        }
        self::checkRules($code, $values, $isTrip);

        // "Por verificar" puede traer taxón: en "Ganoderma ¿australe?" el
        // género es seguro y la duda es la especie. "Sin identificar" nunca
        // lleva: lo que anotó el equipo queda en identification_text.
        $status = $values['identification_status'];
        $hasTaxon = $status !== 'unidentified';
        try {
            if (in_array($status, ['genus', 'species'], true) && $input->text('taxon.genus', 100) === null) {
                throw self::rowError("La recolecta $code está identificada hasta género o especie pero no trae el género.");
            }
            if ($status === 'species' && $input->text('taxon.species', 150) === null) {
                throw self::rowError("La recolecta $code está identificada hasta especie pero no trae la especie.");
            }

            foreach (['locality', 'environmental_conditions', 'substrate', 'identification_text', 'observations'] as $column) {
                $values[$column] = $input->text($column);
            }
            $values['transcriber'] = $input->text('transcriber', 255);
            return [
                'code' => $code,
                'is_trip' => $isTrip,
                'site_name' => $input->text('site_name', 200),
                'field_team' => $input->names('field_team'),
                'values' => $values,
                'taxon' => $hasTaxon ? SpecimenService::taxonValues($input) : null,
                'field' => SpecimenService::descriptionValues($input, 'field', SpecimenReader::FIELD),
                'lab' => SpecimenService::descriptionValues($input, 'lab', SpecimenReader::LAB),
                'people' => $people,
            ];
        } catch (ApiError $e) {
            // Textos demasiado largos: se agrega de qué recolecta es.
            throw str_contains($e->getMessage(), $code)
                ? $e
                : self::rowError("La recolecta $code: " . lcfirst($e->getMessage()));
        }
    }

    // Objetos donde van objetos y listas donde van listas.
    private static function checkShape(string $code, array $row): void
    {
        // {} llega de json_decode como arreglo vacío, igual que [].
        $isObject = fn (mixed $value): bool => is_array($value) && (!$value || !array_is_list($value));
        $isList = fn (mixed $value): bool => is_array($value) && array_is_list($value);

        $people = $row['people'] ?? [];
        $valid = $isObject($people)
            && $isObject($row['field'] ?? [])
            && $isObject($row['lab'] ?? [])
            && $isObject($row['taxon'] ?? [])
            && $isList($row['field_team'] ?? [])
            && count(array_filter($people, $isList)) === count($people);
        if (!$valid) {
            throw self::rowError("La recolecta $code no tiene la forma esperada (personas, equipo de campo, taxón o descripciones).");
        }
    }

    // Las mismas reglas que el formulario (SpecimenService), con el código.
    private static function checkRules(string $code, array $values, bool $isTrip): void
    {
        [
            'collected_on' => $date, 'time_start' => $start, 'time_end' => $end, 'latitude' => $lat,
            'longitude' => $lon, 'altitude_min' => $altMin, 'altitude_max' => $altMax,
        ] = $values;

        if ($date !== null && $date > gmdate('Y-m-d')) {
            throw self::rowError("La recolecta $code: la fecha de colecta no puede ser posterior a hoy.");
        }
        // La gira se busca o se crea por su fecha: sin fecha no hay gira.
        if ($isTrip && $date === null) {
            throw self::rowError("La recolecta $code es de una gira pero no tiene fecha de colecta.");
        }
        if ($start !== null && $end !== null && $end < $start) {
            throw self::rowError("La recolecta $code: la hora de fin no puede ser anterior a la de inicio.");
        }
        if ($altMin !== null && $altMax !== null && $altMax < $altMin) {
            throw self::rowError("La recolecta $code: la altitud máxima no puede ser menor que la mínima.");
        }
        if (($lat === null) !== ($lon === null)) {
            throw self::rowError("La recolecta $code tiene solo la latitud o solo la longitud.");
        }
        if ($lat !== null && (abs($lat) > 90 || abs($lon) > 180)) {
            throw self::rowError("La recolecta $code tiene coordenadas inválidas (latitud entre -90 y 90, longitud entre -180 y 180).");
        }
    }

    private static function rowError(string $message): ApiError
    {
        return ApiError::validation($message, 'rows');
    }

    // ---- Guardar una fila ----

    private static function saveRow(array $row, int $importId, bool $publish, array $user): void
    {
        $values = $row['values'];
        // Un sitio nuevo se crea solo con el nombre: provincia, cantón y
        // coordenadas los completa la administración después.
        $values['site_id'] = $row['site_name'] === null
            ? null
            : SpecimenService::findOrCreate('sites', 'name', $row['site_name']);
        $values['trip_id'] = $row['is_trip'] ? self::tripFor($values['collected_on'], $row['field_team']) : null;
        $values['taxon_id'] = $row['taxon'] === null ? null : SpecimenService::findOrCreateTaxon($row['taxon']);
        // Las coordenadas del Excel son las del sitio, no del punto exacto.
        $values['coordinate_precision'] = $values['latitude'] === null ? null : 'site';
        $values['import_id'] = $importId;
        $values['publication_status'] = $publish ? 'published' : 'in_research';

        $specimen = SpecimenService::insertSpecimen($row['code'], $values, $user);
        ChangeLog::record('specimens', null, $specimen, $specimen, $user);
        SpecimenService::saveDescription('field_descriptions', $row['field'], $specimen, $user);
        SpecimenService::saveDescription('lab_descriptions', $row['lab'], $specimen, $user);
        foreach ($row['people'] as $role => $names) {
            SpecimenService::saveCredits($role, $names, $specimen, $user);
        }
    }

    // En el Excel una gira es una fecha: se usa la que empezó ese día (la
    // más antigua si hay varias) o se crea.
    private static function tripFor(string $date, array $fieldTeam): int
    {
        $tripId = Database::run('SELECT id FROM trips WHERE started_on = ? ORDER BY id LIMIT 1', [$date])->fetchColumn();
        if ($tripId === false) {
            [$year, $month, $day] = explode('-', $date);
            Database::run('INSERT INTO trips (name, started_on) VALUES (?, ?)', ["Gira $day/$month/$year", $date]);
            $tripId = (int) Database::pdo()->lastInsertId();
        }

        // Varias filas comparten la gira: quien ya está no se repite y quien
        // llega después va al final.
        $team = Database::run('SELECT person_id, position FROM person_trip WHERE trip_id = ?', [$tripId])
            ->fetchAll(\PDO::FETCH_KEY_PAIR);
        foreach ($fieldTeam as $name) {
            $personId = SpecimenService::findOrCreatePerson($name);
            if (!isset($team[$personId])) {
                $team[$personId] = max([0, ...array_values($team)]) + 1;
                Database::run(
                    'INSERT INTO person_trip (person_id, trip_id, position) VALUES (?, ?, ?)',
                    [$personId, $tripId, $team[$personId]]
                );
            }
        }
        return $tripId;
    }

    // Los códigos importados traen su propio número: el próximo del
    // formulario tiene que ser mayor que todos. Nunca baja, porque un número
    // de una recolecta borrada no se vuelve a dar.
    private static function advanceCounter(): void
    {
        // Con 4 dígitos fijos, el código mayor como texto es el número mayor.
        $highest = Database::run('SELECT MAX(code) FROM specimens')->fetchColumn();
        Database::run(
            "UPDATE counters SET next_value = GREATEST(next_value, ?) WHERE name = 'specimen_code'",
            [(int) substr($highest, -4) + 1]
        );
    }
}
