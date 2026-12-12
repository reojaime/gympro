# GYMPRO — reglas del proyecto (para cualquier agente)

PWA privada para registrar entrenamientos, usada por dos personas, cada una con su cuenta. Next.js, React, TypeScript, Tailwind, Supabase (con RLS), Vercel y Vitest. **Está publicada y en uso con datos reales** (https://gympro-livid.vercel.app): aunque algún documento llame «de pruebas» al proyecto de Supabase, es el que usa la app publicada. El estado al día está en PROGRESS.md.

Trabaja en español, explica las acciones manuales para un principiante y haz una tarea pequeña cada vez. El propietario decide y aprueba; el silencio no es aprobación y nadie aprueba su propio trabajo.

## Antes de actuar
- Comprueba carpeta, rama, `git status`, `git worktree list`, `git branch -vv` y la base del diff.
- Ningún agente modifica un archivo que otro esté modificando. Además, Claude y Codex no modifican a la vez el mismo worktree, aunque sean archivos distintos.
- Puede haber trabajo sin commit en otros worktrees: que algo no esté en tu carpeta no significa que no exista. No modifiques el worktree de otra conversación sin permiso del propietario.

## Reglas esenciales
- Aplicación real, sin dependencias de IA en ejecución. No simules botones, persistencia, resultados ni pruebas. Los datos de prueba se limitan a entornos de prueba, con la única excepción de la cuenta temporal indicada más abajo.
- No amplíes el alcance ni cambies el stack sin justificarlo y tener aprobación. Sin suscripciones, funciones sociales ni módulos futuros. Sin métricas de volumen (kg × repeticiones). Infraestructura a 0 €, con planes gratuitos.
- Escribe código y migraciones en archivos. No sobrescribas trabajo ajeno; nada de force push ni cambios destructivos.
- Commits pequeños. Commits, merges, push y despliegues, solo con autorización del propietario.
- **Cada `push` a `main` publica en producción.** Cada cambio va en su rama.
- **Pide permiso antes de:** publicar, operar en producción, conectar o modificar servicios remotos, ejecutar migraciones remotas, enviar correos, compartir documentos, borrar o sobrescribir de forma irreversible, instalar software global, cambiar permisos o gastar dinero. No actives permisos de ejecución irrestrictos.
- Base de datos: la única excepción al permiso anterior es que Claude puede consultar la estructura o datos no sensibles en solo lectura (Codex no se conecta a servicios remotos). Modificar o borrar datos, migraciones, políticas RLS y permisos requiere permiso siempre. Ante la duda, es escritura.
- Las migraciones son versionadas y las ya aplicadas no se modifican. Antes de una migración remota: copia verificada (`npm run copia`).
- `npm run copia` y `npm run verify:*` trabajan contra el Supabase real: no los ejecutes sin permiso.

## Fiabilidad y conservación de entrenamientos
- No borres ni modifiques entrenamientos, rutinas o cuentas reales. Las pruebas destructivas van en un entorno aislado. Única excepción: probar la eliminación en el proyecto real con una cuenta temporal, con autorización previa.
- No muestres «guardado en la nube» antes de que el servidor lo confirme; los estados de guardado deben ser veraces.
- Los cambios pendientes o ilegibles nunca se descartan en silencio.
- Reintentos con el mismo identificador y con límite; conflictos por versión, sin sobrescribir en silencio. Un entrenamiento se edita en una sola pestaña.
- Ninguna serie se marca como hecha automáticamente. Entrenar, cambiar o borrar una rutina no altera el historial, y los cambios de una sesión no modifican la rutina original.
- Una copia de seguridad no vale hasta comprobar que se puede restaurar.

## Separación entre usuarios y seguridad
- Cada persona ve y modifica solo sus datos: en la base de datos, el servidor, las cachés y el almacenamiento del dispositivo.
- Los cambios pendientes de una cuenta nunca se envían con otra ni se descartan al cerrar sesión. Una pantalla antigua no actúa con la sesión de otra persona.
- RLS en toda tabla expuesta. En las privadas, políticas `USING` y `WITH CHECK` por propietario y claves compuestas `(id, user_id)`; la biblioteca común, solo lectura con sesión iniciada. Permisos mínimos y funciones `security invoker` salvo necesidad justificada.
- La autorización se comprueba en servidor y base de datos, no solo en la interfaz.
- Ninguna respuesta de un usuario autenticado puede ir a una caché compartida.
- No leas ni imprimas secretos ni archivos `.env` con valores reales; fuera de Git, registros, informes y revisiones. `.env.example` sin valores reales; los reales, en variables locales o del alojamiento.
- El registro público sigue cerrado, las vistas previas no usan datos reales y las copias se guardan cifradas y fuera de Git.
- No se usan credenciales administrativas para operaciones de usuarios. La clave secreta de Supabase da acceso total y no se guarda.
- No compartas con revisores ni en encargos datos personales, datos de usuarios, contraseñas, claves, tokens o cookies.
- No declares seguridad o cumplimiento sin pruebas.

## Codex: funciones y límites
Cada encargo tiene una sola función; no se mezclan. Si no dice que programes, no programas.

| Función | Cuándo | Qué puedes tocar | Qué entregas |
|---|---|---|---|
| Programador | El encargo lo pide expresamente | Solo los archivos indicados | Archivos modificados, pruebas ejecutadas con su resultado y limitaciones |
| Asesor | Te piden analizar un problema o una decisión | Nada: solo lectura | Diagnóstico, alternativas con sus riesgos y una recomendación |
| Auditor independiente | Te piden revisar un cambio | Nada: solo lectura | Informe y veredicto |

- Trabajas en local: sin servicios remotos, commits, merges, push, despliegues ni instalaciones.
- No amplíes el alcance ni apruebes en nombre del propietario.
- No audites código que hayas escrito en esa misma sesión.
- Informe de auditoría: separa defectos confirmados, riesgos sin probar, afirmaciones sin evidencia y mejoras opcionales. De cada hallazgo indica gravedad, archivo, consecuencia y cómo comprobarlo. Veredicto: aprobado, aprobado con correcciones o no aprobado.

## Qué leer según la tarea
| Si vas a… | Lee |
|---|---|
| Saber qué está hecho o pendiente | PROGRESS.md y REVIEW.md |
| Añadir o cambiar una función | La sección correspondiente de REQUIREMENTS.md |
| Cambiar el modelo de datos o la estructura | ARCHITECTURE.md y `supabase/migrations/` |
| Tocar acceso, datos, RLS, claves, caché o exportación | SECURITY.md (completo) |
| Publicar | docs/publicar.md |
| Tocar el modo sin conexión | docs/sin-conexion.md |
| Tocar copias de seguridad | docs/copias-de-seguridad.md |
| Tocar la importación de rutinas | docs/importar-rutinas.md |
| Tocar la interfaz | docs/accesibilidad.md y, si está en tu carpeta, `design-system/gympro/MASTER.md` (rediseño «Marcador») |
| Tener el contexto general | GYMPRO_DOCUMENTO_MAESTRO_UNIFICADO.md, si está en tu carpeta. Si contradice una decisión posterior del propietario o el estado real, mandan estos |

## Graphify
Solo bajo demanda. Antes de usar `graphify-out/`, comprueba su fecha contra `git log`: si el código ha cambiado después, dilo y no te fíes del grafo sin regenerarlo.

## Comprobaciones
- Mantén los scripts de lint, typecheck, tests y build, y ejecuta `npm run check` (los cuatro) antes de dar por terminado un cambio de código.
- Comprueba las versiones oficiales antes de actualizar y fíjalas en el lockfile.
- Informa de los errores reales. Si no puedes ejecutar algo, dilo.
