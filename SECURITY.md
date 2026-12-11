# Política de Seguridad · AxoPay

## Reporte de vulnerabilidades

Si detectas alguna vulnerabilidad o problema de seguridad en **AxoPay**, por favor repórtalo de forma privada a:

- **Correo:** `andres.0524e@gmail.com`

Incluye una descripción clara del comportamiento observado y los pasos para reproducirlo. No abras *issues* públicos con detalles explotables.

## Modelo de seguridad actual

- **Transporte y autenticación:** comunicación sobre HTTPS/TLS hacia Supabase Auth con registro público deshabilitado, soporte de 2FA (TOTP `aal2`), tokens de sesión almacenados únicamente en `sessionStorage` de la pestaña, cierre automático por inactividad (20 min) o expiración máxima (4 h), y validación de administrador en servidor (`public.es_admin()`).
- **Datos en cliente:** cuando la sincronización en la nube está activa, los datos financieros se mantienen únicamente en memoria (RAM) y se purga cualquier residuo en `localStorage`. El modo de ocultar montos (icono de ojo / tecla `P`) es exclusivamente visual contra *shoulder surfing*.
- **Base de datos:** Row-Level Security (RLS) estricto, privilegios mínimos (`REVOKE ALL` para `public` y `anon`), validación de tamaño/tipo JSONB, marca de tiempo forzada en servidor y bitácora de auditoría inmutable (`supabase/migrations/001_security_hardening.sql` y `supabase/verify_security.sql`).
- **Validación e integridad:** validación estricta de esquema por lista blanca (`validateAndSanitizeState`) sobre entradas de usuario, archivos JSON importados y datos recibidos desde la nube; sanitización contra contaminación de prototipos (`safeJsonParse`) y escape/sanitización de texto.
- **Cadena de suministro:** sin CDNs externos de JavaScript o fuentes; acciones de CI fijadas por commit SHA completo en `.github/workflows/deploy.yml`.

## Limitaciones conocidas

- **Sin cifrado de conocimiento cero (E2EE) en cliente:** la base de datos en Supabase protege el acceso mediante RLS y TLS/cifrado en reposo del proveedor, no mediante cifrado por clave derivada del usuario antes de subir el JSON.
- **Origen compartido en GitHub Pages y cabeceras HTTP:** mientras la app se hospede bajo `*.github.io`, la CSP se aplica vía etiqueta `<meta>` (lo que excluye `frame-ancestors` y cabeceras HTTP como HSTS/COOP personalizadas) y comparte origen con otros sitios bajo el mismo subdominio. Se recomienda migrar a un origen dedicado (Cloudflare Pages o Vercel) para aislamiento total de origen y cabeceras HTTP completas.
