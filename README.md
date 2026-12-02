# Dashboard Empresarial — Frontend Web

Aplicación web corporativa multiempresa construida con **Next.js 16.4 (App Router + salida `standalone`)**, **React 19.3**, **Tailwind CSS 4** y **TypeScript 5** (Ecosistema Sulotec · Informa Perú).

## Rutas principales

- `/`: inicio de sesión unificado con redirección automática por rol (`ADMIN` → `/admin/empresas`, `CLIENT` → `/cliente/periodos`).
- `/admin/empresas`: alta y listado de empresas clientes con aprovisionamiento automático de dashboard.
- `/admin/empresas/[id]/periodos`: publicación segura de vínculos/iframes de Power BI (con extracción limpia del `src`) y registro opcional de periodos `AAAAMM` con enlace de descarga MEGA.
- `/admin/usuarios`: gestión de usuarios, generador criptográfico de contraseñas (`CampoClave`, Web Crypto API 16 caracteres), cambio de clave, activación/desactivación y baja protegida.
- `/admin/reportes`: supervisión y previsualización multiempresa de tableros.
- `/cliente/periodos` y `/cliente/mis-dashboards`: portal cliente con visor Power BI 16:9 adaptativo (`VisorReporte`), pantalla completa multiplataforma, descarga directa desde MEGA (`BotonDescarga`) y franja de estado de licencia (`FranjaLicencia`).

## Controles de seguridad en el cliente

- Cabeceras HTTP de seguridad en `next.config.ts` (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security`, `poweredByHeader: false`).
- Cliente HTTP Axios (`src/shared/lib/httpClient.ts`) con `timeout: 15000` e interceptor global HTTP 401 que limpia la sesión y redirige al login.
- Sanitización de enlaces Power BI / MEGA en `src/modules/dashboards/lib/enlaces.ts` sin renderizado de HTML crudo.

## Variables de entorno

```bash
NEXT_PUBLIC_API_URL=http://localhost:3100
```

> En despliegue Docker (`Dockerfile`), `NEXT_PUBLIC_API_URL` se pasa como `--build-arg` porque Next.js la incrusta en tiempo de compilación.

## Comandos principales

```bash
# Instalar dependencias
npm ci

# Desarrollo
npm run dev

# Linter, chequeo de tipos y compilación de producción
npm run lint
npx tsc --noEmit
npm run build
```
