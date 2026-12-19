# API

Base en desarrollo: `http://localhost:3000`.

- **Formato:** JSON. La escritura de productos usa `multipart/form-data`.
- **Sesión:** cookie `session` (`HttpOnly`, `SameSite=Strict`) creada en el login; dura 1 hora.
- **CSRF:** en `POST`, `PUT`, `PATCH` y `DELETE`, el `Origin` (si se envía) debe coincidir con el host.
- **Errores:** `{ "error": "mensaje" }`.

| Código | Significado |
|---|---|
| `200` / `201` / `202` | Correcto / creado / aceptado |
| `400` | Datos inválidos |
| `401` | Sin sesión válida |
| `403` | Sin permiso u otro origen |
| `404` | No existe o no le pertenece |
| `409` | Conflicto de estado |
| `413` | Petición demasiado grande |
| `429` | Demasiados intentos (ver `Retry-After`) |
| `500` | Error interno |

## Autenticación

| Método | Ruta | Body | Resultado |
|---|---|---|---|
| POST | `/api/register` | `name, lastname, username, email, password` | `202` genérico |
| POST | `/api/login` | `email, password` | `200` y cookie |
| POST | `/api/logout` | — | Cierra todas las sesiones del usuario |
| GET | `/api/me` | — | `{ user: { id, username, email, isAdmin } }` |

- El registro responde igual exista o no el correo.
- Nombres y usuario: hasta 100 caracteres. Correo: hasta 150, se guarda en minúsculas.
- Contraseña: 8 a 128 caracteres; no puede ser común, repetir un solo carácter ni incluir sus datos personales.
- Límites cada 15 minutos: login, 30 por IP y 8 por correo; registro, 10 por IP.

## Contacto

| Método | Ruta | Body | Resultado |
|---|---|---|---|
| POST | `/api/contact` | `{ fullname, country, email, message }` | `201 { message }` |

`fullname`: 2–150 caracteres; `country`: código de dos letras; `email`: dirección válida de hasta 254 caracteres; `message`: 1–10 000 caracteres. Límite: 5 envíos por IP cada 15 minutos (`429` con `Retry-After`). Los mensajes se guardan en `contact_messages`; no existe una ruta pública para leerlos.

## Productos

Las escrituras requieren administrador.

| Método | Ruta | Datos | Resultado |
|---|---|---|---|
| GET | `/api/products` | — | `{ products }` |
| GET | `/api/products?id=1` | — | `{ product }` |
| POST | `/api/products` | `name, category, description, sizes, price, image?` | `201` |
| PUT | `/api/products` | `id` y los campos a cambiar | `200` |
| DELETE | `/api/products` | `id` | `200`; `409` si está en una factura |

| Campo | Regla |
|---|---|
| `category` | `men` o `women` |
| `sizes` | JSON de `{ size, stock }[]`; talla numérica única y stock entero no negativo |
| `price` | Mayor que 0, máximo `99999999.99`, 2 decimales |
| `description` | Hasta 60 000 caracteres |
| `image` | JPEG, PNG, GIF o WebP, hasta 5 MB; nombre con una sola extensión compatible, firma y estructura válidas, dimensiones máximas de 10 000 px y 40 millones de píxeles |

Cada producto devuelve `id, category, name, description, price, sizes: [{ size, stock }], image_url`.
Las tallas nuevas empiezan con stock `0`; el administrador puede editar el stock por talla.

## Compras

Requieren sesión; cada cliente solo ve sus pedidos.

| Método | Ruta | Datos | Resultado |
|---|---|---|---|
| POST | `/api/purchases` | `{ items: [{ id_product, size, quantity }] }` | `201 { message, id_purchase }` |
| GET | `/api/purchases` | — | `{ purchases }`, recientes primero |
| GET | `/api/purchases/:id` | — | `{ purchase }` con `items` |
| GET | `/api/purchases/latest` | — | `{ id_purchase }` |
| GET | `/api/purchases/invoice?id=11` | — | Factura en PDF |
| DELETE | `/api/purchases/:id` | — | Cancela si está pendiente |

Máximo 100 líneas y 100 unidades por pedido. El total se calcula con los precios de la base de datos. El stock se valida y descuenta transaccionalmente; si una talla no tiene suficiente stock, responde `409`.
Los detalles de las compras incluyen `size`; los pedidos antiguos pueden tener talla `null`.

**Estados:** `pendiente` → `aceptado`, `declinado`, `cancelado` o `completado`.

## Administración de pedidos

`/api/admin/pedidos` equivale a `/api/admin/purchases`.

| Método | Ruta | Datos | Resultado |
|---|---|---|---|
| GET | `/api/admin/purchases` | — | Pedidos pendientes con sus líneas y tallas |
| PATCH | `/api/admin/purchases/:id` | `{ "status": "accepted" \| "declined" }` | `{ message, status }` |

Al cancelar o declinar un pedido pendiente se devuelve el stock de sus tallas en la misma transacción, una sola vez. Los pedidos antiguos sin talla no devuelven stock.
