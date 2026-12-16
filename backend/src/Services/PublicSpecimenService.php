<?php

declare(strict_types=1);

namespace App\Services;

use App\Db\Database;

// Ficha pública del QR. Traducción de public_specimen(), de la
// versión anterior con Supabase.
//
// Es una LISTA BLANCA: sale solo lo que está escrito aquí. Nunca
// coordenadas exactas (solo la zona, ver approximateArea), propietarios,
// localidad exacta, ubicación en la colección ni observaciones internas. Por eso no reutiliza SpecimenReader: un campo
// nuevo en el detalle interno no puede aparecer aquí por descuido.
final class PublicSpecimenService
{
    // La misma expresión que PUBLIC_KEY en src/core/paths.js.
    private const KEY_PATTERN = '/^(CITTED-[0-9]{4})-([a-z0-9]+)$/D';

    // Zona del mapa público. El punto se corre al cruce más cercano de una
    // cuadrícula de 0,05° (unos 5,5 km): queda a menos de 4 km del real, dentro
    // del círculo. Es fijo, no al azar: con un punto distinto en cada visita se
    // podría sacar el promedio y llegar al exacto.
    private const AREA_GRID = 0.05;
    private const AREA_RADIUS_KM = 5;

    // $key: "CITTED-0077-k7f3q9". Devuelve null si el formato no es válido,
    // si la clave no coincide o si no está publicada: quien llama no puede
    // saber cuál, para no revelar qué códigos existen.
    public static function find(string $key): ?array
    {
        if (!preg_match(self::KEY_PATTERN, $key, $match)) {
            return null;
        }

        $row = Database::run(
            "SELECT s.id, s.code, s.identification_text, s.identification_status, s.collected_on, s.identified_on,
                    YEAR(s.published_at) AS published_year,
                    s.altitude_min, s.altitude_max, s.substrate, s.environmental_conditions, s.uses,
                    t.id AS taxon_id, t.taxon_order, t.family, t.genus, t.species, t.scientific_name,
                    si.province, si.canton, si.name AS site_name, si.allows_public_credit,
                    s.latitude, s.longitude, si.latitude AS site_latitude, si.longitude AS site_longitude
             FROM specimens s
             LEFT JOIN taxa t ON t.id = s.taxon_id
             LEFT JOIN sites si ON si.id = s.site_id
             WHERE s.code = ? AND s.qr_token = ? AND s.publication_status = 'published'",
            [$match[1], $match[2]]
        )->fetch();
        if (!$row) {
            return null;
        }

        $hasTaxon = $row['taxon_id'] !== null;
        $confirmed = $hasTaxon && in_array($row['identification_status'], ['genus', 'species'], true);
        return [
            'code' => $row['code'],
            // Con un taxón confirmado, el nombre científico; si no, lo que
            // anotó el equipo ("¿Xylaria?").
            'name' => $confirmed ? $row['scientific_name'] : $row['identification_text'],
            'identification_status' => $row['identification_status'],
            'taxon' => $hasTaxon ? [
                'order' => $row['taxon_order'],
                'family' => $row['family'],
                'genus' => $row['genus'],
                'species' => $row['species'],
            ] : null,
            'collected_on' => $row['collected_on'],
            'identified_on' => $row['identified_on'],
            'published_year' => $row['published_year'], // para "Cómo citar"
            'province' => $row['province'],
            'canton' => $row['canton'],
            // El nombre de la finca solo si aceptó el reconocimiento público.
            'site' => $row['allows_public_credit'] ? $row['site_name'] : null,
            'area' => self::approximateArea($row['latitude'], $row['longitude'])
                ?? self::approximateArea($row['site_latitude'], $row['site_longitude']),
            'altitude_min' => $row['altitude_min'],
            'altitude_max' => $row['altitude_max'],
            'substrate' => $row['substrate'],
            'environmental_conditions' => $row['environmental_conditions'],
            'uses' => $row['uses'],
            'field' => self::fetchOrNull(
                'SELECT body_shape, color_fresh, color_handled, odor_fresh, odor_collected, forest_location,
                        fruiting_body_count, growth_habit, spore_print
                 FROM field_descriptions WHERE specimen_id = ?',
                $row['id']
            ),
            'lab' => self::fetchOrNull(
                'SELECT pileus, hymenophore, stipe, associated_structures, organoleptic
                 FROM lab_descriptions WHERE specimen_id = ?',
                $row['id']
            ),
            'people' => Database::run(
                'SELECT p.credit_name AS name, ps.role
                 FROM person_specimen ps
                 JOIN people p ON p.id = ps.person_id
                 WHERE ps.specimen_id = ?
                 ORDER BY ps.role, ps.position',
                [$row['id']]
            )->fetchAll(),
            // id: va en la dirección de la foto (?v=), ver photo-paths.js.
            'photos' => Database::run(
                'SELECT ph.id, ph.storage_path, ph.kind, pa.credit_name AS author, ph.caption
                 FROM photos ph
                 LEFT JOIN people pa ON pa.id = ph.author_person_id
                 WHERE ph.specimen_id = ?
                 ORDER BY ph.kind, ph.position',
                [$row['id']]
            )->fetchAll(),
        ];
    }

    // Se redondea aquí y no en el navegador: lo que llega a la página lo puede
    // leer cualquiera.
    private static function approximateArea(mixed $latitude, mixed $longitude): ?array
    {
        if ($latitude === null || $longitude === null) {
            return null;
        }
        $snap = fn (mixed $value): float => round(round((float) $value / self::AREA_GRID) * self::AREA_GRID, 2);
        return [
            'latitude' => $snap($latitude),
            'longitude' => $snap($longitude),
            'radius_km' => self::AREA_RADIUS_KM,
        ];
    }

    private static function fetchOrNull(string $sql, int $specimenId): ?array
    {
        return Database::run($sql, [$specimenId])->fetch() ?: null;
    }
}
