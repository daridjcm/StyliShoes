# Seguridad

- **Revisión inicial:** 2026-12-05
- **Última actualización:** 2026-12-05 (aplicación de las mejoras)
- **Alcance:** servidor (`server.js`, `server/`), cliente (`src/`), esquema (`database/`), scripts de `package.json` y configuración.

## Estado

| ID | Severidad | Hallazgo | Estado |
|---|---|---|---|
| SEC-01 | Alta | Credenciales reales dentro del paquete del proyecto | **Parcial.** El código impide arrancar con un `JWT_SECRET` corto. Falta rotar las credenciales (acción manual) |
| SEC-02 | Alta | Sin límite de intentos en login ni registro | **Aplicado** |
| SEC-03 | Alta | JWT en `sessionStorage` y script de terceros en la CSP | **Aplicado** |
| SEC-04 | Media | Enumeración de cuentas por registro y por tiempo de respuesta | **Aplicado** |
| SEC-05 | Media | Sesiones y privilegios sin revocación | **Aplicado** (requiere migración) |
| SEC-06 | Media | Sin límite de tamaño del cuerpo | **Aplicado** |
| SEC-07 | Media | HSTS nunca se enviaba detrás de un proxy TLS | **Aplicado** con `TRUST_PROXY=true` |
| SEC-08 | Media | Servidor de desarrollo en todas las interfaces | **Aplicado** |
| SEC-09 | Media | La aplicación puede conectarse con privilegios amplios | **Pendiente** (acción manual: crear usuario de aplicación) |
| SEC-10 | Media | Imagen guardada con el `id` sin validar y dentro de `src/` | **Aplicado** |
| SEC-11 | Baja | Sin auditoría de acciones de administrador | **Aplicado** (inicios de sesión no se auditan) |
| SEC-12 | Baja | Sin auditoría de dependencias | **Aplicado.** `bun audit` sin vulnerabilidades (190 paquetes). Repetir periódicamente |
| SEC-13 | Baja | Algoritmo JWT no fijado y sin longitud mínima de secreto | **Aplicado** |
| SEC-14 | Baja | Respuestas de la API sin `Cache-Control: no-store` | **Aplicado** |
| SEC-15 | Baja | Cabeceras de aislamiento entre orígenes ausentes | **Aplicado** (`style-src 'unsafe-inline'` se mantiene) |
| SEC-16 | Baja | Política de contraseñas y normalización de correo limitadas | **Aplicado** |

## Acciones manuales pendientes

Estas no pueden hacerse desde el código:

1. **Rotar credenciales (SEC-01).** Cambie `DB_PASSWORD` y genere un nuevo `JWT_SECRET` con `openssl rand -base64 48`. El `.env` del paquete anterior debe considerarse comprometido. No lo comparta en archivos comprimidos.
2. **Crear un usuario de base de datos con privilegios mínimos (SEC-09).** Ver [Instalación](./Instalación.md#usuario-de-base-de-datos-con-privilegios-mínimos-recomendado).
3. **Aplicar la migración** `database/migrations/20261205_security.sql` en bases de datos existentes (SEC-05, SEC-11).
4. **Configurar el proxy con HTTPS** en producción, y activar `TRUST_PROXY=true` solo en ese caso (SEC-07).
5. **Revisar auditorías periódicas** con `bun run audit`.

## Cambios técnicos

### Sesión y autenticación (SEC-03, SEC-04, SEC-05, SEC-13)

- El JWT viaja en una cookie `HttpOnly; SameSite=Strict` (`Secure` en HTTPS). Ya no se guarda en `sessionStorage` ni se devuelve en el cuerpo de la respuesta.
- El token contiene `{ id, v }` y se firma con HS256 explícito. Dura 1 hora.
- Cada petición consulta la base de datos: si la versión de sesión no coincide, la sesión queda cerrada. Así `POST /api/logout` y la retirada del rol admin surten efecto de inmediato.
- El servidor no arranca si `JWT_SECRET` tiene menos de 32 caracteres.
- Registro y login responden de forma uniforme y el login verifica una contraseña ficticia cuando el correo no existe.

### Límites de intentos (SEC-02)

- Login: 30 intentos por IP y 8 por correo cada 15 minutos.
- Registro: 10 intentos por IP cada 15 minutos.
- Respuesta `429` con `Retry-After`.
- **Limitación:** el contador vive en memoria del proceso. Con varias instancias del servidor debe moverse a un almacén compartido.
- **Compromiso:** el límite por correo permite que alguien bloquee temporalmente una cuenta ajena. Se eligió ese riesgo frente a la fuerza bruta.

### Protección CSRF (SEC-03)

- En `POST`, `PUT`, `PATCH` y `DELETE`, si el navegador envía `Origin`, debe coincidir con el host. Si no, `403`.
- Junto con `SameSite=Strict`, cubre los formularios y peticiones de otros sitios.

### Entrada y tamaño (SEC-06, SEC-16)

- Cuerpo máximo de 6 MB en todo el servidor, y 16 KB en login y registro. Respuesta `413` si se supera.
- Contraseñas comunes, de un solo carácter o que contienen datos personales se rechazan.
- El correo se normaliza a minúsculas y sin espacios.

### Cabeceras y transporte (SEC-07, SEC-14, SEC-15)

- CSP sin dominios externos: el script y las fuentes de Font Awesome se sirven desde el propio sitio (`@fortawesome/fontawesome-free`).
- `Cross-Origin-Opener-Policy` y `Cross-Origin-Resource-Policy` en `same-origin`.
- `Cache-Control: no-store` en toda la API.
- HSTS cuando la conexión es HTTPS. Con `TRUST_PROXY=true`, se decide por `X-Forwarded-Proto`. Esas cabeceras se ignoran si la variable está apagada.
- **Compromiso:** `style-src` conserva `'unsafe-inline'` porque React aplica estilos en línea.

### Imágenes (SEC-10)

- Las imágenes subidas se guardan en `uploads/`, fuera de `src/`, con nombre `product_<id>.<ext>` basado en el id validado.
- Al reemplazar o eliminar un producto se borra su imagen subida anterior. Las de `src/images/` no se tocan.

### Auditoría (SEC-11)

- Tabla `audit_log`: usuario, acción, entidad, identificador, IP y fecha.
- Acciones registradas: `product.create`, `product.update`, `product.delete`, `purchase.status`.
- **Pendiente opcional:** registrar también inicios y cierres de sesión.

### Dependencias y desarrollo (SEC-08, SEC-12)

- `dev` y `dev:full` escuchan solo en `localhost`. `dev:lan` queda como opción explícita.
- `bun run audit` ejecuta `bun audit`.

## Fuera de alcance

Estas funciones quedan excluidas del proyecto. Si se agregan, requieren su propia revisión:

- **Verificación de correo.** Sin ella, cualquiera puede registrar un correo ajeno.
- **Recuperación de contraseña.** Debe usar tokens de un solo uso con caducidad corta.
- **Verificación en dos pasos.**
- **Pasarela de pagos.** No debe manejar datos de tarjeta en el servidor.
- **`POST /api/contact`.** Aún no existe, pero el formulario lo llama. Al implementarlo debe validar datos y limitar envíos por IP.
