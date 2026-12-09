# Migración al hosting de la UNED

Cómo pasar el sistema de GitHub Pages y Supabase a otro hosting sin romper los QR ya impresos.

## Entorno actual

| Pieza         | Dónde está hoy                                                     |
| ------------- | ------------------------------------------------------------------ |
| Sitio         | GitHub Pages: `https://paulina-rc.github.io/coleccion-micologica/` |
| Base de datos | Supabase, proyecto "Colección Micológica UNED" (PostgreSQL)        |
| Fotos         | Supabase Storage, bucket `photos`                                  |
| Cuentas       | Supabase Auth                                                      |

## La regla más importante: los QR no se rompen

Las etiquetas impresas apuntan a `https://paulina-rc.github.io/coleccion-micologica/h/?c=CÓDIGO-CLAVE`. Esa dirección tiene que seguir funcionando para siempre.

- Al migrar, `h/index.html` de GitHub Pages se reemplaza por una página que redirige al dominio nuevo **conservando `?c=`**.
- GitHub Pages no permite redirecciones 301 del servidor: la redirección se hace con JavaScript en esa página.
- **El repositorio no se borra, no se renombra y el usuario `paulina-rc` no se cambia.** Cualquiera de esas acciones rompe todos los QR.
- Las etiquetas nuevas se imprimen con el dominio nuevo; las viejas siguen funcionando por la redirección.

## Qué necesita el hosting nuevo

| Requisito     | Valor                                                                       |
| ------------- | --------------------------------------------------------------------------- |
| Servidor web  | Cualquiera que sirva archivos estáticos (Apache, Nginx…)                    |
| Node.js       | Solo en la computadora que compila (versión de `.nvmrc`), no en el servidor |
| HTTPS         | Obligatorio: el GPS del formulario no funciona sin HTTPS                    |
| Base de datos | [POR CONFIRMAR con la UNED: seguir con Supabase o usar una base propia]     |

## Pasos

1. Hacer un respaldo completo y probar la restauración ([respaldos.md](respaldos.md)).
2. Si cambia la base de datos, restaurarla en el servidor nuevo y actualizar `src/config.js`.
3. Compilar con la ruta del hosting nuevo:
   - En la raíz del dominio: `BASE_PATH=/ npm run build` (en PowerShell: `$env:BASE_PATH="/"; npm run build`).
   - En una subcarpeta: `BASE_PATH=/carpeta/ npm run build`.
4. Subir el contenido de `dist/` al servidor.
5. Configurar HTTPS y, si el servidor lo permite, las cabeceras de seguridad que GitHub Pages no deja poner ([seguridad.md](seguridad.md)).
6. Probar con cada rol: ingreso, formulario, fotos, ficha pública, etiquetas.
7. Reemplazar `h/index.html` en GitHub Pages por la redirección y probar un QR impreso.
8. Mantener Supabase activo [POR CONFIRMAR: cuántas semanas] mientras se prueba el sistema nuevo.

Las rutas internas salen de `import.meta.env.BASE_URL` (ver `src/core/paths.js`) y el QR toma el dominio de la página: no hay direcciones escritas a mano que cambiar.

## Si la UNED usa MySQL en lugar de PostgreSQL

La base se puede pasar, pero no es copiar y pegar:

- Los tipos `enum` pasan a `ENUM` o `VARCHAR`.
- La secuencia del código (`specimen_code_seq`) pasa a una tabla contador o a `AUTO_INCREMENT`.
- Las políticas RLS no existen en MySQL: los permisos tendrían que pasar a un backend propio.
- `save_specimen`, `import_specimens` y `public_specimen` pasan a procedimientos almacenados o al backend.

Este caso cambia el alcance: requiere un backend que hoy no existe.
