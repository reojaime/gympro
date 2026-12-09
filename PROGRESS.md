# Estado de GYMPRO (actualizado 2026-12-09)
- Fase 1: diseño de base de datos cerrado.
- Fase 2: correcciones de la segunda revisión implementadas (rama `fase-2`); **faltan pruebas con contraseñas reales y la aprobación del propietario**. Detalle en REVIEW.md.
- Fases 3–6: no iniciadas. No empezar sin aprobación.

## Supabase
Proyecto de pruebas `gympro` (ref `pdxrlickzbayqmjyxjia`, eu-central-1, plan gratuito).
Registro público cerrado, contraseña mínima 12, 2 cuentas, redirect URL `http://localhost:3000/auth/confirm`.
Migración aplicada: `20261209191330_initial_schema`.

## Pendiente para cerrar la fase 2
1. Autorizar y aplicar `20261209200000_start_workout_lock.sql`.
2. Cambiar la contraseña débil de pruebas (en la app).
3. Ejecutar `npm run verify:remote`.
4. Probar la recuperación por correo y decidir el servicio de correo.
5. Crear repositorio privado en GitHub, autorizar y subir.

## Antes de publicar
- Servicio de correo propio y plantilla con `token_hash`.
- Activar y probar «Require current password when updating».
- 2FA en Supabase, GitHub y Vercel.

## Decisiones de diseño
- Pesos siempre en kg; `load_type` distingue carga externa, lastre y asistido.
- Relaciones privadas con claves compuestas `(id, user_id)`.
- Ejercicios en uso se archivan; borrar una rutina conserva el historial.
- Una sesión abierta por usuario; `start_workout()` atómico e idempotente.
- Columna `version` para detectar conflictos (la cola local es de la fase 4).
- Auth solo en servidor, cookies `httpOnly`.
- Fase 3: carga inicial de la biblioteca de ejercicios (la tabla está vacía).
