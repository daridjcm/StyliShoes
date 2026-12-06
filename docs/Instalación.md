# Instalación y despliegue

## Prerrequisitos

1. **Bun** (ejecuta el servidor y el build de Vite).
2. **MariaDB 10.10 o superior.** El esquema usa la collation `utf8mb4_uca1400_ai_ci`, que no existe en versiones anteriores.
3. **Git.**
4. **DBeaver** (opcional, para revisar el esquema).
5. Se recomienda un entorno Linux (nativo, WSL o máquina virtual) para seguir los comandos de esta guía.

## 1. Clonar e instalar dependencias

```bash
# HTTPS
git clone https://github.com/daridjcm/StyliShoes.git && cd StyliShoes

# o SSH
git clone git@github.com:daridjcm/StyliShoes.git && cd StyliShoes

bun install
```

## 2. Configurar el entorno

```bash
cp .env.example .env
```

Variables de `.env`:

| Variable | Obligatoria | Descripción |
|---|---|---|
| `DB_DATABASE` | Sí | Nombre de la base de datos (`stylishoes`). |
| `DB_USER` | Sí | Usuario de MariaDB que usa la aplicación. Ver la sección de permisos. |
| `DB_PASSWORD` | Sí | Contraseña de ese usuario. |
| `DB_HOST` | No | Host de MariaDB. Por defecto `localhost`. No viene en `.env.example`; agréguela si la base no está en la misma máquina. |
| `JWT_SECRET` | Sí | Secreto para firmar los tokens. Use un valor aleatorio largo (48 bytes o más). |
| `HOST` | No | Interfaz de escucha del servidor. Por defecto `127.0.0.1`. |
| `PORT` | No | Puerto del servidor. Por defecto `3000`. |

Generar un `JWT_SECRET` seguro:

```bash
openssl rand -base64 48
```

> **Importante:** `.env` contiene credenciales. No lo suba al repositorio, no lo incluya en archivos comprimidos que se compartan y no reutilice el `JWT_SECRET` de desarrollo en producción.

## 3. Preparar la base de datos

Inicie MariaDB:

```bash
sudo systemctl start mariadb
sudo systemctl status mariadb
```

Cree la base de datos con el esquema incluido (crea tablas, categorías iniciales y restricciones):

```bash
cd database && sudo mariadb < schema.sql && cd ..
```

### Usuario de base de datos con privilegios mínimos (recomendado)

El esquema se crea con un usuario administrador, pero la aplicación no debería conectarse como `root`. Cree un usuario dedicado:

```sql
CREATE USER 'stylishoes'@'localhost' IDENTIFIED BY 'CAMBIAR_POR_UNA_CONTRASEÑA_FUERTE';
GRANT SELECT, INSERT, UPDATE, DELETE ON stylishoes.* TO 'stylishoes'@'localhost';
FLUSH PRIVILEGES;
```

Luego use ese usuario en `DB_USER` y `DB_PASSWORD`.

### Bases de datos existentes

El documento anterior mencionaba un script de migración (`database/migrations/20261204_purchase_details.sql`) para bases ya creadas. **Ese archivo no está incluido en el repositorio.** Si su base de datos es anterior, compare su estructura con `database/schema.sql`. Los cambios necesarios son:

- Tabla `products`: la columna `price` debe ser `DECIMAL(10, 2)`.
- Tabla `purchase_details`: debe existir, con `unit_price DECIMAL(10, 2)` (precio congelado por línea).

## 4. Ejecutar

### Desarrollo

```bash
bun run dev        # solo Vite: http://localhost:5173
bun run dev:full   # Vite + servidor API en paralelo
```

Vite reenvía `/api` a `http://localhost:3000`, por lo que para trabajar con la API use `dev:full`.

### Producción local

```bash
bun run start      # compila la interfaz (dist/) y sirve todo desde Bun
```

Abra `http://127.0.0.1:3000`.

## 5. Consideraciones de despliegue

- **TLS:** el servidor habla HTTP. En producción colóquelo detrás de un proxy inverso (Nginx, Caddy o similar) que termine HTTPS.
- **Exposición:** deje `HOST=127.0.0.1` y publique solo el proxy. No exponga directamente el puerto de Bun ni el de Vite.
- **Dev server:** los scripts `dev` y `dev:full` escuchan en `0.0.0.0`, por lo que Vite queda accesible desde la red local. Úselo solo en redes de confianza.
- **Seguridad:** consulte [Seguridad](./Seguridad.md) para las mejoras pendientes antes de publicar el sitio.
