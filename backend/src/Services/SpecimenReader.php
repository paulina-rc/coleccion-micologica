<?php

declare(strict_types=1);

namespace App\Services;

use App\Db\Database;
use stdClass;

// Consultas de recolectas. Devuelven la forma exacta que esperan las
// páginas (src/api/specimens.js la entrega sin cambiarla).
final class SpecimenReader
{
    // También las usa SpecimenService: lo que se lee es lo que se guarda.
    public const FIELD = [
        'body_shape', 'color_fresh', 'color_handled', 'odor_fresh', 'odor_collected',
        'forest_location', 'fruiting_body_count', 'growth_habit', 'spore_print', 'humidity',
    ];
    public const LAB = ['pileus', 'hymenophore', 'stipe', 'associated_structures', 'organoleptic', 'described_on'];

    // Columnas de specimens que comparten el formulario y el detalle. Se
    // nombran una por una: con "*" saldrían datos que la página no usa.
    private const COMMON = [
        'code', 'locality', 'collected_on', 'time_start', 'time_end', 'environmental_conditions',
        'latitude', 'longitude', 'coordinate_precision', 'altitude_min', 'altitude_max', 'substrate',
        'uses', 'identification_text', 'identification_status', 'identified_on', 'cabinet', 'shelf',
        'box', 'observations', 'publication_status',
    ];

    // Todas las recolectas, de la más nueva a la más antigua por código.
    public static function all(): array
    {
        return self::listItems('', []);
    }

    // Otras recolectas del mismo taxón, sin la que se está viendo.
    public static function byTaxon(int $taxonId, string $exceptCode): array
    {
        return self::listItems('WHERE s.taxon_id = ? AND s.code <> ?', [$taxonId, $exceptCode]);
    }

    private static function listItems(string $where, array $params): array
    {
        $columns = self::columns('s', [
            'id', 'code', 'collected_on', 'locality', 'identification_text', 'identification_status',
            'publication_status',
        ]);
        $taxon = self::columns('t', ['id', 'taxon_order', 'family', 'genus', 'species', 'scientific_name'], 'taxon');
        $trip = self::columns('tr', ['id', 'name', 'started_on'], 'trip');
        $site = self::columns('si', ['id', 'name'], 'site');
        $rows = Database::run(
            "SELECT $columns, $taxon, $trip, $site
             FROM specimens s
             LEFT JOIN taxa t ON t.id = s.taxon_id
             LEFT JOIN trips tr ON tr.id = s.trip_id
             LEFT JOIN sites si ON si.id = s.site_id
             $where
             ORDER BY s.code DESC",
            $params
        )->fetchAll();

        $photos = self::photos(array_column($rows, 'id'));
        return array_map(function (array $row) use ($photos): array {
            $item = self::nest($row, ['taxon', 'trip', 'site']);
            // Portada: la primera de campo; si no hay, la de laboratorio, etc.
            $item['cover'] = $photos[$row['id']][0] ?? null;
            unset($item['id'], $item['taxon']['id']);
            return $item;
        }, $rows);
    }

    // Recolecta para el formulario, con la MISMA forma que manda al guardar.
    // null si no existe.
    public static function forEdit(string $code): ?array
    {
        $columns = self::columns('s', ['id', 'trip_id', 'site_id', ...self::COMMON]);
        $taxon = self::columns('t', ['id', 'taxon_order', 'family', 'genus', 'species', 'authority'], 'taxon');
        $rows = self::withDescriptions("$columns, $taxon", 'LEFT JOIN taxa t ON t.id = s.taxon_id', [$code]);
        if (!$rows) {
            return null;
        }

        $item = self::finish(self::nest($rows[0], ['taxon', 'field', 'lab']));
        $taxon = $item['taxon'];
        // La columna es taxon_order ("order" es palabra reservada de SQL);
        // en el formulario es taxon.order.
        $item['taxon'] = $taxon === null ? new stdClass() : [
            'order' => $taxon['taxon_order'],
            'family' => $taxon['family'],
            'genus' => $taxon['genus'],
            'species' => $taxon['species'],
            'authority' => $taxon['authority'],
        ];
        // La base devuelve "08:30:00"; el formulario usa "08:30".
        foreach (['time_start', 'time_end'] as $time) {
            $item[$time] = $item[$time] === null ? null : substr($item[$time], 0, 5);
        }
        $item['people'] = self::people([$item['id']])[$item['id']] ?? new stdClass();
        unset($item['id']);
        return $item;
    }

    // Recolectas completas, de menor a mayor código. Las usan el detalle y
    // las etiquetas, para que la etiqueta diga lo mismo que la ficha.
    // Los códigos que no existen simplemente no vienen.
    public static function details(array $codes): array
    {
        if (!$codes) {
            return [];
        }
        $columns = self::columns('s', ['id', 'qr_token', 'field_code', 'published_at', ...self::COMMON]);
        $taxon = self::columns('t', ['id', 'taxon_order', 'family', 'genus', 'species', 'authority'], 'taxon');
        $trip = self::columns('tr', ['id', 'name', 'started_on', 'ended_on', 'sinac_permit'], 'trip');
        $site = self::columns('si', ['id', 'name', 'province', 'canton', 'district'], 'site');
        $rows = self::withDescriptions(
            "$columns, $taxon, $trip, $site",
            'LEFT JOIN taxa t ON t.id = s.taxon_id
             LEFT JOIN trips tr ON tr.id = s.trip_id
             LEFT JOIN sites si ON si.id = s.site_id',
            $codes
        );

        $ids = array_column($rows, 'id');
        $people = self::people($ids);
        $photos = self::photos($ids);
        return array_map(function (array $row) use ($people, $photos): array {
            $item = self::finish(self::nest($row, ['taxon', 'trip', 'site', 'field', 'lab']));
            $item['people'] = $people[$row['id']] ?? new stdClass();
            $item['photos'] = $photos[$row['id']] ?? [];
            if ($item['published_at'] !== null) {
                // La base guarda UTC sin decirlo; la "Z" lo aclara.
                $item['published_at'] = str_replace(' ', 'T', $item['published_at']) . 'Z';
            }
            unset($item['id'], $item['trip']['id'], $item['site']['id']);
            return $item;
        }, $rows);
    }

    // Propietarios del sitio de una recolecta. Datos personales (Ley 8968):
    // quien llama tiene que haber revisado que la cuenta es admin.
    public static function siteOwners(string $code): array
    {
        return Database::run(
            'SELECT o.id, o.owner_name, o.owner_contact, o.consent_notes
             FROM site_owners o
             JOIN specimens s ON s.site_id = o.site_id
             WHERE s.code = ?
             ORDER BY o.id',
            [$code]
        )->fetchAll();
    }

    private static function withDescriptions(string $columns, string $joins, array $codes): array
    {
        // Primero specimen_id: si es null, la recolecta no tiene esa fila.
        $field = self::columns('fd', ['specimen_id', ...self::FIELD], 'field');
        $lab = self::columns('ld', ['specimen_id', ...self::LAB], 'lab');
        return Database::run(
            "SELECT $columns, $field, $lab
             FROM specimens s
             $joins
             LEFT JOIN field_descriptions fd ON fd.specimen_id = s.id
             LEFT JOIN lab_descriptions ld ON ld.specimen_id = s.id
             WHERE s.code IN (" . self::marks($codes) . ')
             ORDER BY s.code',
            $codes
        )->fetchAll();
    }

    // Créditos agrupados por recolecta y rol, en su orden:
    // [12 => ['collector' => ['A. Pérez', …]]]
    private static function people(array $specimenIds): array
    {
        if (!$specimenIds) {
            return [];
        }
        $rows = Database::run(
            'SELECT ps.specimen_id, ps.role, p.credit_name
             FROM person_specimen ps
             JOIN people p ON p.id = ps.person_id
             WHERE ps.specimen_id IN (' . self::marks($specimenIds) . ')
             ORDER BY ps.position, ps.person_id',
            $specimenIds
        )->fetchAll();

        $people = [];
        foreach ($rows as $row) {
            $people[$row['specimen_id']][$row['role']][] = $row['credit_name'];
        }
        return $people;
    }

    // Fotos agrupadas por recolecta: campo, laboratorio, detalle, y dentro
    // de cada tipo por número. ORDER BY de un ENUM sigue el orden en que se
    // declaró la columna, que es justo ese.
    private static function photos(array $specimenIds): array
    {
        if (!$specimenIds) {
            return [];
        }
        $rows = Database::run(
            'SELECT specimen_id, id, kind, position, storage_path
             FROM photos
             WHERE specimen_id IN (' . self::marks($specimenIds) . ')
             ORDER BY kind, position',
            $specimenIds
        )->fetchAll();

        $photos = [];
        foreach ($rows as $row) {
            $specimenId = $row['specimen_id'];
            unset($row['specimen_id']);
            $photos[$specimenId][] = $row;
        }
        return $photos;
    }

    // Ajustes comunes del formulario y el detalle.
    private static function finish(array $item): array
    {
        // PDO entrega DECIMAL como texto ("10.4500000"); la página espera un número.
        foreach (['latitude', 'longitude'] as $key) {
            $item[$key] = $item[$key] === null ? null : (float) $item[$key];
        }
        foreach (['field', 'lab'] as $key) {
            if ($item[$key] === null) {
                $item[$key] = new stdClass(); // {} en JSON; un arreglo vacío saldría []
            } else {
                unset($item[$key]['specimen_id']);
            }
        }
        return $item;
    }

    // columns('t', ['id', 'genus'], 'taxon') → "t.id AS taxon__id, t.genus AS taxon__genus"
    private static function columns(string $alias, array $names, string $group = ''): string
    {
        return implode(', ', array_map(
            fn (string $name): string => $group === '' ? "$alias.$name" : "$alias.$name AS {$group}__$name",
            $names
        ));
    }

    // Camino inverso: junta taxon__id, taxon__genus… en $row['taxon'].
    // La primera columna de cada grupo es su llave: si es null, no hay fila
    // relacionada y el grupo entero es null.
    private static function nest(array $row, array $groups): array
    {
        $item = [];
        foreach ($row as $column => $value) {
            [$group, $name] = explode('__', $column) + [1 => null];
            if ($name === null) {
                $item[$column] = $value;
            } else {
                $item[$group][$name] = $value;
            }
        }
        foreach ($groups as $group) {
            if (reset($item[$group]) === null) {
                $item[$group] = null;
            }
        }
        return $item;
    }

    private static function marks(array $values): string
    {
        return implode(', ', array_fill(0, count($values), '?'));
    }
}
