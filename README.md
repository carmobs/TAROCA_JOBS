# Taroca Jobs

Plataforma web full-stack para conectar trabajadores independientes y clientes en el estado de Colima, México. Permite explorar perfiles por categoría y municipio, publicar solicitudes de servicio, comparar cotizaciones, coordinar por mensajería en tiempo real (WebSockets + REST) y gestionar reseñas verificadas.

## Arquitectura y Stack Tecnológico

### Backend
- **Framework:** Django 4.2 + Django REST Framework 3.14
- **Tiempo real:** Django Channels 4 + Daphne (ASGI) con autenticación JWT sobre WebSockets
- **Autenticación:** JWT con `djangorestframework-simplejwt` (rotación y blacklist de refresh tokens)
- **Base de datos:** PostgreSQL (soporte nativo para `DATABASE_URL` en Neon con `sslmode=require` y fallback local vía `DB_*`)
- **Seguridad:**
  - Control de acceso basado en roles y validación de propiedad por recurso (RBAC / prevención de IDOR)
  - Cifrado simétrico en reposo con Fernet (AES-128 + HMAC-SHA256) para teléfonos, mensajes, notificaciones y descripciones
  - Firmas digitales HMAC-SHA256 e integridad SHA-256 en cotizaciones y reseñas
  - Encabezados de seguridad personalizados (`Content-Security-Policy`, `Permissions-Policy`, HSTS, `X-Frame-Options`)
  - Protección de cuentas demo en entorno Sandbox (`DEMO_MODE=True`) contra borrado, cambio de rol o cambio de contraseña
- **Documentación OpenAPI:** `drf-spectacular` (`/api/docs/` y `/api/schema/`)

### Frontend
- **Librerías:** React 18, React Router 6, Tailwind CSS 3, TanStack React Query 5, Axios
- **Mensajería:** WebSocket nativo autenticado con JWT + persistencia y fallback REST
- **Modo Demo:** Banner persistente, acceso rápido en 1 clic (`Cliente Demo` / `Trabajador Demo`), aviso de cold-start de servidor gratuito y protección anti-indexación (`noindex, nofollow`)

---

## Instalación Local

### Requisitos
- Python 3.11 (compatible con Python 3.9+)
- Node.js 18+
- PostgreSQL 15+ (o Neon; para pruebas aisladas también admite `USE_SQLITE=True`)

### 1. Backend
```bash
cd backend
python -m venv venv
# Windows PowerShell:
.\venv\Scripts\Activate.ps1
# Linux / macOS:
# source venv/bin/activate

pip install -r requirements.txt
cp .env.example .env
# Configurar SECRET_KEY, JWT_SECRET_KEY, ENCRYPTION_KEY y DATABASE_URL (o DB_*) en backend/.env

python manage.py migrate
python manage.py seed_demo
daphne -b 127.0.0.1 -p 8000 config.asgi:application
```

### 2. Frontend
```bash
cd frontend
npm install
cp .env.example .env
npm start
```

La aplicación quedará disponible en `http://localhost:3000` y el backend en `http://localhost:8000`.

---

## Modo Demo de Portafolio

Al ejecutar `python manage.py seed_demo` se poblan de forma idempotente:
- 2 cuentas demo con acceso en 1 clic desde `/login` y desde el banner superior (`cliente.demo@tarocajobs.mx` y `trabajador.demo@tarocajobs.mx`)
- 7 perfiles profesionales distribuidos en Colima, Villa de Álvarez, Manzanillo y Comala con imágenes estáticas integradas en el repositorio
- Solicitudes en estados `abierto`, `asignado` y `completado`, cotizaciones, reseñas verificadas, notificaciones y conversaciones de chat precargadas

Cuando `DEMO_MODE=True`, las cuentas demo están protegidas en el backend contra eliminación, cambio de contraseña y cambio de rol.

---

## Despliegue en Capas Gratuitas (Neon + Render + Vercel)

### 1. Base de datos en Neon (PostgreSQL)
1. Crea un proyecto gratuito en Neon y copia la cadena de conexión (`postgresql://...?sslmode=require`).

### 2. Backend en Render (Web Service gratuito)
Puedes importar directamente el archivo `render.yaml` de la raíz del repositorio o configurar manualmente un Web Service con:
- **Root Directory:** `backend`
- **Build Command:** `bash build.sh`
- **Start Command:** `daphne -b 0.0.0.0 -p $PORT config.asgi:application`
- **Health Check Path:** `/api/health/`

Variables de entorno requeridas en Render:
- `PYTHON_VERSION=3.11.11`
- `DEBUG=False`
- `DEMO_MODE=True`
- `DEMO_PROTECTED_EMAILS=cliente.demo@tarocajobs.mx,trabajador.demo@tarocajobs.mx`
- `SECRET_KEY` (clave aleatoria segura)
- `JWT_SECRET_KEY` (clave aleatoria segura)
- `ENCRYPTION_KEY` (clave aleatoria de al menos 32 caracteres)
- `DATABASE_URL` (cadena de conexión de Neon)
- `ALLOWED_HOSTS=tu-backend.onrender.com`
- `CORS_ALLOWED_ORIGINS=https://tu-frontend.vercel.app`
- `CSRF_TRUSTED_ORIGINS=https://tu-frontend.vercel.app,https://tu-backend.onrender.com`

### 3. Frontend en Vercel
1. Importa el repositorio en Vercel seleccionando **Root Directory:** `frontend`.
2. Vercel detectará `Create React App` y aplicará `frontend/vercel.json` (rewrites SPA y encabezado `X-Robots-Tag: noindex, nofollow`).
3. Configura las variables de entorno en Vercel:
   - `REACT_APP_API_URL=https://tu-backend.onrender.com/api`
   - `REACT_APP_DEMO_MODE=true`
   - Opcional: `REACT_APP_WS_URL=wss://tu-backend.onrender.com/ws` (si se omite, se deriva automáticamente de `REACT_APP_API_URL`)

---

## Pruebas Automatizadas

### Backend
```bash
cd backend
# Con SQLite en memoria para verificación rápida sin Postgres local:
# PowerShell:
$env:USE_SQLITE="True"; python manage.py test apps.autenticacion.tests --verbosity=2
```

### Frontend
```bash
cd frontend
npm run build
```
