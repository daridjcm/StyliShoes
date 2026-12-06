# Arquitectura

## Visión general

StyliShoes es una aplicación de una sola unidad desplegable: un servidor Bun sirve la API REST y, en producción, también el build de React (`dist/`). En desarrollo, Vite sirve la interfaz y reenvía `/api` al servidor.

```
Navegador ──► Bun (server.js) ──┬── /api/*          ──► controladores ─► servicios ─► repositorios ─► MariaDB
                                 ├── /src/images/*   ──► archivos estáticos (imágenes de productos)
                                 ├── /assets/*       ──► archivos estáticos del build (dist/)
                                 └── cualquier otra  ──► index.html (SPA de React)
```

Todas las respuestas pasan por `addSecurityHeaders` en `server.js`, que agrega las cabeceras de seguridad (CSP, `X-Frame-Options`, `X-Content-Type-Options`, entre otras).

## Stack tecnológico

- **Cliente:** React 19, Vite 6, HTML y CSS.
- **Servidor:** Bun, JavaScript y TypeScript.
- **Persistencia:** MariaDB con `mysql2` (consultas preparadas con `execute`).
- **Autenticación:** JWT firmado con HS256 y contraseñas con argon2 (`Bun.password`).
- **Facturación:** `jspdf` con `jspdf-autotable`.

## Servidor (`server/`)

Cada capa tiene una sola responsabilidad y solo se comunica con la capa inmediatamente inferior:

| Capa | Carpeta | Responsabilidad |
|---|---|---|
| Entrada | `server.js` | Tabla de rutas, archivos estáticos, cabeceras de seguridad y puerto/host. |
| Controladores | `controllers/` | Leen la petición, validan los datos de entrada, exigen autenticación y devuelven la respuesta. **No ejecutan SQL.** |
| Servicios | `services/` | Lógica de negocio que no depende de HTTP: registro y login, procesamiento de imágenes y generación de facturas. |
| Repositorios | `repositories/` | Todo el SQL del proyecto. **No conocen HTTP.** |
| Modelos | `models/` | Tipos de datos de productos, usuarios y compras. |
| Utilidades | `lib/` | `auth.js` (verificación de JWT), `http.js` (errores y respuestas), `paths.js` (rutas de archivos). |
| Base de datos | `database.ts` | Pool de conexiones, `query`, `run` y `withTransaction`. |

### Manejo de errores

Los controladores lanzan `HttpError(status, mensaje)` para errores esperados. La función `safely` en `lib/http.js` convierte ese error en una respuesta JSON. Cualquier otro error se registra en consola y responde `500` con un mensaje genérico.

### Autenticación y autorización

- `requireUser(req)` valida el token `Bearer` y devuelve `{ id, isAdmin }`.
- `requireAdmin(req)` exige además que `type === 1`.
- El acceso a pedidos individuales se verifica en el repositorio con `id_customer = ?`, por lo que un cliente nunca recibe pedidos ajenos.

### Flujo de una compra

1. `POST /api/purchases` valida la forma del pedido (líneas, cantidades y límites).
2. `PurchaseRepository.createWithItems` abre una transacción.
3. Bloquea los productos (`SELECT ... FOR UPDATE`) y calcula el total con los precios de la base de datos, en centavos enteros.
4. Inserta el encabezado en `purchases` con estado `pendiente` y una fila por producto en `purchase_details` con el precio unitario congelado.
5. Confirma la transacción. Si algo falla, la transacción completa se revierte.

### Facturas

`GET /api/purchases/invoice` confirma que el pedido pertenece al usuario, genera el PDF en memoria con `invoice.service.js` y lo devuelve como descarga. No se guardan archivos de factura en el servidor.

### Imágenes de productos

`image.service.js` valida tamaño (5 MB) y firma binaria del archivo, y guarda la imagen como `src/images/product_<id>.<ext>`. La ruta pública queda registrada en `products.image_url`.

## Cliente (`src/`)

| Carpeta / archivo | Contenido |
|---|---|
| `main.jsx`, `App.jsx` | Punto de entrada y selección de página según `window.location.pathname`. |
| `routes.js` | Rutas de la aplicación y función `navigate`. |
| `pages/` | Una página por ruta: Home, Products, About, Contact, Terms, Login, Register y Dashboard. |
| `components/` | Componentes reutilizables: `Layout`, `ProductCard`, `CartModal`, `FormFields`, `PurchaseHistory` y `AdminDashboard`. |
| `hooks/useCart.js` | Carrito. Guarda solo los ids de producto en `localStorage` (`cartItems`); los datos se toman del catálogo. |
| `services/api.js` | Cliente HTTP. Agrega el token y convierte los errores de la API en mensajes legibles. |
| `services/session.js` | Guarda el token en `sessionStorage` y decodifica el usuario (`getUser`). |
| `data/countries.js` | Lista de países para formularios. |

El enrutamiento es propio, sin librería: `App.jsx` elige la página a partir de la URL y `navigate` usa `window.location.assign`. El Dashboard decide qué vista mostrar según el rol del token (`isAdmin`); la autorización real siempre la aplica el servidor.

## Diseño de la base de datos

Esquema completo en [`database/schema.sql`](../database/schema.sql).

| Tabla | Descripción |
|---|---|
| `users` | Cuentas. `email` es único, `password` guarda el hash y `admin` (0 o 1) define el rol. |
| `categories` | Categorías `men` y `women`. |
| `products` | Catálogo. Pertenece a una categoría (`id_category`). `price` es `DECIMAL(10, 2)`. |
| `purchases` | Encabezado de pedido: cliente, total, fecha y `status` (`pendiente`, `aceptado`, `declinado`, `cancelado`). |
| `purchase_details` | Líneas del pedido: producto, cantidad y `unit_price` congelado. Se borra en cascada al borrar el pedido. |

Relaciones: `products → categories`, `purchases → users` y `purchase_details → purchases` (cascada) y `purchase_details → products`. Un producto que aparece en una factura no se puede borrar (`409`).

## Decisiones de diseño

- **Un solo proceso para API y estáticos:** simplifica el despliegue académico. En producción, un proxy inverso debe terminar TLS.
- **Precio congelado en cada línea:** las facturas no cambian si el precio del producto cambia después.
- **Totales en centavos enteros:** evita errores de redondeo de punto flotante al sumar.
- **Repositorios con SQL parametrizado:** todas las consultas usan marcadores `?`, nunca concatenación.
