# FlowBand

Proyecto full-stack con **Laravel** (API), **React** (frontend) y **MySQL**, todo dockerizado.

## Estructura del proyecto

```
FlowBand/
├── api/          # Laravel API (PHP 8.4)
├── frontend/     # React + Vite
├── docker-compose.yml
└── README.md
```

## Requisitos previos

- [Docker](https://www.docker.com/get-started)
- [Docker Compose](https://docs.docker.com/compose/install/)

## Inicio rápido

### 1. Levantar todos los servicios

```bash
docker-compose up --build
```

### 2. Acceder a la aplicación

| Servicio | URL |
|----------|-----|
| **Frontend (React)** | http://localhost:3000 |
| **API (Laravel)** | http://localhost:8000 |
| **API Health** | http://localhost:8000/api/health |
| **phpMyAdmin** | http://localhost:8080 |

### 3. Base de datos MySQL

- **Host:** localhost (o `mysql` desde otros contenedores)
- **Puerto:** 3306
- **Base de datos:** flowband_db
- **Usuario:** flowband
- **Contraseña:** flowband_password

## Comandos útiles

### Ejecutar migraciones manualmente

```bash
docker-compose exec api php artisan migrate
```

### Acceder a la consola de Laravel

```bash
docker-compose exec api php artisan tinker
```

### Ver logs

```bash
docker-compose logs -f api
docker-compose logs -f frontend
docker-compose logs -f mysql
```

### Detener los servicios

```bash
docker-compose down
```

### Detener y eliminar volúmenes (incluida la base de datos)

```bash
docker-compose down -v
```

## Variables de entorno

### API (Laravel)

Las variables se configuran en `api/.env`. Para Docker, las principales son:

- `DB_HOST=mysql`
- `DB_DATABASE=flowband_db`
- `DB_USERNAME=flowband`
- `DB_PASSWORD=flowband_password`

### Frontend (React)

- `VITE_APP_API_URL`: URL de la API (por defecto: `http://localhost:8000/api`)

## Desarrollo

- El frontend usa **Vite** con hot reload.
- Los cambios en el código se reflejan automáticamente.
- Las migraciones se ejecutan automáticamente al iniciar el contenedor de la API.

## Licencia

MIT
