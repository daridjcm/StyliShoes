# Introducción

StyliShoes es una tienda virtual de calzado creada para practicar front-end, back-end, UX, bases de datos y APIs REST.

## Alcance

| Área | Incluye |
|---|---|
| Sitio público | Inicio, servicios, nosotros, productos, contacto y términos |
| Cuentas | Registro e inicio de sesión |
| Cliente | Carrito, pedidos, historial, cancelación de pedidos pendientes y facturas en PDF |
| Administrador | Gestión de productos y aprobación o rechazo de pedidos |

**Fuera de alcance:** pasarela de pagos, verificación de correo, verificación en dos pasos y recuperación de contraseña.

**Pendiente:** el formulario de contacto aún no tiene endpoint en el servidor.

## Tecnologías

| Capa | Tecnología |
|---|---|
| Interfaz | React 19, Vite 6, CSS propio, Font Awesome |
| Servidor | Bun, JavaScript y TypeScript |
| Base de datos | MariaDB con `mysql2` |
| Autenticación | JWT en cookie y contraseñas con argon2 |
| Facturas | `jspdf` y `jspdf-autotable` |
