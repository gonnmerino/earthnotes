# my-editor

App de notas estilo Notion para escribir, organizar y editar en colaboración en tiempo real. Cada usuario ve sus notas y las que le compartieron. Incluye exportación a PDF, un asistente de chat con IA, un servidor MCP para conectar otras apps y un panel de administración.

## Funcionalidades

- **Editor enriquecido** con formato, listas, tareas, tablas, citas, código, resaltado y un menú de comandos con `/`.
- **Colaboración en tiempo real**: varias personas editan la misma nota y se ven los cursores con su nombre.
- **Guardado fiel**: el indicador "Guardado" refleja el último estado persistido en la base de datos.
- **Notas fijadas, papelera** con restauración y borrado definitivo.
- **Compartir**: enlaces de invitación con rol Editor o Lector, y enlaces públicos de solo lectura (`/view/...`).
- **Exportar a PDF**: el botón PDF de cada nota la exporta tal cual se ve.
- **Calendario** con eventos.
- **Chat con IA** (Gemini) que puede crear y modificar notas, con límite diario por usuario.
- **Servidor MCP** y tokens de API, para usar las notas desde otros clientes compatibles.
- **Panel de administración** en `/admin`, solo para cuentas con rol admin.

## Tecnologías

**Frontend** (`frontend/`)
- React 19 + Vite 8
- React Router 8
- Tailwind CSS 4, con tema claro y oscuro
- Tiptap 3 (editor) con extensiones de tablas, tareas, resaltado y Markdown
- Yjs y `@hocuspocus/provider` para la colaboración
- `@tiptap/extension-collaboration-caret` para los cursores de los colaboradores
- ESLint 10 con plugins de React Hooks y React Refresh

**Backend** (`backend/`)
- Node.js 22 + NestJS 12, con Express como servidor HTTP
- PostgreSQL con TypeORM (entidades, `synchronize` activado para crear las tablas al arrancar)
- Autenticación con JWT (access token) y refresh token en cookie `httpOnly`
- Validación de entradas con Zod (Standard Schema)
- Colaboración con `@hocuspocus/server` sobre WebSocket, con Yjs y `@tiptap/y-tiptap`
- Conversión de notas entre Yjs y Markdown con `@tiptap/markdown`
- Chat con Gemini (API REST de Google)
- Servidor MCP con `@modelcontextprotocol/sdk`

**Despliegue**
- Dockerfile en cada proyecto: el frontend se construye con Bun y se sirve con Nginx, y el backend corre con Node.

## Requisitos

- Node.js 22 o superior, o [Bun](https://bun.sh)
- PostgreSQL

## Cómo iniciar

### 1. Base de datos

Crear una base vacía, por ejemplo `my_editor`. Las tablas se crean solas al arrancar el backend.

### 2. Backend

```bash
cd backend
npm install
cp .env.example .env
npm run start:dev
```

Variables de `backend/.env`:

| Variable | Descripción |
| --- | --- |
| `PORT` | Puerto de la API (por defecto `3000`) |
| `DATABASE_URL` | Cadena de conexión a PostgreSQL |
| `JWT_SECRET` | Clave para firmar los tokens. Usar un valor largo y aleatorio |
| `FRONTEND_URL` | Origen del frontend, para CORS |
| `COLLAB_PORT` | Puerto del servidor de colaboración (por defecto `1234`) |
| `COOKIE_SECURE` | `true` en producción (HTTPS) |
| `TRUST_PROXY` | Cantidad de proxies delante del backend (`1` con nginx/Caddy). Necesario en producción para que el límite de peticiones use la IP real del cliente |
| `COOKIE_SAME_SITE` | `lax` o `none` según el dominio del frontend |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Servidor SMTP para enviar el código de verificación del registro. Obligatorio en producción; en desarrollo, sin `SMTP_HOST`, el código se imprime en la consola del backend |
| `GEMINI_API_KEY` | Clave de la API de Gemini para el chat |
| `GEMINI_MODEL` | Modelo de Gemini a usar |
| `CHAT_DAILY_LIMIT` | Mensajes de chat permitidos por usuario y día (por defecto `50`) |
| `APP_TIMEZONE` | Zona horaria para los límites diarios y las fechas |

La API queda en `http://localhost:3000/api/v1`. El servidor de colaboración escucha en el puerto `COLLAB_PORT`.

### 3. Frontend

```bash
cd frontend
bun install
cp .env.example .env
bun run dev
```

Variables de `frontend/.env`:

| Variable | Valor en desarrollo |
| --- | --- |
| `VITE_API_URL` | `http://localhost:3000/api/v1` |
| `VITE_HOCUSPOCUS_URL` | `ws://localhost:1234` |
| `VITE_SITE_URL` | vacío en desarrollo; en producción, la URL pública, por ejemplo `https://notas.midominio.com` |

Abrir `http://localhost:5173`, crear una cuenta y empezar a escribir.

### Cuenta de administrador

Para acceder a `/admin`, poner `admin` en la columna `role` de la cuenta directamente en la base de datos.

## Scripts de utilidad

En `backend/scripts/` hay scripts de prueba y datos de ejemplo:

- `seed-notes.mjs`: crea notas de ejemplo.
- `collab-test.mjs`, `chat-test.mjs`, `chat-real-test.mjs`, `mcp-test.mjs`: prueban la colaboración, el chat y el servidor MCP.

## Despliegue

Cada proyecto tiene su `Dockerfile`:

- **Backend:** expone los puertos `3000` (API) y `1234` (colaboración). Configurar las variables de entorno del servidor, con `COOKIE_SECURE=true`.
- **Frontend:** recibe `VITE_API_URL`, `VITE_HOCUSPOCUS_URL` y `VITE_SITE_URL` como argumentos de build, porque Vite las incrusta al compilar. Si cambian, hay que reconstruir la imagen. `nginx.conf` sirve la SPA y el caché de `/assets/`.

### SEO e indexación

El build genera `robots.txt`, `sitemap.xml` y `manifest.webmanifest` (`frontend/seo.js`), y el `<head>` con descripción, canonical, Open Graph, Twitter Cards y datos estructurados. El nombre, la descripción y el idioma salen de `frontend/src/brand.js`.

- Con `VITE_SITE_URL` definida se generan el `sitemap.xml` y las URLs absolutas (canonical, `og:url`, `og:image`). Sin ella se omiten.
- Solo la página de inicio es indexable. `/n/`, `/join/`, `/admin`, `/calendar` y `/view/` llevan `X-Robots-Tag: noindex` desde Nginx, y las rutas privadas además figuran como `Disallow` en `robots.txt`.
- Los íconos y la imagen para redes están en `frontend/public/` (`apple-touch-icon.png`, `icon-*.png`, `og-image.png`). Si cambia el logo en `brand.js`, hay que regenerarlos.

Frontend y backend se despliegan juntos cuando cambian contratos entre ambos.

## Estructura

```
my-editor/
├── frontend/
│   ├── .env                        URL de la API y del servidor de colaboración
│   ├── Dockerfile                  build con Bun y servidor con Nginx
│   ├── nginx.conf
│   └── src/
│       ├── main.jsx                rutas: app, /view (público) y /admin
│       ├── App.jsx                 estado de notas, guardado y navegación
│       ├── PublicNote.jsx          vista pública de una nota compartida
│       ├── index.css               tema, tipografía y estilos de impresión
│       ├── auth/                   sesión del usuario (login, refresh, logout)
│       ├── admin/                  panel de administración
│       ├── components/
│       │   ├── editor/             NoteView, Tiptap, barra flotante, menús "/" y tablas,
│       │   │                       exportar a PDF, compartir y colaborar
│       │   ├── dialogs/            confirmaciones, búsqueda, papelera y configuración
│       │   ├── shell/              barra lateral, Dock y barra superior
│       │   ├── home/               inicio con chat de IA
│       │   ├── calendar/           calendario y panel de eventos
│       │   ├── auth/               login y registro
│       │   └── mcp/                conexiones con apps externas (MCP)
│       ├── ui/                     componentes reutilizables (íconos, Popover, marca)
│       └── utils/                  cliente de API, menús, exportación, colaboración
└── backend/
    ├── .env.example
    ├── Dockerfile
    ├── index.js                    arranque (Babel + src/main)
    ├── scripts/                    datos de ejemplo y pruebas
    └── src/
        ├── main.js                 NestJS, prefijo /api/v1, CORS y cookies
        ├── app.module.js           conexión a PostgreSQL y módulos
        ├── auth/                   registro, login, refresh y guardias
        ├── users/, accounts/       usuarios y cuentas
        ├── notes/                  CRUD de notas, papelera y versiones
        ├── sharing/                enlaces de invitación, miembros y vista pública
        ├── collab/                 servidor Hocuspocus y puente Yjs ↔ Markdown
        ├── chat/                   chat con Gemini y límites de uso
        ├── events/                 eventos del calendario
        ├── mcp/                    servidor MCP y tokens de API
        ├── admin/                  estadísticas y gestión de usuarios
        └── utils/                  cookies y cuentas bloqueadas
```
