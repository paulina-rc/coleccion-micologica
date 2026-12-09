# Respaldos

Cómo respaldar la base de datos y las fotos, y cómo comprobar que el respaldo sirve.

El plan gratuito de Supabase no ofrece respaldos descargables. Los respaldos se hacen a mano.

## Reglas

- Frecuencia: semanal. Se conservan las 4 últimas semanales y una por mes.
- 3 copias, en 2 medios distintos, y 1 fuera de la computadora principal.
- Cifrados (7-Zip con AES-256), porque contienen datos de propietarios de fincas y coordenadas.
- **Nunca con GitHub Actions:** el repositorio es público y cualquiera podría descargar los archivos que genere una Action.
- **Nunca en el repositorio** ni en un Drive compartido.
- Dónde se guarda la copia externa: [POR CONFIRMAR].

## Qué se respalda

| Qué                 | Cómo                                  | Resultado               |
| ------------------- | ------------------------------------- | ----------------------- |
| Base de datos       | `pg_dump` con la cadena de conexión   | `backup_AAAA-MM-DD.sql` |
| Fotos               | Descarga del bucket `photos`          | Carpeta `photos/`       |
| Cuentas del sistema | Lista de correos y roles (sin claves) | Anotada en el registro  |

Los scripts de `supabase/` ya están en el repositorio y permiten recrear la estructura de la base; el respaldo guarda los datos.

## Cómo respaldar

1. Instalar las herramientas de cliente de PostgreSQL en la misma versión mayor que usa Supabase [POR CONFIRMAR: versión, en Settings → Infrastructure].
2. Copiar la cadena de conexión en Supabase → **Connect**. La contraseña de la base no se escribe en ningún archivo del proyecto.
3. Respaldar la base:

   ```bash
   pg_dump "<cadena de conexión>" --schema=public --no-owner --no-privileges -f backup_AAAA-MM-DD.sql
   ```

4. Descargar el bucket `photos` completo, conservando las carpetas [POR CONFIRMAR: método probado, por ejemplo la CLI de Supabase].
5. Poner los dos en una carpeta `backup_AAAA-MM-DD/`, cifrarla y copiarla a los dos destinos.
6. Anotar el respaldo en la tabla del final.

## Cómo restaurar (prueba mensual)

Un respaldo que nunca se restauró no está comprobado.

1. Crear una base vacía de la misma versión mayor de PostgreSQL (local o un proyecto de prueba de Supabase).
2. Correr `01_schema.sql` a `06_import_specimens.sql` en orden, y después `05_save_specimen.sql` otra vez.
3. Cargar los datos: `psql "<cadena de la base de prueba>" -f backup_AAAA-MM-DD.sql`.
4. Revisar que coincida la cantidad de recolectas, personas, giras, sitios y fotos.
5. Anotar el resultado.

## Registro

| Fecha      | Tamaño | Destinos | ¿Restauración probada? |
| ---------- | ------ | -------- | ---------------------- |
| AAAA-MM-DD |        |          |                        |
