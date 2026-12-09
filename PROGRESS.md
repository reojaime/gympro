# Estado de GYMPRO (actualizado 2026-12-09)
- Fase 1: cerrada.
- Fase 2: aprobación técnica condicionada (tercera revisión). `npm run verify:remote` superado (17/17). Probado en la app el acceso, cambio de contraseña y cierre. Pendiente: GitHub. Detalle en REVIEW.md.
- Fase 3 (interfaz, biblioteca de ejercicios, rutinas): no iniciada; esperar aprobación del propietario.
- Fases 4–6: pendientes.

## Supabase
Proyecto de pruebas `gympro` (ref `pdxrlickzbayqmjyxjia`, eu-central-1, gratuito). Registro cerrado, contraseña mínima 12, 2 cuentas.
Aplicadas: `20261209191330_initial_schema`, `20261209194421_start_workout_lock`. No añadir a la segunda persona como miembro de la organización.

## Antes de publicar
- Envío de correo propio; poner `EMAIL_RECOVERY_ENABLED = true` y probar la recuperación (comprobar que el token trae `amr` = `recovery`).
- Activar y probar «Require current password when updating».
- 2FA en Supabase, GitHub y Vercel.

## Fase 6
CSP completa, límites de acceso adicionales, revisión de dependencias.

## Decisiones de diseño
- Pesos en kg; `load_type` distingue carga externa, lastre y asistido.
- Claves compuestas `(id, user_id)`. Ejercicios en uso se archivan; borrar una rutina conserva el historial.
- Una sesión abierta por usuario; `start_workout()` atómico e idempotente. Columna `version` para conflictos.
- Auth solo en servidor, cookies `httpOnly`.
- Fase 3: carga inicial de la biblioteca de ejercicios (tabla vacía).
