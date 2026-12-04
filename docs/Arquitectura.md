# Arquitectura
Stacks tecnológicos:
- Cliente: React, Vite, HTML y CSS
- Servidor: Bun, JavaScript y TypeScript
- Persistencia: MariaDB y MySQL2
- Autenticación: JWT

## Servidor (`server/`)
Cada capa tiene una sola responsabilidad (SRP) y solo habla con la capa de abajo:
- Los errores se manejan en un solo punto (`safely` en `lib/http.js`): los controladores lanzan `HttpError(status, mensaje)` y el router lo convierte en JSON.
- Los controladores no ejecutan SQL; los repositorios no conocen HTTP.

## Cliente (`src/`)
La tabla `products` referencia `categories` por `id_category`. `purchases` guarda el encabezado y `purchase_details` conserva los productos, cantidades y precios unitarios históricos de cada factura.

## Diseño de Bases de Datos
Diagrama hecho con el Software Dbeaver para la facilitar el analisis de llaves foraneas y relaciones entre tablas.

![Diagrama MariaDB exportado en Dbeaver](./images/diagramaDB.png)
