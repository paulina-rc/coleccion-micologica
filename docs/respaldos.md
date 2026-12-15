# Respaldos

Qué se respalda, dónde se guarda y cómo se comprueba que el respaldo sirve. Los comandos para el hosting están en [despliegue.md](despliegue.md), paso 7.

## Qué se respalda

| Qué           | Cómo                                                  | Cada cuánto                 | Resultado                    |
| ------------- | ----------------------------------------------------- | --------------------------- | ---------------------------- |
| Base de datos | `mysqldump` en un trabajo de cron del hosting         | Todos los días              | `base-AAAA-MM-DD.sql.gz`     |
| Fotos         | `tar` de `public_html/fotos`, en otro trabajo de cron | Una vez al mes              | `fotos-AAAA-MM.tar`          |
| Copia externa | Descargar el último respaldo de la base               | Al menos una vez por semana | En los dos destinos de abajo |

El de las fotos se hace el día 1 de cada mes y hay que descargarlo en esos días: el del mes siguiente lo reemplaza, porque en el disco del hosting solo cabe uno.

El esquema no hace falta respaldarlo aparte: está en el repositorio (`database/migrations/`). El respaldo de la base guarda las tablas y los datos.

Las fotos que se suben desde la página solo existen en el servidor. Si se pierde la carpeta `fotos/` y no hay respaldo, no se pueden recuperar.

## Reglas

- En el servidor se conservan los respaldos de la base de los últimos 30 días. El cron borra los más viejos solo si el respaldo del día salió bien.
- 3 copias, en 2 medios distintos, y 1 fuera del servidor y de la computadora principal.
- Cifrados (7-Zip con AES-256): traen los hash de las contraseñas, datos de propietarios de fincas y coordenadas.
- **Nunca con GitHub Actions:** el repositorio es público y cualquiera podría descargar los archivos que genere una Action.
- **Nunca en el repositorio** ni en un Drive compartido.
- Dónde se guarda la copia externa: [POR CONFIRMAR].

## Cómo comprobar que sirve

Un respaldo que nunca se restauró no está comprobado. Una vez al mes se restaura el último respaldo de la base en XAMPP, nunca en la base del hosting ([despliegue.md](despliegue.md), paso 7.5), y se compara la cantidad de recolectas, fotos y cuentas.

Para las fotos, basta con abrir el `.tar` y revisar que tenga el doble de archivos que fotos hay en la base: cada foto es la grande y su miniatura.

## Registro

| Fecha      | Qué                             | Destinos | ¿Restauración probada? |
| ---------- | ------------------------------- | -------- | ---------------------- |
| 2026-12-14 | Base (primer respaldo del cron) | Servidor | No                     |
