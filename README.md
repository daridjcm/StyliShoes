# 👟 StyliShoes

Una tienda virtual de calzado desarrollada para ofrecer una experiencia de compra moderna, rápida e intuitiva. Los usuarios pueden explorar productos, visualizar sus detalles y realizar compras desde una interfaz atractiva y responsive.

## 📖 Descripción

StyliShoes es un proyecto web enfocado en la venta de calzado, diseñado con una interfaz moderna y amigable para el usuario.

Su objetivo es facilitar la navegación entre productos y brindar una experiencia de compra agradable desde cualquier dispositivo.

## 📚 Documentación
📋 Tabla de contenido
1. [Introducción](./docs/Introducción.md): Acerca del proyecto.
2. [Requisitos](./docs/Requisitos.md): Requisitos antes de instalar el proyecto.
3. [Instalación](./docs/Instalación.md): Instalación y despliegue del proyecto.
4. [APIs](./docs/Endpoints.md): APIs, Endpoints y Módulos.
5. [Arquitectura](./docs/Arquitectura.md): Arquitectura y diseño de base de datos.
6. [Reportes de optimización](./docs/perfomances/): Archivos en formato PDF acerca del rendimiento y optimización del proyecto.

## ✨ Características

- 🛍️ Catálogo de productos.
- 📱 Diseño responsive.
- 🛒 Carrito de compras.
- ❤️ Interfaz moderna y limpia.
- ⚡ Navegación rápida.


## 🚀 Instalación

1. Clona el repositorio.

```bash
git clone https://github.com/daridjcm/StyliShoes.git
```

2. Ingresa al proyecto.

```bash
cd StyliShoes
```

3. Instala dependencias y ejecuta la aplicación React en desarrollo.
```bash
bun install
bun run dev
```
La interfaz estará disponible en `http://localhost:5173`. Para generar y servir la versión de producción, utiliza `bun run start`.


## 💻 Uso

Explora el catálogo de productos, navega por la tienda utilizando el menú principal y disfruta de su navegación intuitiva.


## 📷 Capturas de pantalla

### Página principal
![home](docs/images/website/PNG/home-1.png)
![home](docs/images/website/PNG/home-2.png)

### Sobre nosotros
![aboutus](docs/images/website/PNG/aboutus-1.png)

### Catálogo
![products](docs/images/website/PNG/products-1.png)

### Carrito de compras
![cart](docs/images/website/PNG/cart-1.png)

### Facturas (al descargar en PDF)
![invoice](docs/images/website/PNG/invoice-1.png)

### Interfaz del admin
![admin](docs/images/website/PNG/admin-1.png)

### Interfaz del usuario
![user](docs/images/website/PNG/client-1.png)

### Contacto
![contact](docs/images/website/PNG/contact-1.png)

## 📁 Estructura del proyecto
```
└── 📁StyliShoes
    └── 📁database
        └── 📁migrations
            ├── 20261205_security.sql
        ├── schema.sql
    └── 📁docs
        └── 📁images
            └── 📁website
                └── 📁PDF
                    ├── About Us - StyliShoes.pdf
                    ├── Admin - StyliShoes.pdf
                    ├── Cart - StyliShoes.pdf
                    ├── Client - StyliShoes.pdf
                    ├── Contact - StyliShoes.pdf
                    ├── Home - StyliShoes.pdf
                    ├── invoice_11.pdf
                    ├── Products - StyliShoes.pdf
                └── 📁PNG
                    ├── aboutus-1.png
                    ├── admin-1.png
                    ├── cart-1.png
                    ├── client-1.png
                    ├── contact-1.png
                    ├── home-1.png
                    ├── home-2.png
                    ├── invoice-1.png
                    ├── products-1.png
            ├── diagramaDB.png
        └── 📁perfomances
            ├── desktop lighthouse.pdf
            ├── mobile lighthouse.pdf
        ├── Arquitectura.md
        ├── Endpoints.md
        ├── Instalación.md
        ├── Introducción.md
        ├── Requisitos.md
        ├── Seguridad.md
    └── 📁server
        └── 📁controllers
            ├── auth.controller.js
            ├── product.controller.js
            ├── purchase.controller.js
        └── 📁lib
            ├── auth.js
            ├── config.js
            ├── http.js
            ├── password-policy.js
            ├── paths.js
            ├── rate-limit.js
        └── 📁models
            ├── Product.ts
            ├── Purchase.ts
            ├── User.ts
        └── 📁repositories
            ├── AuditRepo.ts
            ├── ProductRepo.ts
            ├── PurchaseRepo.ts
            ├── UserRepo.ts
        └── 📁services
            ├── audit.service.js
            ├── auth.service.js
            ├── image.service.js
            ├── invoice.service.js
        ├── database.ts
    └── 📁src
        └── 📁components
            ├── AdminDashboard.jsx
            ├── CartModal.jsx
            ├── FormFields.jsx
            ├── Layout.jsx
            ├── ProductCard.jsx
            ├── PurchaseHistory.jsx
        └── 📁data
            ├── countries.js
        └── 📁hooks
            ├── useCart.js
        └── 📁images
            └── 📁logo
                ├── stylishoes-imagotype.png
                ├── stylishoes-imagotype.svg
                ├── stylishoes-isotype.png
                ├── stylishoes-isotype.svg
        └── 📁pages
            ├── About.jsx
            ├── Contact.jsx
            ├── Dashboard.jsx
            ├── Home.jsx
            ├── Login.jsx
            ├── Products.jsx
            ├── Register.jsx
            ├── Terms.jsx
        └── 📁services
            ├── api.js
            ├── session.js
        ├── App.jsx
        ├── main.jsx
        ├── routes.js
        ├── styles.css
    └── 📁uploads
        ├── [product_id].jpg
    ├── .env.example
    ├── .gitignore
    ├── bun.lock
    ├── index.html
    ├── package.json
    ├── README.md
    ├── server.js
    └── vite.config.js
```

## 📄 Licencia
Este proyecto fue desarrollado con fines académicos y de aprendizaje.