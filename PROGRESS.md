# Estado de GYMPRO (actualizado 2026-12-09)
- Fase 1: diseño de base de datos cerrado e implementado como migración versionada.
- Fase 2: **código local terminado, pendiente de verificación contra Supabase real y de aprobación del propietario.**
  - Hecho: Git (rama `fase-2`), Next.js, migración con RLS, pruebas de aislamiento, login, recuperación, cambio de contraseña, cierre de sesión, rutas privadas, README.
  - Hecho en Supabase (autorizado por el propietario): proyecto de pruebas `gympro` (ref `pdxrlickzbayqmjyxjia`, eu-central-1, plan gratuito) y migración `initial_schema` aplicada. Comprobado: sin avisos del analizador de seguridad, RLS en las 10 tablas, 401 sin sesión. No volver a ejecutar la migración (README paso 1 y 2 ya hechos; `.env.local` creado).
  - Nota: la versión registrada en Supabase no coincide con la fecha del nombre del archivo local; ajustarlo antes de usar `supabase db push`.
  - Verificado contra Supabase real: registro cerrado, URLs configuradas, primera cuenta creada, inicio y cierre de sesión (detalle en REVIEW.md).
  - Pendiente: segunda cuenta (pareja), prueba de aislamiento entre ambas, recuperación de contraseña por correo.
  - Pendiente (requiere autorización): repositorio privado en GitHub y preparación del proyecto en Vercel.
- Fases 3–6: no iniciadas. No empezar sin aprobación.

## Antes de publicar (obligatorio)
- Supabase tiene la contraseña mínima en **6 caracteres** (pedido por el propietario solo para pruebas, 2026-12-09). Volver a **12** y cambiar las contraseñas de prueba antes de publicar o cargar datos reales.
- Registro público: cerrado (verificado 2026-12-09). Redirect URL `http://localhost:3000/auth/confirm` configurada.

## Decisiones de diseño
- Pesos siempre en kg; `load_type` distingue carga externa, peso corporal (lastre) y asistido (ayuda).
- Relaciones privadas con claves compuestas `(id, user_id)`.
- `ON DELETE NO ACTION` en ejercicios en uso (se archivan); borrar una rutina solo la desvincula del historial.
- Una sesión abierta por usuario (índice único). Inicio atómico e idempotente con `start_workout()`.
- Columna `version` en sesiones, ejercicios de sesión y series para detectar conflictos (la cola local es de la fase 4).
- Sesión de Auth en cookies `httpOnly`, gestionada solo en servidor.
- Para la fase 3: carga inicial de la biblioteca de ejercicios (la tabla existe y está vacía).
- Para fases posteriores: pantallas de borrado de cuenta y exportación (el borrado en cascada ya está probado en la base de datos).
