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
```

La migración agrega `users.token_version` y la tabla `audit_log`. Verifique además en `schema.sql` que `products.price` sea `DECIMAL(10, 2)` y que exista `purchase_details`.

## 4. Ejecutar

| Comando | Qué hace | Dirección |
|---|---|---|
| `bun run dev:full` | Interfaz y API | `http://localhost:5173` |
| `bun run dev` | Solo interfaz | `http://localhost:5173` |
| `bun run dev:lan` | Solo interfaz, visible en la red local | IP del equipo, puerto `5173` |
| `bun run start` | Compila y sirve todo | `http://127.0.0.1:3000` |

## 5. Producción

- Ponga un proxy con HTTPS (Nginx, Caddy) delante del servidor y active `TRUST_PROXY=true`.
- El proxy debe enviar `X-Forwarded-For` y `X-Forwarded-Proto`.
- Publique solo el proxy; mantenga `HOST=127.0.0.1`.
- Ejecute `bun run audit` y revise los [pendientes de seguridad](./Seguridad.md).
