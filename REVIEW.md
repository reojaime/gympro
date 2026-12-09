# Revisión de la Fase 2

2026-12-09 · rama `fase-2` · código de la app en `0e5b6b8` · **fase no cerrada** (ver «Falta para cerrar»).

## Requisitos completados
- Next.js, Git, rutas privadas, inicio y cierre de sesión, cambio de contraseña con la actual.
- Base de datos con RLS y claves compuestas; migración inicial aplicada y esquema remoto idéntico al local.
- Cierre de sesión que borra las cookies aunque Supabase falle; respuestas privadas con `no-store`.
- Registro público cerrado; contraseña mínima 12.
- **Recuperación por correo desactivada** (`EMAIL_RECOVERY_ENABLED = false`, comprobado también en las acciones de servidor). Se sustituye por recuperación administrativa (README).
- Preparada para reactivar: solo método `amr` = `recovery`, rechaza fechas futuras (tolerancia 30 s) y solo canjea `code` PKCE, que exige el navegador que lo pidió. Se eliminó `token_hash`, que permitía iniciar la sesión de otra cuenta con un enlace ajeno.
- `verify-remote.mjs` corregido: antes modificaba y borraba por `user_id` (habría destruido datos reales si RLS fallase); ahora solo por id de filas propias de la prueba, exige cuentas vacías y verifica la limpieza.

## Pruebas locales (sobre `0e5b6b8`)
`npm run check` (lint, tipos, 108/108 pruebas, build): correcto. `npm audit` no se repitió; sin cambios de dependencias desde el último (0 vulnerabilidades).
Servidor local: `/auth/confirm?code=…` redirige al login, `/recuperar` no muestra formulario.
Historial de Git sin claves ni contraseñas; solo `.env.example` versionado.

## Pruebas reales ejecutadas (Supabase)
- Migraciones aplicadas: `20261209191330_initial_schema` y `20261209194421_start_workout_lock` (autorizada por el propietario). Función remota idéntica a la local; `anon` no puede ejecutarla. Cuentas: 2, sin datos.
- `npm run verify:remote` (ejecutado por el propietario, 17/17 OK): alta pública y contraseña incorrecta rechazadas; ambas cuentas inician y renuevan sesión; 6 `start_workout` simultáneos por cuenta sin errores ni duplicados; A↔B no pueden leer, modificar, borrar ni crear datos ajenos; anónimo sin acceso; datos temporales eliminados (0 filas).
- La contraseña de la segunda cuenta se restableció con el procedimiento administrativo (SQL) y funcionó.
- Alta pública sin contraseña: rechazada (422 `signup_disabled`).
- Analizador de seguridad sin avisos; 401 sin sesión.
- Inicio, persistencia y cierre de sesión (con el código anterior de cierre).

## Falta para cerrar
1. Confirmar que la cuenta del propietario ya no usa la contraseña débil.
2. Inicio, cambio de contraseña y cierre de sesión en la app con el código actual.
3. Subida a GitHub privado (requiere autorización).

## Aplazado hasta antes de publicar
- Envío de correo propio, reactivar y probar la recuperación.
- Opción de Supabase «Require current password when updating».
- 2FA en Supabase, GitHub y Vercel.

## Aplazado a la Fase 6
- CSP completa.
- Límites de intentos de acceso adicionales.
- Revisión de dependencias.
