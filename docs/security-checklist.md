# Seguridad y Auth — Checklist de producción y escalado (OAuth)

Guía de referencia para no olvidar nada al lanzar **Glød** (`glod.manageopy.com`) ni al activar **Google OAuth** (u otros proveedores) más adelante.

---

## 1. Qué ya está hecho en el código

- **Headers HTTP y CSP** (`src/lib/security-headers.ts` + `next.config.ts`):
  - `poweredByHeader: false`
  - `Content-Security-Policy` lista para Next.js 16 (`cacheComponents`), Supabase (HTTP/WS/Storage), PWA (`sw.js`), avatares de Google (`*.googleusercontent.com`), Sentry y Cloudflare Turnstile (`challenges.cloudflare.com`).
  - `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `Cross-Origin-Opener-Policy: same-origin-allow-popups`, y `Strict-Transport-Security` + `upgrade-insecure-requests` solo en producción.
- **Callback de autenticación** (`src/app/auth/callback/route.ts`):
  - Valida origen de redirección contra `NEXT_PUBLIC_SITE_URL` en producción (anti *Host header injection*).
  - Valida `type` de OTP contra lista permitida y responde con `Cache-Control: no-store`.
  - Separa errores de OAuth (`?error=oauth` / `?error=auth` → `/ingresar`) de errores de recuperación de clave (`/recuperar-clave?error=enlace`).
  - Enruta usuarios nuevos de OAuth sin negocio directo a `/empezar/negocio` y a existentes directo a su sucursal.
- **Anti open-redirect y límites** (`src/modules/core/tenants/roles.ts`, `auth-actions.ts`, `onboarding-actions.ts`, `account-actions.ts`):
  - `safeNext()` bloquea URLs externas, backslashes, caracteres de control y loops a `/auth/callback`.
  - Tope de 128 caracteres en contraseñas y manejo de rate limits / `captcha_failed`.
  - `create_organization` (SQL) limita a 5 negocios propios por usuario.
  - `signInWithOAuth("google", next)` ya existe en `auth-actions.ts` y verifica que la URL devuelta pertenezca al origen de Supabase.
  - `/cuenta` soporta usuarios sin contraseña inicial (`hasPassword` / `setInitialPassword`) sin debilitar el cambio de clave de usuarios con correo y contraseña.
- **Tests unitarios:** `src/lib/security-headers.test.ts`, `src/modules/core/tenants/roles.test.ts`, `src/app/auth/callback/route.test.ts`.

---

## 2. Checklist obligatorio antes de salir a producción

### Supabase Auth
- [ ] **URL Configuration**:
  - **Site URL:** `https://glod.manageopy.com`
  - **Redirect URLs:** acotar a `https://glod.manageopy.com/auth/callback` (evitar wildcards `/**` innecesarios).
- [ ] **Confirm email:** activar en producción (Authentication → Providers → Email).
- [ ] **SMTP propio** (Resend, Postmark o SendGrid) con dominio `manageopy.com` verificado (**SPF, DKIM y DMARC**).
- [ ] **Plantillas de correo:** copiar las plantillas en español de `supabase/templates/` en Authentication → Emails.
- [ ] **Rate Limits:** revisar límites de login, signup y envío de correos en Authentication → Rate Limits.

### Protección anti-bots (Cloudflare Turnstile)
- [ ] Crear un sitio en Cloudflare Turnstile para `glod.manageopy.com` (modo *Managed* o *Invisible*).
- [ ] Cargar la **Secret Key** en Supabase → Authentication → Attack Protection (Bot & Abuse Protection).
- [ ] Agregar `NEXT_PUBLIC_TURNSTILE_SITE_KEY` en Vercel y renderizar el widget en `/empezar`, `/ingresar` y `/recuperar-clave` (el backend ya lee `cf-turnstile-response` automáticamente y la CSP ya permite `challenges.cloudflare.com`).

### Vercel y operación
- [ ] Verificar variables de entorno en Vercel: `NEXT_PUBLIC_SITE_URL=https://glod.manageopy.com`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`.
- [ ] Completar `src/config/billing.ts` con datos bancarios, RUC y WhatsApp reales.
- [ ] Crear el primer administrador de backoffice: `insert into platform_admins (user_id) values ('<uuid>');`.
- [ ] Correr `pnpm build` localmente con conexión a internet antes del deploy (para verificar descarga de fuentes y compilación de producción).
- [ ] Después de desplegar, abrir DevTools → Network → `/` y `/ingresar` y confirmar que llegan los headers `Content-Security-Policy`, `Strict-Transport-Security`, `X-Frame-Options: DENY` y `Cross-Origin-Opener-Policy`, y que no hay errores de CSP en consola (incluyendo QR, TV, avatares y PWA).

---

## 3. Cómo activar Google OAuth (y otros proveedores después)

Cuando quieras habilitar "Continuar con Google":

1. **Google Cloud Console**
   - [ ] Configurar **OAuth consent screen** (nombre "Glød", dominio autorizado `manageopy.com`, links de privacidad y términos).
   - [ ] Crear credenciales **OAuth 2.0 Client ID** (tipo *Web application*):
     - Authorized JavaScript origins: `https://glod.manageopy.com`
     - Authorized redirect URI: `https://<TU-PROYECTO>.supabase.co/auth/v1/callback`
2. **Supabase Dashboard**
   - [ ] Ir a Authentication → Providers → **Google**, activar y pegar Client ID + Client Secret.
   - [ ] Confirmar que `https://glod.manageopy.com/auth/callback` está en Redirect URLs.
3. **Frontend de Glød**
   - [ ] Agregar el botón **"Continuar con Google"** en `src/modules/core/tenants/components/login-form.tsx` y `src/modules/core/tenants/components/onboarding-forms.tsx` llamando a `signInWithOAuth("google", next)`.
   - [ ] Para sumar más proveedores después (ej. Apple), agregar el proveedor al arreglo `OAUTH_PROVIDERS` en `src/modules/core/tenants/auth-actions.ts`.
4. **Pruebas obligatorias al activarlo**
   - [ ] Usuario **nuevo** con Google → entra directo a `/empezar/negocio` y puede crear su barbería.
   - [ ] Usuario **existente** con 1 sucursal → entra directo a su pantalla (`/panel`, `/mostrador` o `/mi-fila`).
   - [ ] Usuario cancela el popup/consentimiento de Google → vuelve a `/ingresar?error=oauth` con mensaje claro en español.
   - [ ] Usuario creado con Google entra a `/cuenta` → ve **"Crear contraseña"** (sin pedir clave actual) y luego de crearla pasa a ver **"Cambiar contraseña"**.
   - [ ] Invitación a un correo existente/nuevo con Google → respetar flujo `/invitacion/[token]`.

---

## 4. Nota sobre dominio (`glod.manageopy.com` vs `app.glod.manageopy.com`)

- Hoy **no hace falta** separar `app.glod.manageopy.com`: `glod.manageopy.com` ya está aislado de `www.manageopy.com` y todo corre en el mismo Next.js sin scripts de terceros invasivos.
- **Cuándo sí separarlo en el futuro:** solo si alguna vez decidís cargar scripts pesados de terceros en la landing (Meta Pixel, TikTok Pixel, GTM, chat widgets externos) o mover la landing a un CMS externo (Webflow/WordPress). En ese escenario, dejar la landing comercial en `www.manageopy.com/glod` (o `glod.manageopy.com`) y la app en `app.glod.manageopy.com` aislaría las cookies de sesión.
