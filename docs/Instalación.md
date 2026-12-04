# Instalación y Despliegue
  - Prerrequisitos: Tener instalado localmente los siguientes softwares:
    1. Bun
    2. MariaDB
    3. Dbeaver (opcional)
    4. Git
    5. Se prefiere que utilice un entorno de Linux como WSL, maquina virtual o una distribución para ejecutar los comandos en el siguiente paso
  - Configurar el entorno: He dejado archivo `.env.example` para la configuración del entorno. 
  ```bash
  # Clonar repo (via HTTPS o SSH)
  # HTTPS
    git clone https://github.com/daridjcm/StyliShoes.git && cd StyliShoes/
  # SSH
    git clone git@github.com:daridjcm/StyliShoes.git && cd StyliShoes/

  # Instalar dependencias
    bun install

  # Configurar .env
    cp .env.example .env
    nano .env

  # Iniciar y verificar el servicio de MariaDB
  sudo systemctl start mariadb
  sudo systemctl status mariadb

  # Crear la base de datos mediante el esquema
  cd database && sudo mariadb < schema.sql;

  Para iniciar la interfaz React durante el desarrollo:
  ```bash
  bun run dev
  ```
  Vite estará disponible en `http://localhost:5173`. Para iniciar también el servidor API en paralelo, utilice `bun run dev:full`. Para compilar la interfaz y servirla desde Bun, ejecute `bun run start`.

Para bases de datos existentes, aplique `database/migrations/20261204_purchase_details.sql` para guardar el detalle de las facturas y cambiar el precio de los productos a `DECIMAL(10, 2)`.
Configure `JWT_SECRET`, `HOST` y `PORT` en `.env`; el servidor usa `127.0.0.1:3000` por defecto.