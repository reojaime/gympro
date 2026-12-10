# Arquitectura — propuesta aprobada en dirección, pendiente de validación técnica
Next.js App Router + TypeScript + Tailwind CSS + shadcn/ui (si aporta valor), Zod y Lucide (los gráficos son SVG propio; Recharts no se ha necesitado). Supabase PostgreSQL/Auth con cliente SSR compatible; GitHub privado; Vercel; PWA. No microservicios ni Redux por defecto. Verificar versiones estables y Node LTS compatible antes de instalar. Región Supabase Frankfurt (eu-central-1) y funciones Vercel Frankfurt (fra1), verificando opciones actuales y residencia de servicios auxiliares. No equivale por sí solo a cumplir RGPD.

## Modelo inicial
- profiles (id = auth.users.id, nombre, unidades, fechas)
- exercises (biblioteca general de solo lectura para usuarios)
- custom_exercises (user_id, nombre, músculos, equipamiento, is_archived, fechas)
- exercise_favorites (referencia a ejercicio general O personalizado)
- routines, routine_days, routine_exercises (propietario, posiciones, objetivos, descanso, notas)
- workout_sessions (estado, tiempos, rutina opcional, nombre histórico, pausas, notas)
- session_exercises (referencia a ejercicio, snapshots de nombre/músculos/objetivos, posición, descanso, notas)
- workout_sets (UUID estable, propietario, ejercicio de sesión, posición, peso normalizado kg, repeticiones, RIR/RPE, completada, timestamps)
No crear tablas de pagos, roles comerciales o nutrición aún. Si se requiere configuración privada de altas/roles, justificar el mínimo y denegar acceso al cliente. El registro cerrado se aplica en Auth, no solo en UI.

## Correcciones imprescindibles a la propuesta SQL anterior
- Claves foráneas compuestas (id,user_id) en relaciones privadas para impedir padres ajenos incluso con un user_id propio. Referencia general/personal mutuamente exclusiva. Índices para relaciones, historial y consulta por ejercicio. Triggers updated_at y alta de perfil seguros. No confiar solo en RLS para integridad.
- Definir límites de datos, unidades de carga, repeticiones completadas válidas y consistencia temporal de sesión; decidir semántica de peso corporal/asistidos si se incluyen. Posiciones únicas y reordenación transaccional. No computar borradores como series realizadas.
- Una sesión activa por usuario, unicidad en BD. Crear sesión y snapshot de ejercicios/objetivos/series de forma atómica; conservar historial cuando se edite/archiva rutina o ejercicio. Incluir objetivos RIR/RPE, músculos relevantes y descanso en snapshot. Cronómetro persistente asociado al estado real de sesión/serie; no confiar solo en contador JS.
- Revisar ON DELETE RESTRICT: archivar por defecto; desvinculación de rutina o eliminación controlada y transaccional; probar borrado completo de cuenta y registros dependientes sin dejar huérfanos. No perder historial al editar/archivar un ejercicio.
- UUID generado una vez por operación/serie y reutilizado en reintentos; unicidad no basta por sí sola para idempotencia. Cola local por usuario, reintentos y control de versión/conflicto; no sobreescribir silenciosamente cambios de otro dispositivo. Limpiar/aislar datos locales al cerrar sesión y advertir si hay pendientes.
- Migraciones SQL versionadas, permisos explícitos y pruebas RLS. El SQL de planificación anterior NO fue ejecutado ni validado; no desplegarlo tal cual.

## Importar rutinas
El navegador lee y valida el texto o archivo, reconoce los ejercicios y muestra la vista previa; el borrador vive en `sessionStorage`. Al confirmar, una acción de servidor vuelve a validar y llama a `import_routine`, una función `security invoker` que crea ejercicios propios, rutina, días y ejercicios en una transacción. El identificador de la rutina lo genera el navegador una sola vez, así que reintentar no duplica. No hay llamadas a servicios de IA.

## Fases
1. Arquitectura: propuesta anterior + correcciones de esta documentación; validar y cerrar bloqueos.
2. Infraestructura/autenticación: repositorio, Next.js local, migraciones y pruebas, Supabase Auth, altas controladas y rutas privadas. Preparar Vercel sin publicar ni tocar producción sin aprobación.
3. UI, biblioteca, perfil, rutinas con persistencia.
4. Logger, último entrenamiento, timer, recuperación y cola local.
5. Historial, estadísticas básicas y exportación.
6. PWA, seguridad, pruebas finales, backup/restauración y publicación.

Organizar por módulos (src/app, src/features, src/components, src/lib, supabase/migrations, supabase/tests, tests). Mantener README con pasos reproducibles y comandos. Preferir entorno local/test separado de producción; no cargar datos personales en pruebas.
