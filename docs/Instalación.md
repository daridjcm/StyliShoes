# Instalación y despliegue

Necesita **Git**, **Bun** y **MariaDB 10.10 o superior**. Los comandos asumen Linux o WSL.

## 1. Clonar e instalar

```bash
git clone https://github.com/daridjcm/StyliShoes.git && cd StyliShoes
bun install
```

## 2. Configurar `.env`

```bash
cp .env.example .env
openssl rand -base64 48     # use el resultado como JWT_SECRET
```

| Variable | Obligatoria | Descripción |
|---|---|---|
| `DB_DATABASE` | Sí | Nombre de la base de datos (`stylishoes`) |
| `DB_USER` | Sí | Usuario de MariaDB |
| `DB_PASSWORD` | Sí | Contraseña del usuario |
| `JWT_SECRET` | Sí | Mínimo 32 caracteres; si no, el servidor no arranca |
| `DB_HOST` | No | Por defecto `localhost` |
| `HOST` | No | Por defecto `127.0.0.1` |
| `PORT` | No | Por defecto `3000` |
| `TRUST_PROXY` | No | `true` solo detrás de un proxy de confianza. Por defecto `false` |

> `.env` contiene credenciales: no lo suba ni lo comparta. Cambiar `JWT_SECRET` cierra todas las sesiones.

## 3. Preparar la base de datos

```bash
sudo systemctl start mariadb
sudo mariadb < database/schema.sql
```

### Usuario de base de datos con privilegios mínimos (recomendado)

La aplicación no debe conectarse como `root`. Cree un usuario propio y úselo en `.env`:

```sql
CREATE USER 'stylishoes'@'localhost' IDENTIFIED BY 'CAMBIAR_POR_UNA_CONTRASEÑA_FUERTE';
GRANT SELECT, INSERT, UPDATE, DELETE ON stylishoes.* TO 'stylishoes'@'localhost';
FLUSH PRIVILEGES;
```

### Actualizar una base de datos existente

```bash
sudo mariadb stylishoes < database/migrations/20261205_security.sql
sudo mariadb stylishoes < database/migrations/20261214_product_sizes.sql
sudo mariadb stylishoes < database/migrations/20261214_contact_messages.sql
```

La primera migración agrega `users.token_version` y `audit_log`. La segunda mueve las tallas de productos a `product_sizes`, con stock inicial en cero, añade la talla opcional a los detalles de compra antiguos y elimina `products.size` y `products.stock`. La tercera crea `contact_messages`. Cargue el stock por talla desde el panel de administración.

## 4. Ejecutar

| Comando | Qué hace | Dirección |
|---|---|---|
| `bun run dev:full` | Interfaz y API | `http://localhost:5173` |
| `bun run dev` | Solo interfaz | `http://localhost:5173` |
| `bun run dev:lan` | Solo interfaz, visible en la red local | IP del equipo, puerto `5173` |
| `bun run start` | Compila y sirve todo | `http://127.0.0.1:3000` |

## 5. Pruebas

Las pruebas de integración usan exclusivamente `stylishoes_test`; el preload de Bun rechaza ejecutar pruebas si `DB_DATABASE` apunta a otra base. Asegúrese de que MariaDB esté ejecutándose y prepare la base con el esquema actual:

```bash
sed 's/stylishoes/stylishoes_test/g' database/schema.sql | mariadb
DB_DATABASE=stylishoes_test bun test
```

Configure `DB_USER`, `DB_PASSWORD` y `DB_HOST` para que tengan acceso a esa base de pruebas.

## 6. Producción

- Ponga un proxy con HTTPS (Nginx, Caddy) delante del servidor y active `TRUST_PROXY=true`.
- El proxy debe enviar `X-Forwarded-For` y `X-Forwarded-Proto`.
- Publique solo el proxy; mantenga `HOST=127.0.0.1`.
- Ejecute `bun run audit` y revise los [pendientes de seguridad](./Seguridad.md).
