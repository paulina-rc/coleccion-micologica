<?php

declare(strict_types=1);

namespace App\Services;

use App\Db\Database;
use App\Http\ApiError;

// Guarda el formulario de recolecta completo (app/recolecta-editar.html).
// Traducción de save_specimen() y del trigger protect_specimen() de la
// base anterior (supabase/05_save_specimen.sql y 02_security.sql).
//
// Escribe en 6 tablas más el historial, todo en UNA transacción: si algo
// falla a la mitad no queda una recolecta incompleta.
//
// Los métodos públicos, aparte de save(), los comparte con ImportService:
// una recolecta importada sigue las mismas reglas que una del formulario.
// Se llaman siempre dentro de una transacción.
final class SpecimenService
{
    public const CODE_PATTERN = '/^CITTED-[0-9]{4}$/D';

    private const LAST_NUMBER = 9999; // el formato tiene 4 dígitos
    public const ROLES = ['collector', 'co_investigator', 'identifier', 'describer', 'photographer'];

    // $code = null → recolecta nueva. Devuelve el código.
    public static function save(?string $code, array $data, array $user): string
    {
        $input = new SpecimenInput($data);

        // Todo lo que no necesita la base se valida antes de abrir la
        // transacción. El formulario también valida, pero la regla real
        // vive aquí: alguien podría llamar a la API sin pasar por él.
        $values = self::specimenValues($input);
        $taxon = self::taxonValues($input);
        $field = self::descriptionValues($input, 'field', SpecimenReader::FIELD);
        $lab = self::descriptionValues($input, 'lab', SpecimenReader::LAB);
        $people = $input->people(self::ROLES);

        return Database::transaction(function () use ($code, $input, $values, $taxon, $field, $lab, $people, $user): string {
            $old = null;
            if ($code !== null) {
                // FOR UPDATE: si dos personas guardan la misma recolecta a la
                // vez, la segunda espera y el historial queda en orden.
                $old = Database::run('SELECT * FROM specimens WHERE code = ? FOR UPDATE', [$code])->fetch();
                if (!$old) {
                    throw ApiError::notFound("No existe la recolecta $code.");
                }
            }

            self::checkExists('trips', $values['trip_id'], 'trip_id', 'La gira elegida ya no existe. Recargue la página.');
            self::checkExists('sites', $values['site_id'], 'site_id', 'El sitio elegido ya no existe. Recargue la página.');
            $values['taxon_id'] = $taxon === null ? null : self::findOrCreateTaxon($taxon);

            // El formulario no manda field_code (el M## llega con la
            // importación): si la clave no viene, se conserva el que había.
            if ($input->has('field_code')) {
                $values['field_code'] = $input->text('field_code', 50);
                self::checkFieldCode($values['field_code'], $old['id'] ?? null);
            }

            $specimen = $old === null
                ? self::insertSpecimen(self::nextCode(), $values, $user)
                : self::update($old, $values, $user);
            ChangeLog::record('specimens', $old, $specimen, $specimen, $user);

            self::saveDescription('field_descriptions', $field, $specimen, $user);
            self::saveDescription('lab_descriptions', $lab, $specimen, $user);
            // Solo los roles que vienen: uno vacío borra sus créditos, uno
            // que no viene se deja como estaba.
            foreach ($people as $role => $names) {
                self::saveCredits($role, $names, $specimen, $user);
            }
            return $specimen['code'];
        });
    }

    // ---- Validación ----

    // Columnas de specimens que vienen del formulario, con sus reglas.
    private static function specimenValues(SpecimenInput $input): array
    {
        $values = [
            'trip_id' => $input->integer('trip_id'),
            'site_id' => $input->integer('site_id'),
            'locality' => $input->text('locality'),
            'collected_on' => $input->date('collected_on'),
            'time_start' => $input->time('time_start'),
            'time_end' => $input->time('time_end'),
            'environmental_conditions' => $input->text('environmental_conditions'),
            'latitude' => $input->decimal('latitude'),
            'longitude' => $input->decimal('longitude'),
            'coordinate_precision' => $input->enum('coordinate_precision', ['point', 'site'], 'point'),
            'altitude_min' => $input->integer('altitude_min'),
            'altitude_max' => $input->integer('altitude_max'),
            'substrate' => $input->text('substrate'),
            'uses' => $input->text('uses'),
            'identification_text' => $input->text('identification_text'),
            'identification_status' => $input->enum(
                'identification_status',
                ['unidentified', 'to_verify', 'genus', 'species'],
                'unidentified'
            ),
            'identified_on' => $input->date('identified_on'),
            'cabinet' => $input->text('cabinet', 100),
            'shelf' => $input->text('shelf', 100),
            'box' => $input->text('box', 100),
            'observations' => $input->text('observations'),
            'publication_status' => $input->enum('publication_status', ['in_research', 'published'], 'in_research'),
        ];

        $lat = $values['latitude'];
        $lon = $values['longitude'];
        if (($lat === null) !== ($lon === null)) {
            throw ApiError::validation(
                'Escriba la latitud y la longitud, o deje las dos vacías.',
                $lat === null ? 'latitude' : 'longitude'
            );
        }
        if ($lat !== null && (abs($lat) > 90 || abs($lon) > 180)) {
            throw ApiError::validation(
                'Las coordenadas no son válidas. Use grados decimales, por ejemplo 10.4512 y -84.4321.',
                abs($lat) > 90 ? 'latitude' : 'longitude'
            );
        }
        if ($lat === null) {
            $values['coordinate_precision'] = null; // sin coordenadas no hay precisión que guardar
        }

        $altMin = $values['altitude_min'];
        $altMax = $values['altitude_max'];
        if ($altMin !== null && $altMax !== null && $altMax < $altMin) {
            throw ApiError::validation('La altitud máxima no puede ser menor que la mínima.', 'altitude_max');
        }
        // Fechas "AAAA-MM-DD" y horas "HH:MM:SS": como texto se ordenan igual.
        $start = $values['time_start'];
        $end = $values['time_end'];
        if ($start !== null && $end !== null && $end < $start) {
            throw ApiError::validation('La hora de fin no puede ser anterior a la hora de inicio.', 'time_end');
        }
        // En UTC, como antes. Costa Rica va 6 horas atrás: nunca se rechaza
        // por error una recolecta de hoy.
        if ($values['collected_on'] !== null && $values['collected_on'] > gmdate('Y-m-d')) {
            throw ApiError::validation('La fecha de colecta no puede ser posterior a hoy.', 'collected_on');
        }
        return $values;
    }

    // null si no se escribió un género.
    public static function taxonValues(SpecimenInput $input): ?array
    {
        $genus = $input->text('taxon.genus', 100);
        $species = $input->text('taxon.species', 150);
        if ($genus === null) {
            if ($species !== null) {
                throw ApiError::validation('Para escribir la especie hay que indicar el género.', 'taxon.species');
            }
            return null;
        }
        return [
            // Como se escriben los nombres científicos: "Xylaria polymorpha".
            'genus' => mb_convert_case($genus, MB_CASE_TITLE),
            'species' => $species === null ? null : mb_strtolower($species),
            'taxon_order' => $input->text('taxon.order', 100),
            'family' => $input->text('taxon.family', 100),
            'authority' => $input->text('taxon.authority', 255),
        ];
    }

    public static function descriptionValues(SpecimenInput $input, string $group, array $columns): array
    {
        $values = [];
        foreach ($columns as $column) {
            $values[$column] = $column === 'described_on'
                ? $input->date("$group.$column")
                : $input->text("$group.$column");
        }
        return $values;
    }

    // Sin esto, la llave foránea daría un error 500 sin explicación.
    private static function checkExists(string $table, ?int $id, string $field, string $message): void
    {
        if ($id !== null && !Database::run("SELECT id FROM $table WHERE id = ?", [$id])->fetch()) {
            throw ApiError::validation($message, $field);
        }
    }

    private static function checkFieldCode(?string $fieldCode, ?int $ownId): void
    {
        if ($fieldCode === null) {
            return;
        }
        $other = Database::run('SELECT id FROM specimens WHERE field_code = ?', [$fieldCode])->fetchColumn();
        if ($other !== false && $other !== $ownId) {
            throw ApiError::validation("El código de campo $fieldCode ya está en otra recolecta.", 'field_code');
        }
    }

    // ---- Recolecta ----

    public static function insertSpecimen(string $code, array $values, array $user): array
    {
        $values['code'] = $code;
        $values['qr_token'] = self::newQrToken();
        $values['created_by'] = $user['id'];
        $values['updated_by'] = $user['id'];
        $values['published_at'] = $values['publication_status'] === 'published' ? gmdate('Y-m-d H:i:s') : null;

        Database::run(self::insertSql('specimens', $values), array_values($values));
        return self::row('specimens', 'id', (int) Database::pdo()->lastInsertId());
    }

    // code, qr_token y created_by no están en $values a propósito: los dos
    // primeros forman la dirección impresa en la etiqueta.
    private static function update(array $old, array $values, array $user): array
    {
        $values['updated_by'] = $user['id'];
        // La fecha se pone al pasar a publicada y se conserva mientras siga
        // así. Si vuelve a investigación se borra: ya no está publicada.
        $values['published_at'] = $values['publication_status'] === 'published'
            ? ($old['published_at'] ?? gmdate('Y-m-d H:i:s'))
            : null;

        Database::run(
            'UPDATE specimens SET ' . self::assignments($values) . ' WHERE id = ?',
            [...array_values($values), $old['id']]
        );
        return self::row('specimens', 'id', $old['id']);
    }

    // FOR UPDATE bloquea la fila del contador hasta terminar la transacción:
    // dos personas que guardan a la vez nunca reciben el mismo número.
    // Un número de una recolecta borrada no se vuelve a dar: su etiqueta
    // pudo haberse impreso.
    private static function nextCode(): string
    {
        $number = Database::run("SELECT next_value FROM counters WHERE name = 'specimen_code' FOR UPDATE")->fetchColumn();
        if ($number > self::LAST_NUMBER) {
            throw ApiError::validation('Ya se usaron todos los códigos, hasta CITTED-9999. Consulte con la persona administradora.');
        }
        Database::run("UPDATE counters SET next_value = next_value + 1 WHERE name = 'specimen_code'");
        return sprintf('CITTED-%04d', $number);
    }

    private static function newQrToken(): string
    {
        do {
            $token = QrToken::generate();
        } while (Database::run('SELECT id FROM specimens WHERE qr_token = ?', [$token])->fetch());
        return $token;
    }

    // Registro de campo u observación de laboratorio. Si la sección viene
    // vacía y todavía no existe, no se crea una fila vacía (sería una
    // entrada inútil en el historial).
    public static function saveDescription(string $table, array $values, array $specimen, array $user): void
    {
        $old = self::row($table, 'specimen_id', $specimen['id']);
        if ($old !== null) {
            Database::run(
                "UPDATE $table SET " . self::assignments($values) . ' WHERE specimen_id = ?',
                [...array_values($values), $specimen['id']]
            );
        } elseif (array_filter($values, fn (?string $value): bool => $value !== null)) {
            $values = ['specimen_id' => $specimen['id']] + $values;
            Database::run(self::insertSql($table, $values), array_values($values));
        } else {
            return;
        }
        ChangeLog::record($table, $old, self::row($table, 'specimen_id', $specimen['id']), $specimen, $user);
    }

    // ---- Taxón y personas ----

    // Busca por género + especie (la columna compara sin mayúsculas). Si no
    // existe, se crea con reviewed = 0 para que la especialista lo confirme.
    // Si existe, solo se completan orden, familia o autoridad vacíos: un
    // formulario no sobrescribe un taxón que comparten otras recolectas.
    public static function findOrCreateTaxon(array $taxon): int
    {
        $id = Database::run(
            'SELECT id FROM taxa WHERE genus = ? AND species_key = ?',
            [$taxon['genus'], $taxon['species'] ?? '']
        )->fetchColumn();
        if ($id === false) {
            return self::insertOrFind('taxa', $taxon);
        }

        Database::run(
            'UPDATE taxa SET taxon_order = COALESCE(taxon_order, ?), family = COALESCE(family, ?),
             authority = COALESCE(authority, ?) WHERE id = ?',
            [$taxon['taxon_order'], $taxon['family'], $taxon['authority'], $id]
        );
        return $id;
    }

    // credit_name se guarda tal como se escribió; la columna compara sin
    // tildes ni mayúsculas, así "a. perez" encuentra a "A. Pérez".
    public static function findOrCreatePerson(string $name): int
    {
        return self::findOrCreate('people', 'credit_name', $name);
    }

    // Busca una fila por su nombre único y la crea si no existe.
    public static function findOrCreate(string $table, string $column, string $name): int
    {
        $id = Database::run("SELECT id FROM $table WHERE $column = ?", [$name])->fetchColumn();
        return $id === false ? self::insertOrFind($table, [$column => $name]) : $id;
    }

    // Inserta; si otra persona creó la misma fila un instante antes (índice
    // único), LAST_INSERT_ID(id) devuelve el id de esa en vez de fallar.
    private static function insertOrFind(string $table, array $values): int
    {
        Database::run(
            self::insertSql($table, $values) . ' ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id)',
            array_values($values)
        );
        return (int) Database::pdo()->lastInsertId();
    }

    // Créditos de un rol. En vez de borrar todo y volver a insertar, solo se
    // toca lo que cambió: así el historial muestra los cambios reales.
    public static function saveCredits(string $role, array $names, array $specimen, array $user): void
    {
        $before = [];
        $rows = Database::run(
            'SELECT person_id, specimen_id, role, position FROM person_specimen WHERE specimen_id = ? AND role = ?',
            [$specimen['id'], $role]
        )->fetchAll();
        foreach ($rows as $row) {
            $before[$row['person_id']] = $row;
        }

        // El orden de la lista es el orden del crédito. array_unique: el
        // mismo nombre dos veces en un rol cuenta una sola.
        $personIds = array_values(array_unique(array_map(self::findOrCreatePerson(...), $names)));
        foreach ($personIds as $index => $personId) {
            $old = $before[$personId] ?? null;
            $new = [
                'person_id' => $personId,
                'specimen_id' => $specimen['id'],
                'role' => $role,
                'position' => $index + 1,
            ];
            if ($old === $new) {
                continue;
            }
            Database::run(
                self::insertSql('person_specimen', $new) . ' ON DUPLICATE KEY UPDATE position = VALUES(position)',
                array_values($new)
            );
            ChangeLog::record('person_specimen', $old, $new, $specimen, $user);
        }

        foreach (array_diff_key($before, array_flip($personIds)) as $personId => $old) {
            Database::run(
                'DELETE FROM person_specimen WHERE specimen_id = ? AND role = ? AND person_id = ?',
                [$specimen['id'], $role, $personId]
            );
            ChangeLog::record('person_specimen', $old, null, $specimen, $user);
        }
    }

    // ---- SQL repetido ----
    // Tablas y columnas salen siempre de este archivo, nunca de lo que manda
    // el navegador; los valores van siempre con "?".

    private static function row(string $table, string $key, int $id): ?array
    {
        return Database::run("SELECT * FROM $table WHERE $key = ?", [$id])->fetch() ?: null;
    }

    private static function insertSql(string $table, array $values): string
    {
        $columns = implode(', ', array_keys($values));
        $marks = implode(', ', array_fill(0, count($values), '?'));
        return "INSERT INTO $table ($columns) VALUES ($marks)";
    }

    private static function assignments(array $values): string
    {
        return implode(', ', array_map(fn (string $column): string => "$column = ?", array_keys($values)));
    }
}
