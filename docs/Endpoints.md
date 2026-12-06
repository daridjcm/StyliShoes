# APIs y endpoints

Base URL en desarrollo: `http://localhost:3000` (con `bun run dev:full`, Vite reenvía `/api` a este servidor).

- **Formato:** JSON, salvo los endpoints de productos que reciben `multipart/form-data` (por la imagen).
- **Autenticación:** encabezado `Authorization: Bearer <token>`. El token se obtiene en `POST /api/login`.
- **Errores:** siempre responden `{ "error": "mensaje" }`. Los errores 500 no exponen detalles internos.
- **Rutas:** las rutas fijas se declaran en la tabla `apiRoutes` de [`server.js`](../server.js). Las que contienen `:id` se resuelven con expresiones regulares en el mismo archivo.

| Código | Significado |
|---|---|
| `200` / `201` | Operación exitosa (`201` cuando se crea un recurso) |
| `400` | Datos inválidos o faltantes |
| `401` | Token ausente, inválido o vencido |
| `403` | Token válido, pero el usuario no es administrador |
| `404` | Recurso no encontrado, o no pertenece al usuario autenticado |
| `409` | Conflicto de estado (por ejemplo, un pedido que ya no está pendiente) |
| `500` | Error interno |

## Autenticación

Implementado en `server/controllers/auth.controller.js`.

| Método | Ruta | Body | Respuestas |
|---|---|---|---|
| POST | `/api/register` | `{ name, lastname, username, email, password }` | `201` creado · `400` campos faltantes o inválidos · `409` el usuario ya existe |
| POST | `/api/login` | `{ email, password }` | `200 { message, token }` · `400` datos inválidos · `401` credenciales incorrectas |

**Reglas de validación del registro:**

- `name`, `lastname`, `username`: texto no vacío de hasta 100 caracteres.
- `email`: formato válido y hasta 150 caracteres. Debe ser único.
- `password`: entre 8 y 128 caracteres. Se almacena con argon2 (`Bun.password`).

**Token JWT:**

- Payload: `{ id, username, email, type }`. `type` vale `1` para administrador y `0` para cliente.
- Expiración: 1 hora. No hay renovación ni cierre de sesión en el servidor (ver [Seguridad](./Seguridad.md)).

## Productos

Implementado en `server/controllers/product.controller.js`. Las escrituras requieren token de administrador.

| Método | Ruta | Datos | Respuestas |
|---|---|---|---|
| GET | `/api/products` | — | `200 { products: [...] }` |
| GET | `/api/products?id=1` | — | `200 { product }` · `400` id inválido · `404` |
| POST | `/api/products` | form-data: `name`, `category`, `description`, `size`, `price`, `image` (opcional) | `201` · `400` datos inválidos · `401` · `403` |
| PUT | `/api/products` | form-data: `id` y los campos a cambiar | `200` · `400` sin id o datos inválidos · `404` · `401` · `403` |
| DELETE | `/api/products` | form-data: `id` | `200` · `400` sin id · `404` · `409` el producto aparece en una factura · `401` · `403` |

**Reglas de validación:**

- `category`: `men` o `women`.
- `size`: números separados por comas (por ejemplo `38,39,40`), hasta 255 caracteres.
- `price`: mayor que 0, hasta 2 decimales y máximo `99999999.99`.
- `description`: hasta 60 000 caracteres.
- `image`: JPEG, PNG, GIF o WebP, de hasta 5 MB. El contenido se valida con su firma binaria, no solo con el tipo declarado.
- En `PUT`, los campos omitidos conservan su valor actual. Si no se envía `image`, se conserva la imagen existente.

**Campos de un producto:** `id`, `category`, `name`, `description`, `price`, `stock`, `size`, `image_url`.

## Compras (cliente)

Implementado en `server/controllers/purchase.controller.js`. Todas requieren token válido. Los endpoints con `:id` solo responden al propietario de la compra.

| Método | Ruta | Datos | Respuestas |
|---|---|---|---|
| POST | `/api/purchases` | JSON `{ items: [{ id_product, quantity }] }` | `201 { message, id_purchase }` · `400` datos inválidos · `401` |
| GET | `/api/purchases` | — | `200 { purchases: [...] }`, ordenadas de la más reciente a la más antigua |
| GET | `/api/purchases/:id` | — | `200 { purchase }` con `items` · `400` id inválido · `404` |
| GET | `/api/purchases/latest` | — | `200 { id_purchase }` · `404` si no hay compras |
| GET | `/api/purchases/invoice?id=11` | — | `200` PDF (`application/pdf`, descarga como `invoice_<id>.pdf`) · `400` · `404` |
| DELETE | `/api/purchases/:id` | — | `200` cancelada · `404` · `409` el pedido ya no está pendiente |

**Reglas del pedido (`POST`):**

- Entre 1 y 100 líneas en `items`.
- `id_product` debe existir.
- `quantity` entero entre 1 y 100 por línea. La suma de unidades del pedido no puede superar 100.
- El servidor calcula el total con los precios de la base de datos. Los precios enviados por el cliente no se usan.
- Cada línea guarda el precio unitario del momento de la compra en `purchase_details.unit_price`.
- Las líneas de un mismo producto se agrupan. Los productos se bloquean con `FOR UPDATE` mientras se calcula el pedido.

**Estados de un pedido:** `pendiente` (estado inicial), `aceptado`, `declinado` y `cancelado`. Solo un pedido `pendiente` puede cambiar de estado.

## Administración de pedidos

Requieren token de administrador. Las rutas `/api/admin/pedidos` y `/api/admin/purchases` son equivalentes.

| Método | Ruta | Datos | Respuestas |
|---|---|---|---|
| GET | `/api/admin/purchases` (o `/api/admin/pedidos`) | — | `200 { purchases: [...] }` con los pedidos `pendiente` |
| PATCH | `/api/admin/purchases/:id` (o `/api/admin/pedidos/:id`) | JSON `{ "estado": "aceptado" \| "declinado" }` | `200 { message, estado }` · `400` estado inválido · `404` · `409` el pedido ya no está pendiente |

## Endpoints pendientes de implementar

| Método | Ruta | Estado |
|---|---|---|
| POST | `/api/contact` | **No implementado.** `src/services/api.js` y el formulario de contacto lo llaman, pero el servidor responde `404`. |

Al implementarlo, debe validar los datos y tener límite de envíos por IP, para evitar spam.

## Respuestas genéricas

- Ruta `/api/...` inexistente o método no permitido: `404 { "error": "API route not found" }`.
- Error no controlado: `500 { "error": "Internal server error" }`. El detalle se registra solo en la consola del servidor.
