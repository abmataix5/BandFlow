# BandFlow API

API REST construida con **Laravel 12** y **Sanctum**. Usada exclusivamente como backend por el frontend React de BandFlow. No tiene rutas web ni vistas.

---

## Índice

- [Tecnologías](#tecnologías)
- [Arquitectura](#arquitectura)
- [Estructura de directorios](#estructura-de-directorios)
- [Instalación y puesta en marcha](#instalación-y-puesta-en-marcha)
- [Variables de entorno](#variables-de-entorno)
- [Autenticación](#autenticación)
- [Endpoints](#endpoints)
- [Formato de respuesta](#formato-de-respuesta)
- [Base de datos](#base-de-datos)
- [Convenciones](#convenciones)

---

## Tecnologías

| Tecnología | Versión | Uso |
|---|---|---|
| PHP | 8.4+ | Lenguaje base |
| Laravel | 12.x | Framework |
| Laravel Sanctum | 4.x | Autenticación por tokens |
| MySQL 8 | 8.0 | Base de datos |
| Docker | — | Entorno de desarrollo |

---

## Arquitectura

La API sigue una separación clara por capas:

```
Request → FormRequest (validación) → Controller (thin) → Service (lógica) → Model (Eloquent) → Resource (respuesta)
```

### Capas

| Capa | Responsabilidad |
|---|---|
| **Controller** | Recibe la request, llama al service, devuelve la response. Sin lógica de negocio. |
| **FormRequest** | Valida los datos de entrada antes de llegar al controller. |
| **Service** | Contiene toda la lógica de negocio. |
| **Model** | Eloquent ORM. Define relaciones y fillable. |
| **Resource** | Formatea la salida JSON. Controla qué campos se exponen. |
| **Trait ApiResponse** | Métodos helper para respuestas estandarizadas. |

---

## Estructura de directorios

```
app/
├── Http/
│   ├── Controllers/
│   │   └── Api/
│   │       ├── AuthController.php
│   │       └── AssociationController.php
│   ├── Middleware/
│   │   └── EnsureUserIsAdmin.php
│   ├── Requests/
│   │   ├── Auth/
│   │   │   ├── LoginRequest.php
│   │   │   └── RegisterRequest.php
│   │   └── Association/
│   │       ├── StoreAssociationRequest.php
│   │       └── UpdateAssociationRequest.php
│   ├── Resources/
│   │   ├── AssociationResource.php
│   │   ├── JoinRequestResource.php
│   │   └── UserResource.php
│   └── Traits/
│       └── ApiResponse.php
├── Models/
│   ├── Association.php
│   ├── AssociationJoinRequest.php
│   └── User.php
├── Services/
│   ├── AssociationService.php
│   └── AuthService.php
└── Providers/
    └── AppServiceProvider.php

routes/
├── api.php      ← Todas las rutas de la API
├── console.php  ← Comandos Artisan
└── web.php      ← Vacío (API pura)
```

---

## Instalación y puesta en marcha

### Con Docker (recomendado)

```bash
# Desde la raíz del proyecto
docker-compose up -d

# Ejecutar migraciones (primera vez)
docker-compose exec api php artisan migrate

# Crear enlace de storage para logos
docker-compose exec api php artisan storage:link
```

### Sin Docker

```bash
cd api
cp .env.example .env

composer install

php artisan key:generate
php artisan migrate
php artisan storage:link

php artisan serve
```

La API queda disponible en `http://localhost:8000`.

---

## Variables de entorno

| Variable | Valor por defecto | Descripción |
|---|---|---|
| `APP_ENV` | `local` | Entorno de la app |
| `APP_KEY` | — | Clave de cifrado (generada con `key:generate`) |
| `DB_CONNECTION` | `mysql` | Driver de base de datos |
| `DB_HOST` | `mysql` | Host de la base de datos |
| `DB_DATABASE` | `flowband_db` | Nombre de la base de datos |
| `DB_USERNAME` | `flowband` | Usuario de la base de datos |
| `DB_PASSWORD` | `flowband_password` | Contraseña |
| `FILESYSTEM_DISK` | `public` | Disco para almacenamiento de archivos |

---

## Autenticación

Se usa **Laravel Sanctum** con tokens de tipo Bearer.

### Flujo

1. El usuario hace `POST /api/login` o `POST /api/register`.
2. La API devuelve un `token` (string).
3. El frontend lo guarda en `localStorage` y lo envía en todas las peticiones protegidas:

```
Authorization: Bearer {token}
```

### Middleware

| Middleware | Descripción |
|---|---|
| `auth:sanctum` | Rutas que requieren autenticación |
| `admin` | Rutas exclusivas para administradores globales |

---

## Endpoints

### Salud

| Método | Ruta | Descripción |
|---|---|---|
| `GET` | `/api/health` | Comprueba que la API funciona |

### Autenticación (pública)

| Método | Ruta | Descripción |
|---|---|---|
| `POST` | `/api/register` | Registrar nuevo usuario |
| `POST` | `/api/login` | Iniciar sesión |

### Autenticación (protegida)

| Método | Ruta | Descripción |
|---|---|---|
| `POST` | `/api/logout` | Cerrar sesión (revoca el token) |
| `GET` | `/api/user` | Obtener usuario autenticado |

### Asociaciones (protegidas)

| Método | Ruta | Descripción |
|---|---|---|
| `GET` | `/api/associations` | Listar asociaciones del usuario |
| `POST` | `/api/associations` | Crear nueva asociación |
| `GET` | `/api/associations/{id\|slug}` | Ver una asociación |
| `POST` | `/api/associations/{id\|slug}` | Actualizar asociación *(admin)* · con `_method=PUT` |
| `GET` | `/api/associations/{id\|slug}/members` | Listar miembros |
| `POST` | `/api/associations/join-request` | Solicitar unirse |
| `GET` | `/api/associations/{id\|slug}/join-requests` | Listar solicitudes *(admin)* |
| `POST` | `/api/associations/{id\|slug}/join-requests/{id}/accept` | Aceptar solicitud *(admin)* |
| `POST` | `/api/associations/{id\|slug}/join-requests/{id}/reject` | Rechazar solicitud *(admin)* |

> **Nota sobre actualización con logo:** como los navegadores no soportan `PUT` con `FormData`, se envía `POST` con el campo `_method=PUT` (method spoofing de Laravel).

---

## Formato de respuesta

Todas las respuestas siguen el mismo formato gracias al trait `ApiResponse`:

### Éxito

```json
{
  "success": true,
  "message": "Mensaje opcional",
  "association": { ... }
}
```

### Error

```json
{
  "success": false,
  "message": "Descripción del error",
  "errors": { ... }
}
```

### Códigos de estado habituales

| Código | Significado |
|---|---|
| `200` | OK |
| `201` | Creado |
| `401` | No autenticado |
| `403` | Sin permisos |
| `404` | No encontrado |
| `422` | Error de validación |
| `500` | Error del servidor |

---

## Base de datos

### Tablas

| Tabla | Descripción |
|---|---|
| `users` | Usuarios del sistema (identidad global) |
| `associations` | Asociaciones/bandas |
| `members` | Pertenencia usuario ↔ asociación (rol, stage_name, joined_at, status) |
| `instruments` | Instrumentos globales (name, family) |
| `member_instrument` | Pivot miembro ↔ instrumento (is_primary) |
| `association_join_requests` | Solicitudes de entrada pendientes |
| `personal_access_tokens` | Tokens de Sanctum |

### Roles

| Rol | Ámbito | Descripción |
|---|---|---|
| `admin` (pivot) | Por asociación | Administrador de esa asociación |
| `member` (pivot) | Por asociación | Miembro de esa asociación |
| `admin` (user.role) | Global | Superadmin del sistema |

---

## Convenciones

- **Controllers delgados**: ninguna lógica de negocio en los controllers.
- **Services**: toda la lógica de negocio vive en `app/Services/`.
- **Form Requests**: la validación siempre en `app/Http/Requests/`.
- **API Resources**: nunca se devuelve un Model directamente; siempre se usa un Resource.
- **Trait ApiResponse**: todas las respuestas usan `$this->success()`, `$this->error()`, etc.
- **Rutas versionables**: cuando se necesite versionar, basta con añadir `prefix('v1')` en `routes/api.php`.
- **Errores JSON**: todos los errores (401, 404, 405, 500) devuelven JSON, nunca HTML.
