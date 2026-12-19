# Seguridad

Última revisión: 2026-12-19.

## Pendientes

1. **Rotar credenciales (SEC-01, alta):** cambie `DB_PASSWORD` y `JWT_SECRET`. El `.env` del paquete anterior debe considerarse comprometido.
2. **Usuario de base de datos con privilegios mínimos (SEC-09):** ver [Instalación](./Instalación.md#usuario-de-base-de-datos-con-privilegios-mínimos-recomendado).
3. **Bases existentes (SEC-05, SEC-11):** aplicar `database/migrations/20261205_security.sql`.
4. **Producción (SEC-07):** proxy con HTTPS y `TRUST_PROXY=true`.
5. **Dependencias:** ejecutar `bun run audit` periódicamente.

## Controles aplicados

| Área | Control | ID |
|---|---|---|
| Sesión | JWT HS256 en cookie `HttpOnly; SameSite=Strict` (`Secure` en HTTPS), revocable | 03, 05, 13 |
| Acceso | Límite de intentos, respuestas uniformes y política de contraseñas; contacto limitado a 5 envíos por IP cada 15 minutos | 02, 04, 16 |
| Peticiones | Comprobación de `Origin`; máximo 6 MB (16 KB en login y registro) | 03, 06 |
| Cabeceras | CSP sin dominios externos, HSTS, COOP/CORP y API sin caché | 07, 14, 15 |
| Imágenes | Firma, estructura, dimensiones y nombre validados; guardadas con nombre generado en `uploads/` | 10 |
| Auditoría | Cambios de productos y pedidos (no inicios de sesión) | 11 |
| Desarrollo | `dev` solo en `localhost`; `bun audit` sin vulnerabilidades en la última revisión | 08, 12 |

## Limitaciones conocidas

- El contador de intentos vive en memoria: con varias instancias necesita un almacén compartido.
- El límite por correo permite bloquear temporalmente una cuenta ajena.
- `style-src` conserva `'unsafe-inline'` por los estilos de React.
- Sin verificación de correo, recuperación de contraseña, verificación en dos pasos ni pagos. Cada función requiere su propia revisión si se agrega.
