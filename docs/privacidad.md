# Privacidad: inventario de datos

Qué datos de personas guarda el sistema y qué guarda en el navegador. De aquí sale la página pública [privacidad.html](../privacidad.html): **si el sistema empieza a guardar un dato personal nuevo, se cambian los dos y la fecha de la página.**

La norma de referencia es la Ley N.º 8968 (Costa Rica). Pide informar para qué se usan los datos, quién los recibe y quién es responsable (artículo 5), y resolver en cinco días hábiles las solicitudes de acceso, corrección o eliminación (artículo 7).

## Datos de personas en la base

| Dato                                       | De quién                                               | Tabla                 | Quién lo ve                              | Cuánto tiempo                                                                 |
| ------------------------------------------ | ------------------------------------------------------ | --------------------- | ---------------------------------------- | ----------------------------------------------------------------------------- |
| Nombre, correo, rol, último ingreso        | Personas con cuenta                                    | `users`               | `admin`                                  | Las cuentas se desactivan, no se borran: el historial de cambios las necesita |
| Contraseña                                 | Personas con cuenta                                    | `users.password_hash` | Nadie: solo se guarda el hash            | Hasta que se cambia                                                           |
| Nombre de crédito                          | Quienes colectan, identifican, describen o fotografían | `people`              | Cualquiera, en las recolectas publicadas | Permanente: es el crédito científico                                          |
| Nombre, contacto y notas de consentimiento | Propietarios de los sitios                             | `site_owners`         | `admin`                                  | Mientras dure la relación con la finca                                        |
| Correo e IP de un ingreso fallido          | Quien intenta entrar                                   | `login_attempts`      | Nadie desde el sistema                   | Cuenta 15 minutos; se borra con el siguiente intento fallido o al ingresar    |
| Quién hizo cada cambio                     | Personas con cuenta                                    | `change_logs`         | Nadie desde las páginas                  | Permanente                                                                    |

No se guardan cédulas, teléfonos de las personas con cuenta ni datos sensibles (artículo 9 de la ley).

## Lo que guarda el navegador

| Dónde  | Nombre             | Cuándo            | Para qué                   | Duración                                                              | ¿Necesario? |
| ------ | ------------------ | ----------------- | -------------------------- | --------------------------------------------------------------------- | ----------- |
| Cookie | `micologia_sesion` | Al iniciar sesión | Mantener la sesión abierta | Hasta cerrar sesión o el navegador; la sesión vence a las 8 h sin uso | Sí          |
| Caché  | CSS, JS, fotos     | Al visitar        | Cargar más rápido          | Según `public/.htaccess`                                              | Sí          |

No se usa `localStorage` ni `sessionStorage`. Revisado el 15 de diciembre de 2026: la portada, el catálogo y `privacidad.html` no crean cookies ni piden nada a otros dominios.

## Servicios de terceros

| Servicio                 | Dónde                                                          | Qué recibe                           | ¿Pone cookies? |
| ------------------------ | -------------------------------------------------------------- | ------------------------------------ | -------------- |
| Teselas de OpenStreetMap | En el formulario de recolecta y en el mapa de la ficha pública | La IP y la zona del mapa que se mira | No             |

## Decisión: aviso, sin banner

La única cookie es estrictamente necesaria para usar el sistema, así que se informa en el ingreso y en `privacidad.html`, sin pedir consentimiento. Un banner de "Aceptar cookies" no tendría nada que rechazar.

Si algún día se agrega analítica con cookies, publicidad o un video incrustado, entonces **sí** hace falta un banner con "Aceptar" y "Rechazar" iguales, y nada de eso se carga antes de aceptar.

## Pendiente con la UNED

- Instancia responsable ante la ley, con dirección y correo para las solicitudes.
- Aprobación del texto de `privacidad.html`: habla en nombre del proyecto.
- Si la base se debe inscribir ante la PRODHAB (artículo 21: las que se administran para distribuir, difundir o comercializar datos).
- Consentimiento de las personas propietarias y de quienes salen en los créditos.
- País del servidor (lo sabe el proveedor del hosting).
