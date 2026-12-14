# Arquitectura

Un servidor Bun entrega la API y, en producción, el build de React. En desarrollo, Vite sirve la interfaz y reenvía `/api` a Bun.

```
Navegador ─► server.js ─┬─ /api/*        ─► controladores ─► servicios / repositorios ─► MariaDB
                        ├─ /uploads/*, /src/images/*, /assets/* ─► archivos estáticos
                        └─ otras rutas   ─► index.html (React)
```

## Servidor

| Ubicación | Responsabilidad |
|---|---|
| `server.js` | Rutas, archivos estáticos, cabeceras de seguridad y CSRF |
| `server/controllers/` | Validar la petición, autorizar y responder (sin SQL) |
| `server/services/` | Autenticación, imágenes, facturas y auditoría |
| `server/repositories/` | Todo el SQL, siempre parametrizado |
| `server/models/` | Tipos de datos |
| `server/lib/` | Sesión, errores, configuración, límites y rutas |
| `server/database.ts` | Conexiones y transacciones |

`requireUser` y `requireAdmin` consultan la base de datos en cada petición, así que cerrar sesión o quitar un rol tiene efecto inmediato.

## Cliente

| Ubicación en `src/` | Contenido |
|---|---|
| `pages/` | Una página por ruta |
| `components/` | Piezas reutilizables y panel de administrador |
| `hooks/useCart.js` | Carrito (guarda ids en `localStorage`) |
| `services/` | Cliente de la API y sesión |
| `App.jsx`, `routes.js` | Enrutamiento propio, sin librerías |

## Flujo de compra

1. Se validan líneas, tallas y cantidades.
2. En una transacción se bloquea cada talla, se comprueba y descuenta su stock y se calcula el total en centavos.
3. Se guarda el pedido como `pendiente`, con talla y precio unitario por línea.
4. Si algo falla, se revierte todo. Cancelar o declinar un pedido pendiente devuelve el stock en esa misma transacción.

La factura se genera en memoria al descargarla; no se guarda en el servidor.

## Base de datos

![Diagrama de base de datos](./images/diagramaDB.png)

| Tabla | Contenido |
|---|---|
| `users` | Cuentas, hash de contraseña y rol |
| `categories` | `men` y `women` |
| `products` | Catálogo |
| `product_sizes` | Tallas disponibles y stock por producto |
| `purchases` | Pedidos y su estado |
| `purchase_details` | Productos, talla, cantidad y precio de cada pedido |
| `audit_log` | Acciones del administrador |

Esquema completo en [`schema.sql`](../database/schema.sql).
