# Informe para revisión independiente

## Fase / tarea
Fase 2: infraestructura base y autenticación (incluye el cierre del diseño de base de datos de la fase 1). Fecha: 2026-12-09.

## Actualización: verificación contra Supabase real (2026-12-09)
**Esta sección prevalece** sobre las filas «no aplicada» / «no probado» y los pasos pendientes de más abajo, escritos antes de conectar Supabase.

Proyecto de pruebas `gympro`, eu-central-1, plan gratuito, PostgreSQL 17. Creado y configurado con autorización del propietario.

| Comprobación | Resultado |
|---|---|
| Migración `initial_schema` aplicada | Correcta |
| Analizador de seguridad de Supabase | Sin avisos |
| RLS en las 10 tablas; `anon` sin permisos de tabla | Confirmado por consulta SQL |
| API REST sin sesión (`routines`, `profiles`, `exercises`) | 401 |
| Registro público | Desactivado; `/auth/v1/settings` devuelve `disable_signup: true`. No se intentó un alta real |
| Proveedores activos | Solo correo; accesos anónimos desactivados |
| Redirect URL `http://localhost:3000/auth/confirm` | Configurada |
| Alta de la primera cuenta desde el panel | 1 usuario confirmado y perfil creado por el trigger |
| Inicio de sesión desde la app local | Correcto (lo hizo el propietario) |
| Sesión tras recargar `/inicio` | Se mantiene |
| Cierre de sesión | Redirige a `/login`; `auth.sessions` queda en 0 |
| `/inicio` tras cerrar sesión | Redirige a `/login` |

Sigue **sin probar**: segunda cuenta y aislamiento A/B a través de la API real, contraseña incorrecta, recuperación y entrega de correo, cambio de contraseña, renovación de sesión tras caducar.

**Riesgo nuevo:** a petición del propietario, la longitud mínima de contraseña en Supabase es **6** solo durante las pruebas (la app exige 12 al cambiarla) y la cuenta de pruebas usa una contraseña débil. Antes de publicar: volver a 12 y cambiar las contraseñas.

La versión de la migración registrada en Supabase no coincide con la del nombre del archivo local; ajustar antes de usar `supabase db push`.

## Rama y hash de commit
Rama `fase-2`. Código revisado: `46609c7`. Este informe se añade en un commit posterior que solo contiene documentación. Base: `main` (`cbcac76`, documentación inicial). No hay repositorio remoto.

## Alcance realizado y criterios de aceptación

| Criterio | Estado | Evidencia |
|---|---|---|
| Repositorio Git y proyecto Next.js local | Hecho | `npm run build` correcto |
| Migración versionada | Hecho, **no aplicada en Supabase** | Se ejecuta en PGlite |
| RLS y aislamiento A / B / anónimo | Probado en PGlite | `supabase/tests/database.test.ts` |
| Claves compuestas, borrado de cuenta sin huérfanos, historial intacto | Probado en PGlite | ídem |
| Login, recuperación, cambio de contraseña, cierre de sesión | Código escrito, **no probado contra Auth real** | — |
| Rutas privadas sin sesión | Probado (unitario y servidor local) | `tests/auth.test.ts` |
| Registro público cerrado en el proveedor | **Pendiente** (configuración manual) | README, pasos 3 y 6 |
| Vercel preparado | **No realizado** | Sin cambios remotos |

No se ha implementado nada de fases 3–6 en la interfaz.

## Archivos creados/modificados
- Base de datos: `supabase/migrations/20261209000001_initial_schema.sql`, `supabase/tests/supabase-stub.sql`, `supabase/tests/database.test.ts`.
- Autenticación: `src/proxy.ts`, `src/lib/{env,routes}.ts`, `src/lib/supabase/{cookies,server}.ts`, `src/features/auth/*`, `src/app/auth/confirm/route.ts`.
- Interfaz: `src/app/{layout,page}.tsx`, `src/app/globals.css`, `src/app/login`, `src/app/recuperar`, `src/app/(privado)/*`, `src/components/form.tsx`.
- Pruebas: `tests/auth.test.ts`.
- Configuración: `package.json`, `package-lock.json`, `tsconfig.json`, `next.config.ts`, `eslint.config.mjs`, `vitest.config.ts`, `postcss.config.mjs`, `.env.example`, `.gitignore`, `.gitattributes`.
- Documentación: `README.md`, `PROGRESS.md`, `REVIEW.md`.

## Decisiones y desviaciones del diseño
- **Versiones:** Next 16.5.1, React 19.3.1, Supabase JS 2.120.0, `@supabase/ssr` 0.12.7, Zod 4.6.7, Tailwind 4.3.5, Vitest 5.1.2. TypeScript **6.0.3** y ESLint **9.39.5** en lugar de las últimas (7 y 10) por incompatibilidad con `eslint-config-next` y sus plugins. npm avisa de que ESLint 9 ya no tiene soporte.
- **No instalados todavía:** shadcn/ui, Recharts, Lucide (no hacen falta en esta fase).
- **Pruebas con PGlite en vez de pgTAP/Supabase CLI:** el equipo no tiene Docker. `supabase-stub.sql` imita roles, `auth.users`, `auth.uid()` y los permisos por defecto.
- **Peso:** siempre en kg; `load_type` = `external` / `bodyweight` (lastre) / `assisted` (ayuda).
- **Borrados:** claves compuestas `(id, user_id)`; `NO ACTION` para ejercicios en uso (permite la cascada al borrar la cuenta); borrar una rutina pone `routine_id` a null en el historial.
- **Sesiones:** índice único para una sesión abierta; `start_workout()` (`SECURITY INVOKER`) crea la copia histórica de forma atómica e idempotente; columna `version` para control de conflictos.
- Único `SECURITY DEFINER`: `private.handle_new_user()`, con `search_path` vacío.
- **Auth:** solo en servidor, cookies `httpOnly`, `SameSite=Lax`, `Secure` en producción. La app no usa clave `service_role` y rechaza una clave secreta en la variable pública. Contraseña mínima 12. Cerrar sesión afecta a este dispositivo; cambiar la contraseña cierra los demás.
- Next.js generaba `AGENTS.md` con instrucciones para asistentes de IA; se ha desactivado (`agentRules` y `experimental.agentUpgrade` en `next.config.ts`).

## Comandos ejecutados y resultados reales
Entorno: Windows 11, Node 24.15.0, npm 11.12.1, Git 2.56.1. Sin Docker.

| Comando | Resultado sobre `46609c7` |
|---|---|
| `npm install` (al inicio) | Correcto; aviso de ESLint 9 obsoleto |
| `npm audit` (sobre `abebd13`, mismas dependencias) | 0 vulnerabilidades |
| `npm run lint` | Correcto |
| `npm run typecheck` | Correcto |
| `npm test` | 2 archivos, **95/95 pruebas correctas** |
| `npm run build` | Correcto; `/inicio`, `/actualizar-contrasena`, `/login`, `/auth/confirm` dinámicas |

Comprobación manual con `npm run dev` **sin Supabase configurado**:
- `/`, `/inicio`, `/actualizar-contrasena` → 307 a `/login`.
- `/login` y `/recuperar` → 200; pantalla de login revisada en tamaño móvil; sin errores de consola.
- `/auth/confirm` con token falso y `next=https://example.com` → 307 a `/login?error=enlace` (sin redirección externa). Al no haber Supabase, esto no prueba la verificación del token.
- Cabeceras `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy` y CSP presentes; sin `X-Powered-By`.

Error encontrado y corregido durante el trabajo: las páginas privadas se prerrenderizaban como estáticas al compilar sin variables de entorno; se forzó renderizado dinámico en `src/app/(privado)/layout.tsx`.

## Pruebas que no se ejecutaron y motivo
No hay proyecto Supabase conectado (requiere autorización y pasos del propietario):
- Aplicación de la migración en Supabase real.
- Login correcto e incorrecto, cierre de sesión, renovación de sesión, recuperación y entrega de correo.
- Rechazo real del registro público.
- Pruebas A/B/anónimo a través de la API de Supabase.
- Que una cuenta no vea contenido cacheado de otra tras cambiar de sesión.

Además: sin pruebas automáticas de las acciones de servidor ni pruebas de navegador de extremo a extremo; sin pruebas en dispositivos reales.

## Riesgos y errores pendientes
1. PGlite no es Supabase: puede haber diferencias de versión de PostgreSQL, permisos por defecto o propietario de `auth.users` (el trigger de perfil debe comprobarse en real).
2. El correo integrado de Supabase tiene límites estrictos y puede no entregar a direcciones ajenas al equipo; quizá haga falta SMTP propio. Sin verificar.
3. El enlace de recuperación con flujo PKCE solo funciona en el navegador que lo pidió. El soporte de `token_hash` requiere cambiar la plantilla de correo.
4. `/auth/confirm` consume el token con un GET: un escáner de correo podría gastarlo antes que el usuario. Con `token_hash`, alguien podría además enviar un enlace que inicie sesión en su propia cuenta.
5. Los límites de intentos de Supabase se aplican a la IP del servidor, no a la de cada usuario; no hay límite propio en la app.
6. La CSP es parcial (no restringe scripts). Revisar en fase 6.
7. `proxy.ts` valida el token con `getClaims()`; una sesión revocada se detecta en las páginas (`getUser()`) y, en la API de datos, el token sigue valiendo hasta caducar.
8. Cambiar la contraseña no pide la contraseña actual. Valorar activar en Supabase la opción de cambio seguro.
9. La base de datos no impide que un usuario edite sus propias copias históricas (es intencionado: se pueden corregir series).

## Configuración manual o acciones externas necesarias
Seguir README.md, «Conectar con Supabase»: crear proyecto en Frankfurt, ejecutar la migración, cerrar el registro, configurar URLs, crear dos usuarios, crear `.env.local` y completar la lista de comprobación. Activar 2FA en las cuentas de Supabase, GitHub y Vercel.

## Siguiente tarea propuesta
Verificar la fase 2 contra un proyecto Supabase de pruebas y corregir lo que aparezca. Después, con autorización: repositorio privado en GitHub y proyecto en Vercel (sin publicar). **No iniciar la fase 3 sin aprobación del propietario.**

## Cómo compartir el código con el revisor
El archivo `revision-fase-2.diff` (no versionado) contiene todos los cambios salvo `package-lock.json`. Adjuntarlo junto a este informe.
