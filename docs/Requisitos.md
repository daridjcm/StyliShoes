# Requisitos

## Requisitos funcionales

1. El usuario debe poder iniciar sesión.
2. El usuario debe poder crear una cuenta nueva.
3. El administrador debe poder agregar, modificar y eliminar productos.
4. El usuario debe poder navegar fluidamente por los hipervínculos.
5. El cliente debe poder agregar productos al carrito, realizar un pedido, consultar su historial y descargar la factura de cada compra.
6. El cliente debe poder cancelar un pedido mientras esté pendiente.
7. El administrador debe poder aceptar o declinar pedidos pendientes.

## Requisitos no funcionales

1. El tiempo de carga no debe superar 2 segundos.
2. La interfaz de cliente no debe mostrar datos de otros usuarios.
3. Al modificar un producto desde la interfaz de administrador, la imagen no debe borrarse si no fue reemplazada por otra.
4. La sección de productos debe mostrar los cambios efectuados por el administrador.
5. Los precios de un pedido deben quedar congelados al momento de la compra, de modo que cambios posteriores no alteren facturas anteriores.

## Requisitos del entorno

| Componente | Requisito |
|---|---|
| Runtime | Bun (ejecuta el servidor, el build y los scripts) |
| Base de datos | MariaDB 10.10 o superior |
| Navegador | Versión reciente de Chrome, Firefox, Edge o Safari |
| Sistema operativo | Linux, macOS o Windows con WSL |

Ver [Instalación](./Instalación.md) para los pasos de configuración.
