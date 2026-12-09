# Informe para revisión independiente

## Fase / tarea
Fase 2 (infraestructura y autenticación): correcciones tras la segunda revisión. 2026-12-09. **Fase no cerrada:** ver «Pendiente».

## Rama y commit
`fase-2`, código en `31c5d6e`; los commits posteriores son solo documentación. Sin repositorio remoto todavía.

## Cambios de código en esta ronda

| Punto pedido | Solución | Archivos |
|---|---|---|
| Errores de `signOut()` y fallos de conexión | Ruta `POST /auth/logout` con comprobación de origen. Borra las cookies `sb-*` aunque Supabase falle o lance excepción, y avisa si no pudo revocar en servidor. El proxy no intenta renovar la sesión en esa ruta | `src/app/auth/logout/route.ts`, `src/lib/same-origin.ts`, `src/proxy.ts` |
| Caché de respuestas privadas | El proxy pone `Cache-Control: private, no-store` en todas sus respuestas, incluidas redirecciones | `src/proxy.ts` |
| Consumo automático de enlaces | `/auth/confirm` por GET solo muestra un botón; el código se canjea por POST. `Referrer-Policy: no-referrer` | `src/app/auth/confirm/page.tsx`, `next.config.ts` |
| Recuperación frente a cambio | `/nueva-contrasena` exige un token cuyo `amr` indique enlace de correo en los últimos 15 min y al terminar cierra todas las sesiones. `/cambiar-contrasena` exige la contraseña actual | `src/features/auth/{actions,session,recovery}.ts`, `src/app/(privado)/*` |
| Concurrencia de `start_workout()` | Bloqueo `pg_advisory_xact_lock` por usuario antes de comprobar si la sesión existe | `supabase/migrations/20261209200000_start_workout_lock.sql` |
| Duplicados | Lo anterior, más las restricciones únicas ya existentes y botones deshabilitados durante el envío | — |

## Migraciones
- Aplicada en remoto (comprobado con el historial): solo `20261209191330_initial_schema`.
- Esquema remoto comparado con el archivo local mediante `supabase/schema-fingerprint.sql`: idénticos en columnas (108), restricciones (91), índices (36), políticas (11), permisos (33), funciones (4), triggers (10) y RLS (10).
- Desajuste resuelto renombrando el archivo local. No se modificó el historial remoto.
- `20261209200000_start_workout_lock.sql`: **no aplicada**, pendiente de autorización. Tras aplicarla, renombrar el archivo a la versión que asigne Supabase.

## Pruebas locales (sobre `31c5d6e`)

| Comando | Resultado |
|---|---|
| `npm run lint` | Correcto |
| `npm run typecheck` | Correcto |
| `npm test` | 105/105 (incluye ambas migraciones en PGlite) |
| `npm run build` | Correcto |
| `npm audit` | 0 vulnerabilidades |

Con el servidor local: cierre de sesión desde otro origen → 403; desde la app → 303 a `/login` y cookie borrada; `GET /auth/confirm` con token falso → 200 con botón, sin canjearlo.

PGlite usa una sola conexión: **la concurrencia no se prueba en local**.

## Pruebas contra Supabase real

| Comprobación | Resultado |
|---|---|
| Contraseña mínima | Restaurada a 12 (verificada al recargar el panel) |
| Alta pública (`/auth/v1/otp` con `create_user`) | Rechazada: 422 `signup_disabled`. Ningún usuario creado |
| Cuentas existentes | 2 |
| Analizador de seguridad, RLS, 401 sin sesión | Correctos (antes de esta ronda) |
| Inicio, persistencia y cierre de sesión | Correctos (antes de esta ronda, con el cierre anterior) |

## Pendiente (no ejecutado)

| Qué | Motivo |
|---|---|
| Aplicar la migración de concurrencia | Requiere autorización |
| `npm run verify:remote`: alta con contraseña, credenciales incorrectas, renovación de sesión por API, aislamiento A/B en ambos sentidos, 6 inicios simultáneos | Requiere que el propietario escriba las contraseñas. El script solo se ha comprobado sintácticamente |
| Sustituir la contraseña débil de pruebas | La cambia el propietario en `/cambiar-contrasena` |
| Inicio, cambio de contraseña y cierre de sesión en la app con el código nuevo | Requiere contraseña |
| Recuperación por correo de extremo a extremo (incluido el valor real de `amr`) | Requiere abrir el correo |
| Renovación de sesión en la app tras caducar el token (1 h) | No ejecutada |
| Subida a GitHub | Requiere repositorio privado y autorización |

## Correo de recuperación
El servicio incluido en Supabase **solo envía a miembros de la organización** y con un límite bajo por hora (documentación oficial, «Send emails with custom SMTP»). La cuenta del propietario puede recibirlo; una segunda cuenta ajena a la organización, no. Alternativas sin coste:
1. SMTP de una cuenta Gmail con contraseña de aplicación (recomendada para dos usuarios).
2. Añadir a la segunda persona como miembro de la organización (le da acceso al panel).
3. Sin correo: el propietario restablece la cuenta desde el panel.

## Aplazado, con motivo y plazo

| Asunto | Por qué puede esperar | Cuándo |
|---|---|---|
| Plantilla de correo con `token_hash` | Con la plantilla por defecto, un escáner aún puede gastar el enlace en el servidor de Supabase. Afecta a la disponibilidad (hay que pedir otro), no da acceso. La app ya admite `token_hash` | Al configurar SMTP |
| Opción «Require current password when updating» de Supabase | La app ya exige la contraseña actual; la opción cubriría llamadas directas a la API con un token robado (las cookies son `httpOnly`). Hay que comprobar que no bloquee la recuperación | Tras probar la recuperación; antes de publicar |
| Límite de intentos propio | Registro cerrado, dos usuarios y límites de Supabase | Fase 6 |
| CSP completa | Sin contenido de terceros ni HTML de usuario | Fase 6 |

## Archivos para revisar
- `revision-fase-2.diff`: todos los cambios desde `main`, sin `package-lock.json`.
- `package-lock.json`: en la raíz del proyecto, adjuntar aparte.

## Siguiente tarea
Completar los pendientes. **No iniciar la Fase 3 sin aprobación del propietario.**
