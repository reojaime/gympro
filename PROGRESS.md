# Estado de GYMPRO (actualizado 2026-12-09)
- Fase 1: diseño de base de datos cerrado e implementado como migración versionada.
- Fase 2: **código local terminado, pendiente de verificación contra Supabase real y de aprobación del propietario.**
  - Hecho: Git (rama `fase-2`), Next.js, migración con RLS, pruebas de aislamiento, login, recuperación, cambio de contraseña, cierre de sesión, rutas privadas, README.
  - Pendiente (requiere al propietario): crear/configurar el proyecto Supabase, aplicar la migración, cerrar el registro, crear las dos cuentas y seguir la lista de comprobación del README.
  - Pendiente (requiere autorización): repositorio privado en GitHub y preparación del proyecto en Vercel. Nada remoto se ha tocado.
- Fases 3–6: no iniciadas. No empezar sin aprobación.

## Decisiones de diseño
- Pesos siempre en kg; `load_type` distingue carga externa, peso corporal (lastre) y asistido (ayuda).
- Relaciones privadas con claves compuestas `(id, user_id)`.
- `ON DELETE NO ACTION` en ejercicios en uso (se archivan); borrar una rutina solo la desvincula del historial.
- Una sesión abierta por usuario (índice único). Inicio atómico e idempotente con `start_workout()`.
- Columna `version` en sesiones, ejercicios de sesión y series para detectar conflictos (la cola local es de la fase 4).
- Sesión de Auth en cookies `httpOnly`, gestionada solo en servidor.
- Para la fase 3: carga inicial de la biblioteca de ejercicios (la tabla existe y está vacía).
- Para fases posteriores: pantallas de borrado de cuenta y exportación (el borrado en cascada ya está probado en la base de datos).
