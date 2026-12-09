# Estado de GYMPRO (actualizado 2026-12-09)
- Fase 1: cerrada.
- Fase 2: aprobada por el propietario el 2026-12-09.
- Fase 3 (rama `fase-3`): programada y con pruebas locales superadas (127/127, build). Migraciones `20261209200740_exercise_library` y `20261209200753_routine_functions` aplicadas en Supabase. Probada con sesión real (detalle en REVIEW.md). Subida a GitHub. **Pendiente:** aprobación del propietario.
- Fases 4–6: pendientes.
- Importar rutinas (JSON y CSV): requisito registrado el 2026-12-09, **sin programar**. Hacer antes de la publicación definitiva, como extensión de rutinas. Hecho: requisito, formato y prompt (`docs/importar-rutinas.md`). Pendiente: lectura y validación, alias de ejercicios (migración nueva), resolución manual, vista previa, guardado transaccional y pruebas.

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
- Biblioteca de 89 ejercicios cargada por migración. Reordenar y duplicar rutinas mediante funciones SQL atómicas.
- Perfil: nombre y modo claro/oscuro. La unidad lb no se ofrece todavía.
