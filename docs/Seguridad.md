# Seguridad: mejoras pendientes

- **Fecha de revisión:** 2026-12-05
- **Alcance:** código del servidor (`server.js`, `server/`), cliente (`src/`), esquema (`database/schema.sql`), scripts de `package.json` y el paquete entregado (incluido `.env`).
- **Excluido:** los controles que ya están implementados (cabeceras de seguridad, validación de imágenes por firma, consultas parametrizadas, control de propietario en pedidos, bloqueo de precios, etc.) no se repiten aquí.

## Método de verificación

- Revisión manual del código fuente.
- Revisión del historial de git: `.env` no aparece en ningún commit local.
- Pruebas en vivo contra el servidor (sin MariaDB) con Bun:
  - Intentos de path traversal sobre `/src/images/` y `/assets/`: no se filtró ningún archivo; todos caen al `index.html`.
  - `POST /api/contact`: responde `404` (endpoint no implementado).
  - Token JWT con `alg: none`: rechazado con `401`.
  - Cuerpo de `POST /api/login` de 20 MB: se aceptó y se leyó completo, sin respuesta `413`.
- No se ejecutó auditoría de dependencias (requiere acceso a bases de avisos de seguridad).

## Resumen

| ID | Severidad | Hallazgo | Ubicación |
|---|---|---|---|
| SEC-01 | Alta | Credenciales reales dentro del paquete del proyecto | `.env` |
| SEC-02 | Alta | Sin límite de intentos en login ni registro | `server.js`, `auth.controller.js` |
| SEC-03 | Alta | JWT en `sessionStorage` y script de terceros permitido en la CSP | `session.js`, CSP en `server.js` |
| SEC-04 | Media | Enumeración de cuentas por registro y por tiempo de respuesta | `auth.controller.js`, `auth.service.js` |
| SEC-05 | Media | Sesiones y privilegios sin revocación | `lib/auth.js`, `auth.service.js` |
| SEC-06 | Media | Sin límite de tamaño del cuerpo de las peticiones | `lib/http.js`, `server.js` |
| SEC-07 | Media | Cabecera HSTS nunca se envía detrás de un proxy TLS | `server.js` |
| SEC-08 | Media | Servidor de desarrollo escucha en todas las interfaces | `package.json` |
| SEC-09 | Media | La aplicación puede conectarse con privilegios amplios a la base | `docs/Instalación.md`, `.env` |
| SEC-10 | Media | Imagen de producto guardada con el `id` sin validar y dentro de `src/` | `product.controller.js`, `image.service.js` |
| SEC-11 | Baja | Sin registro de auditoría de acciones de administrador | Todo el servidor |
| SEC-12 | Baja | Sin auditoría de dependencias documentada | `package.json`, `bun.lock` |
| SEC-13 | Baja | Algoritmo JWT no fijado y sin longitud mínima de secreto | `lib/auth.js` |
| SEC-14 | Baja | Respuestas con datos personales sin `Cache-Control: no-store` | Rutas de `/api/purchases` |
| SEC-15 | Baja | Cabeceras de aislamiento entre orígenes ausentes | CSP y cabeceras en `server.js` |
| SEC-16 | Baja | Política de contraseñas y normalización de correo limitadas | `auth.controller.js` |

---

## Severidad alta

### SEC-01. Credenciales reales dentro del paquete del proyecto

- **Dónde:** el archivo `.env` viene incluido en el paquete entregado. Contiene `DB_USER`, `DB_PASSWORD` y `JWT_SECRET` con valores reales. `JWT_SECRET` tiene solo 20 caracteres.
- **Lo que sí está bien:** `.env` figura en `.gitignore` y no aparece en ningún commit local.
- **Riesgo:** quien tenga el paquete puede conectarse a la base de datos y firmar tokens válidos, incluido de administrador.
- **Acción:**
  1. Rotar `DB_PASSWORD` y cambiar `JWT_SECRET` por un valor de 48 bytes o más (`openssl rand -base64 48`). Al cambiar el secreto se invalidan las sesiones activas, lo cual es deseable.
  2. Excluir `.env` al generar cualquier archivo comprimido (ver el comando sugerido más abajo).
  3. Revisar el repositorio remoto con `git log --all -- .env` para confirmar que nunca se subió.

  Para empaquetar sin secretos ni dependencias:

  ```bash
  zip -r stylishoes.zip . -x ".env" "node_modules/*" "dist/*" ".git/*"
  ```

### SEC-02. Sin límite de intentos en login ni registro

- **Dónde:** `POST /api/login` y `POST /api/register` en `server.js` y `auth.controller.js`.
- **Riesgo:** fuerza bruta contra contraseñas y ataques de *credential stuffing* con listas filtradas.
- **Acción:**
  - Limitar intentos por IP y por correo (por ejemplo, 5 intentos cada 15 minutos).
  - Responder `429` con cabecera `Retry-After`.
  - Opcional: bloqueo temporal progresivo tras varios fallos.
  - Si el servidor queda detrás de un proxy, leer la IP de `X-Forwarded-For` solo cuando el proxy sea de confianza, para que un atacante no pueda falsificarla.

### SEC-03. JWT en `sessionStorage` y script de terceros permitido

- **Dónde:** `src/services/session.js` guarda el token en `sessionStorage`. En `server.js`, `script-src` permite `https://kit.fontawesome.com`.
- **Riesgo:** cualquier XSS, o un compromiso del CDN de Font Awesome, puede leer el token y actuar como el usuario, incluido como administrador.
- **Acción (una de las dos, o ambas):**
  - Enviar el JWT en una cookie `HttpOnly; Secure; SameSite=Strict`, de modo que JavaScript no pueda leerlo. Con cookies hay que añadir protección contra CSRF, por ejemplo verificando el encabezado `Origin` en las escrituras.
  - Autoalojar Font Awesome y eliminar `kit.fontawesome.com` de `script-src` y `connect-src`.

---

## Severidad media

### SEC-04. Enumeración de cuentas

- **Dónde:** `auth.controller.js` responde `409 "The user already exists."` al registrar un correo ya existente. En `auth.service.js`, `login` retorna sin ejecutar `Bun.password.verify` cuando el correo no existe.
- **Riesgo:** cualquiera puede saber qué correos tienen cuenta. Además, la diferencia de tiempo de respuesta en el login permite confirmarlo aunque el mensaje sea igual.
- **Acción:**
  - Hacer que el registro responda de forma genérica (por ejemplo, un mensaje neutro que no revele si el correo existe). Es un compromiso con la experiencia de usuario.
  - En login, cuando el usuario no existe, verificar la contraseña contra un hash ficticio para igualar el tiempo de respuesta.

### SEC-05. Sesiones y privilegios sin revocación

- **Dónde:** `lib/auth.js` y `auth.service.js`. El token dura 1 hora, no existe cierre de sesión y el rol viaja dentro del token (`type`).
- **Riesgo:** si se quita el rol de administrador o una cuenta se compromete, el token sigue siendo válido hasta una hora.
- **Acción:**
  - Revalidar `admin` contra la base de datos en `requireAdmin`, o
  - Agregar una columna `token_version` en `users`, incluirla en el token y compararla en cada petición.
  - Agregar un endpoint de cierre de sesión que incremente esa versión.
  - Si se necesitan sesiones largas, usar un token de acceso corto con refresco.

### SEC-06. Sin límite de tamaño del cuerpo de las peticiones

- **Dónde:** `readJson` en `lib/http.js` lee el cuerpo completo, y los endpoints de productos usan `req.formData()` sin límite explícito. En la prueba, `POST /api/login` aceptó 20 MB.
- **Riesgo:** agotamiento de memoria o de CPU con peticiones grandes (denegación de servicio).
- **Acción:**
  - Definir un límite global en `Bun.serve` (opción `maxRequestBodySize`; confirmar el nombre y el valor por defecto en la versión de Bun que se use).
  - Definir límites por ruta: pequeños para autenticación (por ejemplo, 16 KB) y mayores para productos, acorde al límite de imagen de 5 MB.
  - Rechazar con `413` cuando `Content-Length` supere el límite, antes de leer el cuerpo.

### SEC-07. HSTS nunca se envía detrás de un proxy TLS

- **Dónde:** `server.js`, función `addSecurityHeaders`, usa `url.protocol === "https:"`.
- **Riesgo:** en producción el proxy termina TLS y Bun recibe HTTP, así que la cabecera `Strict-Transport-Security` nunca se envía. Sin HSTS, el primer acceso puede degradarse a HTTP. (Se deduce de la lógica del código; no se probó con un proxy real.)
- **Acción:** decidir HTTPS a partir de `X-Forwarded-Proto` solo cuando el proxy sea de confianza, o usar una variable de entorno como `TRUST_PROXY=true` / `FORCE_HSTS=true`. Además, el proxy debe redirigir HTTP a HTTPS.

### SEC-08. Servidor de desarrollo escucha en todas las interfaces

- **Dónde:** en `package.json`, los scripts `dev` y `dev:full` ejecutan `vite --host 0.0.0.0`. Es el comando que recomienda el README.
- **Riesgo:** en una red compartida, cualquiera en la misma red puede acceder al servidor de desarrollo, que expone código fuente, rutas y el proxy de la API.
- **Acción:** usar `vite` sin `--host` (escucha en `localhost`) o hacer el host configurable con una variable de entorno. Mantener `0.0.0.0` solo cuando se necesite probar desde otro dispositivo.

### SEC-09. La aplicación puede conectarse con privilegios amplios a la base de datos

- **Dónde:** `docs/Instalación.md` indica crear el esquema con `sudo mariadb`, es decir, como `root`. No se define un usuario de aplicación separado, así que la aplicación suele terminar usando las mismas credenciales de administración.
- **Riesgo:** si la aplicación es comprometida, el atacante tiene control total sobre la base de datos (puede borrar tablas o leer otros esquemas).
- **Acción:** usar un usuario dedicado con solo `SELECT, INSERT, UPDATE, DELETE` sobre `stylishoes.*` (la guía ya incluye el SQL). Usar `root` únicamente para crear el esquema.

### SEC-10. Imagen de producto guardada con el `id` sin validar y dentro de `src/`

- **Dónde:** `updateProduct` en `product.controller.js` llama `saveProductImage(id, image)` con el valor crudo del formulario en lugar de `validId`.
- **Efecto:**
  - El nombre del archivo puede no coincidir con el producto ni con `image_url`. Por ejemplo, `product_01.jpg` o `product_1e3.jpg`. No permite path traversal, porque el id pasa antes por `Number()`, pero es incorrecto.
  - Si la imagen anterior tenía otra extensión, queda huérfana en disco.
  - Las imágenes subidas se guardan en `src/images/`, carpeta de código que se sirve públicamente. Cualquier archivo que se coloque ahí queda accesible.
- **Acción:**
  - Usar `validId` al guardar la imagen.
  - Borrar la imagen anterior al reemplazarla.
  - Guardar las subidas en una carpeta `uploads/` fuera de `src/`, con su propia ruta estática y `Content-Type` fijado según la extensión validada.

---

## Severidad baja

### SEC-11. Sin auditoría de acciones de administrador

- **Riesgo:** no hay forma de saber quién cambió un precio, eliminó un producto o aprobó un pedido.
- **Acción:** tabla `audit_log` con usuario, acción, entidad, identificador, fecha e IP. Registrar al menos las operaciones de escritura de productos y estados de pedidos.

### SEC-12. Sin auditoría de dependencias documentada

- **Riesgo:** dependencias con vulnerabilidades conocidas (por ejemplo, `jspdf`, `jsonwebtoken`, `mysql2`, `vite`).
- **Acción:** ejecutar `bun audit` periódicamente (o usar Dependabot / GitHub Security Alerts), revisar la versión instalada de cada dependencia contra avisos y mantener `bun.lock` versionado.

### SEC-13. Algoritmo JWT no fijado y sin longitud mínima de secreto

- **Dónde:** `lib/auth.js`, `jwt.verify(match[1], secret)` sin la opción `algorithms`. En la prueba, `alg: none` fue rechazado, por lo que hoy no es explotable.
- **Acción:** usar `jwt.verify(token, secret, { algorithms: ["HS256"] })` y validar al arrancar que `JWT_SECRET` tenga al menos 32 caracteres, lanzando error si no los tiene.

### SEC-14. Respuestas con datos personales sin `Cache-Control: no-store`

- **Dónde:** `GET /api/purchases`, `GET /api/purchases/:id`, `GET /api/purchases/invoice` y las respuestas de administración.
- **Riesgo:** en equipos compartidos, el navegador o un proxy intermedio podrían conservar datos personales y facturas.
- **Acción:** agregar `Cache-Control: no-store` a esas respuestas.

### SEC-15. Cabeceras de aislamiento entre orígenes ausentes

- **Dónde:** `addSecurityHeaders` en `server.js`.
- **Acción:** agregar `Cross-Origin-Opener-Policy: same-origin` y `Cross-Origin-Resource-Policy: same-origin`. La directiva `style-src 'unsafe-inline'` se mantiene porque React usa estilos en línea; documentar esa excepción.

### SEC-16. Política de contraseñas y normalización de correo limitadas

- **Dónde:** `auth.controller.js`. La única regla es la longitud (8 a 128 caracteres). El correo no se normaliza antes de consultarlo.
- **Acción:** rechazar contraseñas comunes o que contengan el correo o el nombre de usuario; normalizar el correo (minúsculas y sin espacios) antes de guardarlo y de buscarlo.

---

## Fuera de alcance del proyecto (según la introducción)

Estas funciones quedan excluidas del proyecto. Si se agregan más adelante, requieren su propia revisión de seguridad:

- **Verificación de correo:** sin ella, cualquiera puede registrar una cuenta con un correo que no le pertenece.
- **Recuperación de contraseña:** es una superficie de ataque frecuente. Debe usar tokens de un solo uso y caducidad corta.
- **Verificación en dos pasos.**
- **Pasarela de pagos:** no debe manejar datos de tarjeta en el servidor.
- **Endpoint `/api/contact`:** aún no existe, pero el formulario ya lo llama. Al implementarlo, debe validar los datos, tener límite de envíos por IP y mitigar spam (por ejemplo, con un campo oculto o un desafío).

## Orden sugerido de trabajo

1. SEC-01 (rotar credenciales) de inmediato.
2. SEC-02 y SEC-03.
3. SEC-06, SEC-07 y SEC-08 antes de cualquier despliegue público.
4. SEC-04, SEC-05, SEC-09 y SEC-10.
5. Resto de los puntos de severidad baja.
