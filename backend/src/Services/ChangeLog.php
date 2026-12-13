<?php

declare(strict_types=1);

namespace App\Services;

use App\Db\Database;

// Historial de cambios y avisos. Reemplaza el trigger log_change() de
// Supabase: quién, qué, cuándo, antes y después. Se llama dentro de la
// transacción que guarda: no puede quedar un cambio sin su registro.
final class ChangeLog
{
    private const SECTIONS = [
        'specimens' => 'los datos generales',
        'field_descriptions' => 'el registro de campo',
        'lab_descriptions' => 'la observación de laboratorio',
        'person_specimen' => 'los créditos',
        'photos' => 'las fotografías',
    ];

    // $old = null: se creó. $new = null: se borró.
    // $specimen: la fila de specimens a la que pertenece el cambio.
    public static function record(string $table, ?array $old, ?array $new, array $specimen, array $user): void
    {
        // Guardar sin cambiar nada real (solo updated_at) no se registra.
        if ($old !== null && $new !== null && self::relevant($old) === self::relevant($new)) {
            return;
        }

        $action = $old === null ? 'created' : ($new === null ? 'deleted' : 'updated');
        // Una recolecta que entró con el Excel se distingue de una del formulario.
        if ($action === 'created' && $table === 'specimens' && $new['import_id'] !== null) {
            $action = 'imported';
        }
        Database::run(
            'INSERT INTO change_logs (table_name, specimen_id, specimen_code, action, changed_by, old_data, new_data)
             VALUES (?, ?, ?, ?, ?, ?, ?)',
            [
                $table, $specimen['id'], $specimen['code'], $action, $user['id'],
                self::json($old), self::json($new),
            ]
        );
        $logId = Database::pdo()->lastInsertId();

        // Se avisa a quien registró la recolecta si el cambio lo hizo otra persona.
        $owner = $specimen['created_by'];
        if ($new !== null && $owner !== null && $owner !== $user['id']) {
            $message = sprintf(
                '%s modificó %s de la recolecta %s.',
                $user['full_name'] ?? 'Otra persona',
                self::SECTIONS[$table],
                $specimen['code']
            );
            Database::run(
                'INSERT INTO notifications (recipient_id, specimen_id, change_log_id, message) VALUES (?, ?, ?, ?)',
                [$owner, $specimen['id'], $logId, $message]
            );
        }
    }

    private static function relevant(array $row): array
    {
        unset($row['updated_at'], $row['updated_by']);
        return $row;
    }

    private static function json(?array $row): ?string
    {
        return $row === null ? null : json_encode($row, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
    }
}
