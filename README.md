# 👟 StyliShoes

Tienda virtual de calzado con catálogo, carrito, pedidos con factura en PDF y panel de administración. Proyecto académico y de aprendizaje.

**Stack:** React 19 · Vite 6 · Bun · MariaDB

## 🚀 Inicio rápido

Requiere Bun y MariaDB 10.10 o superior.

```bash
git clone https://github.com/daridjcm/StyliShoes.git && cd StyliShoes
bun install
cp .env.example .env        # complete DB_USER, DB_PASSWORD y JWT_SECRET
sudo mariadb < database/schema.sql
bun run dev:full            # http://localhost:5173
```

Detalles en la [guía de instalación](./docs/Instalación.md).

## 📚 Documentación

| Documento | Contenido |
|---|---|
| [Introducción](./docs/Introducción.md) | Alcance y tecnologías |
| [Requisitos](./docs/Requisitos.md) | Requisitos funcionales y no funcionales |
| [Instalación](./docs/Instalación.md) | Configuración y despliegue |
| [API](./docs/Endpoints.md) | Endpoints y validaciones |
| [Arquitectura](./docs/Arquitectura.md) | Capas y base de datos |
| [Seguridad](./docs/Seguridad.md) | Controles y pendientes |
| [Rendimiento](./docs/perfomances/) | Reportes Lighthouse (PDF) |

## 📷 Capturas

| Inicio | Catálogo |
|---|---|
| ![Inicio](docs/images/website/PNG/home-1.png) | ![Catálogo](docs/images/website/PNG/products-1.png) |

<details>
<summary>Ver más capturas</summary>

![Inicio, continuación](docs/images/website/PNG/home-2.png)
![Sobre nosotros](docs/images/website/PNG/aboutus-1.png)
![Carrito](docs/images/website/PNG/cart-1.png)
![Factura en PDF](docs/images/website/PNG/invoice-1.png)
![Panel de administrador](docs/images/website/PNG/admin-1.png)
![Panel de cliente](docs/images/website/PNG/client-1.png)
![Contacto](docs/images/website/PNG/contact-1.png)

</details>
