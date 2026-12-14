# Requisitos

## Funcionales

| Rol | Debe poder |
|---|---|
| Usuario | Crear una cuenta, iniciar sesión y navegar por el sitio |
| Cliente | Usar el carrito, hacer pedidos, ver su historial, descargar facturas y cancelar pedidos pendientes |
| Administrador | Crear, editar y eliminar productos; aceptar o declinar pedidos pendientes |

## No funcionales

- La carga no debe superar 2 segundos.
- Un cliente no puede ver datos de otros usuarios.
- Editar un producto sin cambiar la imagen debe conservarla.
- El catálogo debe reflejar los cambios del administrador.
- Los precios quedan congelados al momento de la compra.

## Entorno

| Componente | Requisito |
|---|---|
| Runtime | Bun |
| Base de datos | MariaDB 10.10 o superior |
| Navegador | Versión reciente de Chrome, Firefox, Edge o Safari |
| Sistema | Linux, macOS o Windows con WSL |
