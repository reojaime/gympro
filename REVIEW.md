# Informe final de la Fase 2

2026-12-09 · rama `fase-2` · GitHub privado `reojaime/gympro` · código de la app en `0e5b6b8` · **pendiente de aprobación del propietario**.

## Requisitos completados
- Next.js, Git, rutas privadas, inicio y cierre de sesión, cambio de contraseña exigiendo la actual.
- Cierre de sesión que borra las cookies aunque Supabase falle; respuestas privadas con `no-store`.
- Base de datos con RLS y claves compuestas. Migraciones aplicadas: `20261209191330_initial_schema`, `20261209194421_start_workout_lock`.
- Registro público cerrado; contraseña mínima 12.
- Recuperación por correo desactivada; se hace por vía administrativa (README). Para reactivarla ya solo admite `amr` = `recovery` reciente (rechaza fechas futuras) y código PKCE.
- Prueba remota limitada a filas creadas por ella, con cuentas vacías y limpieza verificada.
- Respaldo en GitHub privado (`main` y `fase-2`), con `package-lock.json` y sin secretos en el historial.

## Pruebas reales ejecutadas
- `npm run verify:remote` contra Supabase, 17/17: alta pública y contraseña incorrecta rechazadas; ambas cuentas inician y renuevan sesión; 6 inicios simultáneos por cuenta sin errores ni duplicados; aislamiento A↔B (leer, modificar, borrar, crear); anónimo sin acceso; datos temporales eliminados.
- En la app (propietario): acceso, cambio de contraseña y cierre de sesión.
- Recuperación administrativa de contraseña por SQL en la segunda cuenta.
- Repositorio de GitHub: una petición sin sesión devuelve 404.

## Pruebas locales
`npm run check` (lint, tipos, 108/108, build) correcto sobre `0e5b6b8`; `npm test` repetido tras renombrar la migración. `npm audit`: 0 vulnerabilidades (sin cambios de dependencias desde entonces).

## Aplazado hasta antes de publicar
- Envío de correo propio, reactivar y probar la recuperación.
- Opción de Supabase «Require current password when updating».
- 2FA en Supabase, GitHub y Vercel.

## Aplazado a la Fase 6
CSP completa, límites de acceso adicionales, revisión de dependencias.

## Siguiente
Fase 3 (interfaz, biblioteca de ejercicios, rutinas), solo tras la aprobación.
