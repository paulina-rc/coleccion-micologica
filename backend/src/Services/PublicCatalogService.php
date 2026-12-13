<?php

declare(strict_types=1);

namespace App\Services;

use App\Db\Database;

// Catálogo público: todas las recolectas publicadas, en una sola respuesta.
// La portada y el catálogo filtran en el navegador.
//
// Es una LISTA BLANCA, igual que PublicSpecimenService: nunca coordenadas,
// localidad, sitio, propietarios ni el día exacto de la colecta. El sitio no
// sale ni con permiso de la finca: eso se muestra solo en la ficha.
final class PublicCatalogService
{
    // ['summary' => conteos reales, 'specimens' => [...]]
    public static function all(): array
    {
        // El taxón solo se une si la identificación llegó a género o especie,
        // la misma regla de la ficha: con "Por verificar" se ve lo que anotó
        // el equipo y no un nombre, ni un orden, que nadie ha confirmado.
        $rows = Database::run(
            "SELECT s.id, s.code, s.qr_token, s.trip_id, s.identification_text, s.identification_status,
                    DATE_FORMAT(s.collected_on, '%Y-%m') AS collected_month,
                    t.id AS taxon_id, t.taxon_order, t.family, t.genus, t.species, t.scientific_name,
                    si.province, si.canton
             FROM specimens s
             LEFT JOIN taxa t ON t.id = s.taxon_id AND s.identification_status IN ('genus', 'species')
             LEFT JOIN sites si ON si.id = s.site_id
             WHERE s.publication_status = 'published'
             ORDER BY s.code"
        )->fetchAll();
        $covers = self::covers();

        $specimens = array_map(function (array $row) use ($covers): array {
            $confirmed = $row['taxon_id'] !== null;
            return [
                'code' => $row['code'],
                // Con el código forma el enlace a la ficha. No revela nada:
                // la ficha de una recolecta publicada ya es pública.
                'qr_token' => $row['qr_token'],
                'name' => $confirmed ? $row['scientific_name'] : $row['identification_text'],
                'identification_status' => $row['identification_status'],
                'taxon' => $confirmed ? [
                    'order' => $row['taxon_order'],
                    'family' => $row['family'],
                    // Por separado, porque "sp." no va en cursiva.
                    'genus' => $row['genus'],
                    'species' => $row['species'],
                ] : null,
                'collected_month' => $row['collected_month'],
                'province' => $row['province'],
                'canton' => $row['canton'],
                'cover' => $covers[$row['id']] ?? null,
            ];
        }, $rows);

        return [
            'summary' => [
                'specimens' => count($rows),
                'orders' => self::countDistinct($rows, 'taxon_order'),
                'trips' => self::countDistinct($rows, 'trip_id'),
            ],
            'specimens' => $specimens,
        ];
    }

    // [specimen_id => ['id' => 5, 'storage_path' => '...']] con la primera foto
    // de cada una, en el mismo orden de la ficha (campo, laboratorio, detalle).
    private static function covers(): array
    {
        $photos = Database::run(
            "SELECT ph.specimen_id, ph.id, ph.storage_path
             FROM photos ph
             JOIN specimens s ON s.id = ph.specimen_id
             WHERE s.publication_status = 'published'
             ORDER BY ph.specimen_id, ph.kind, ph.position"
        )->fetchAll();
        $covers = [];
        foreach ($photos as $photo) {
            $covers[$photo['specimen_id']] ??= ['id' => $photo['id'], 'storage_path' => $photo['storage_path']];
        }
        return $covers;
    }

    // Cuántos valores distintos hay en una columna, sin contar los vacíos.
    private static function countDistinct(array $rows, string $column): int
    {
        return count(array_unique(array_filter(array_column($rows, $column))));
    }
}
