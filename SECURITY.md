# Política de Seguridad · AxoPay

## Reporte de vulnerabilidades

Si detectas alguna vulnerabilidad o problema de seguridad en **AxoPay**, por favor repórtalo de forma privada a:

- **Correo:** `andres.0524e@gmail.com`

Incluye una descripción clara del comportamiento observado y los pasos para reproducirlo. No abras *issues* públicos con detalles explotables.

## Modelo de seguridad

- **Autenticación y acceso:** acceso cerrado mediante Supabase Auth con registro público deshabilitado y validación de administrador en servidor (`public.es_admin()`).
- **Base de datos:** Row-Level Security (RLS) estricto, privilegios mínimos (`REVOKE ALL` para `public` y `anon`) y auditoría inmutable en servidor.
- **Cliente web:** Content Security Policy (CSP) estricta sin CDNs externos, protección contra *clickjacking*, sanitización de entradas, modo privacidad y limpieza automática de datos locales al cerrar sesión.
