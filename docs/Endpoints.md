# APIs y Endpoints

Base URL: `http://localhost:3000` · Formato: JSON (los endpoints de productos reciben `multipart/form-data`).
Los errores siempre responden `{ "error": "mensaje" }`. Las rutas se declaran en una sola tabla en [`server.js`](../server.js).

## Autenticación — `server/controllers/auth.controller.js`

| Método | Ruta | Body | Respuestas |
|---|---|---|---|
| POST | `/api/register` | `{ name, lastname, username, email, password }` | `201` creado · `400` faltan campos · `409` el usuario ya existe |
| POST | `/api/login` | `{ email, password }` | `200 { message, token }` (JWT, 1 h) · `400` · `401` credenciales inválidas |

El JWT incluye `{ id, username, email, type }` donde `type` es `1` para administrador y `0` para cliente.

## Productos — `server/controllers/product.controller.js`

| Método | Ruta | Datos | Respuestas |
|---|---|---|---|
| GET | `/api/products` | — | `200 { products: [...] }` |
| GET | `/api/products?id=1` | — | `200 { product }` · `404` |
| POST | `/api/products` | form-data: `name, category, description, size, price, image?` · requiere JWT admin | `201` · `400` datos inválidos; imágenes JPEG/PNG/GIF/WebP hasta 5 MB |
| PUT | `/api/products` | form-data: `id` + campos a cambiar · requiere JWT admin | `200` · `400` datos inválidos · `404` |
| DELETE | `/api/products` | form-data: `id` · requiere JWT admin | `200` · `400` sin id · `404` |

## Compras — `server/controllers/purchase.controller.js`

| Método | Ruta | Datos | Respuestas |
|---|---|---|---|
| POST | `/api/purchases` | JWT cliente y JSON `{ items: [{ id_product, quantity }] }` | `201 { message, id_purchase }` · calcula el total y persiste las líneas con su precio unitario |
| GET | `/api/purchases` | JWT cliente | `200 { purchases: [...] }` |
| GET | `/api/purchases/:id` | JWT propietario | `200 { purchase: { ..., items: [...] } }` · `404` |
| GET | `/api/purchases/latest` | JWT cliente | `200 { id_purchase }` · `404` sin compras |
| GET | `/api/purchases/invoice?id=11` | JWT propietario | `200` PDF (`application/pdf`) · `404` |
| DELETE | `/api/purchases/:id` | JWT propietario | Cancela solo pedidos `pendiente`; `409` si ya cambió de estado |
| GET | `/api/admin/purchases` | JWT admin | Lista pedidos `pendiente` |
| PATCH | `/api/admin/purchases/:id` | JWT admin, JSON `{ "estado": "aceptado" \| "declinado" }` | Actualiza solo pedidos `pendiente`; `409` si ya cambió de estado |

> `purchase_details` almacena productos, cantidades y el precio unitario histórico de cada línea. Las compras anteriores a la migración no tienen detalle retroactivo.
> En instalaciones existentes, aplicar `database/migrations/20261204_purchase_details.sql` para habilitar el detalle de facturas y el precio decimal.
