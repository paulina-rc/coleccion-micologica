# Cambio de hosting

Cómo mover el sistema a otro servidor (por ejemplo, el de la UNED) sin romper los QR impresos. La primera publicación está en [despliegue.md](despliegue.md); esta guía es para cuando el sistema ya está en uso y tiene que cambiar de lugar.

## La regla más importante: los QR no se rompen

Cada etiqueta lleva escrita la dirección de su ficha: `https://DOMINIO/h/?c=CÓDIGO-CLAVE`. Esa dirección tiene que seguir funcionando siempre.

- **Se cambia el servidor, no la dirección.** Se copia todo al servidor nuevo y al final se apunta el dominio a él (DNS). Quien escanea una etiqueta no nota el cambio.
- Si un día la dirección tiene que cambiar, la vieja se mantiene activa y redirige con 301 a la nueva, **conservando `/h/?c=`**.
- Nunca se cambian el código ni la clave de una recolecta: forman la dirección del QR y el nombre de la carpeta de sus fotos.
- Las etiquetas se imprimen solo desde la dirección principal ([despliegue.md](despliegue.md), paso 2.1). Nunca se imprimió una etiqueta con la dirección de GitHub Pages, así que esa no necesita redirección.

La dirección de los QR es `https://coleccion-micologica-citted.com`. Mientras existan etiquetas impresas, ese dominio se renueva cada año, aunque el hosting cambie: si se pierde, dejan de abrir todas.

## Qué necesita el servidor nuevo

| Requisito     | Valor                                                                                                   |
| ------------- | ------------------------------------------------------------------------------------------------------- |
| PHP           | 8.2 o superior, con `pdo_mysql`, `mbstring` y `fileinfo`                                                |
| Base de datos | MariaDB 10.3 o superior. El esquema no se ha probado en MySQL                                           |
| Servidor web  | Apache con `mod_rewrite` y `.htaccess`. LiteSpeed también los lee, pero hay que repetir la verificación |
| HTTPS         | Obligatorio: sin él no funcionan la sesión ni el GPS del formulario                                     |
| Node.js       | Solo en la computadora que compila (versión de `.nvmrc`), no en el servidor                             |
| Cron          | Muy recomendado: hace los respaldos automáticos. SSH ayuda, pero no es necesario                        |

El sistema está preparado para la raíz de un dominio o subdominio. En una subcarpeta habría que ajustar las rutas de `public/.htaccess` (`/404.html`, `/assets/`, `/fotos/`) además de compilar con `BASE_PATH`.

## Pasos

1. Avisar al equipo: desde el respaldo del paso 2 hasta el paso 8, nadie registra nada. Lo que se guarde en ese tiempo no llega al servidor nuevo.
2. Hacer un respaldo completo de la base y de las fotos en el servidor actual y comprobar que abre ([respaldos.md](respaldos.md)).
3. Preparar el servidor nuevo con los pasos 1, 2 y 4 de [despliegue.md](despliegue.md): estructura de carpetas, PHP, base vacía y `config.php`. **No correr `001_schema.sql`:** el respaldo ya trae las tablas.
4. En phpMyAdmin del servidor nuevo, importar el respaldo de la base.
5. Copiar las fotos originales a `coleccion/fotos` y correr `php database/seeds/watermark-photos.php`, que crea las copias públicas en `public_html/fotos`. Permisos: paso 3.5 de [despliegue.md](despliegue.md).
6. Correr la consulta del paso 3.4 de [despliegue.md](despliegue.md) en los dos servidores: los cinco números tienen que ser iguales.
7. Si el proveedor da una dirección de prueba, hacer ahí la verificación del paso 5 de [despliegue.md](despliegue.md).
8. Apuntar el dominio al servidor nuevo (registro A con su IP, o lo que pida el proveedor) y activar HTTPS.
9. Repetir la verificación completa, y escanear al menos una etiqueta impresa.
10. Configurar los respaldos en el servidor nuevo ([despliegue.md](despliegue.md), paso 7).
11. Mantener el servidor viejo sin cambios al menos dos semanas, mientras todos los proveedores de internet reciben la dirección nueva. Después, borrar ahí la base, las fotos y `config.php`: traen contraseñas y datos que no son públicos.

Las rutas internas del sitio salen de `import.meta.env.BASE_URL` (ver `src/core/paths.js`) y el QR toma el dominio de la página donde se genera: no hay direcciones escritas a mano que cambiar.
