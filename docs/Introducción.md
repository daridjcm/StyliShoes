# Introducción y visión general

StyliShoes es una tienda virtual de calzado con catálogo de productos, registro e inicio de sesión, carrito de compras, historial de pedidos con factura en PDF y un panel de administración para gestionar productos y pedidos.

El proyecto tiene fines académicos y de aprendizaje. Su propósito es practicar el desarrollo front-end y back-end, la experiencia de usuario, el diseño y la creación de bases de datos, así como operaciones CRUD tanto en SQL como en APIs REST.

## Alcance

El proyecto incluye:

1. **Secciones informativas de la marca:** Hero, Our Services, About Us, Products, Contact y Terms and Conditions.
2. **Autenticación:** registro e inicio de sesión con JWT.
3. **Interfaz de cliente:** catálogo, carrito, realización de pedidos, historial de compras, cancelación de pedidos pendientes y descarga de facturas.
4. **Interfaz de administrador:** CRUD de productos (con imagen) y aprobación o rechazo de pedidos pendientes.
5. **Facturas en PDF** por cada compra registrada.

El proyecto excluye:

- Pasarela de pagos.
- Validación de que el correo electrónico exista (no hay envío de correos de confirmación).
- Verificación en dos pasos.
- Recuperación de contraseña.

## Stack tecnológico

| Capa | Tecnología |
|---|---|
| Interfaz | React 19, Vite 6, CSS propio, Font Awesome (kit) |
| Servidor | Bun (`Bun.serve`), JavaScript y TypeScript |
| Persistencia | MariaDB con el driver `mysql2` |
| Autenticación | JWT (`jsonwebtoken`), contraseñas con `Bun.password` (argon2) |
| Facturas | `jspdf` y `jspdf-autotable` |

## Documentación del proyecto

- [Requisitos](./Requisitos.md): requisitos funcionales, no funcionales y del entorno.
- [Instalación](./Instalación.md): puesta en marcha en desarrollo y producción.
- [APIs](./Endpoints.md): endpoints, parámetros y códigos de respuesta.
- [Arquitectura](./Arquitectura.md): capas del servidor, estructura del cliente y diseño de la base de datos.
- [Seguridad](./Seguridad.md): controles existentes y mejoras pendientes.
