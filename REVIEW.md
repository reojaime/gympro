# Informe de la Fase 3 (correcciones de la revisión)

2026-12-09 · rama `fase-3` (base `fase-2`) · código de la app en `6722151` · **pendiente de aprobación del propietario**.

## Objetivo
Atender la aprobación condicionada: diseño adaptable, página de inicio, rutinas fiables y pruebas pendientes.

## Cambios
- **Diseño:** barra inferior en móvil, barra estrecha en tableta, barra lateral en PC; contenido en columnas. Mismos colores y modo claro/oscuro. Bordes de campos con más contraste.
- **Inicio** (`/inicio`): saludo con el nombre del perfil, número de rutinas y ejercicios, accesos, y última sesión. Dice claramente que registrar entrenamientos aún no está disponible.
- **Rutinas:** migración nueva `20261209203424_routine_reliability` (aplicada con autorización; funciones remotas idénticas a las locales).
  - `create_routine`: rutina y «Día 1» en una transacción, repetible sin duplicar.
  - `add_routine_day`, `add_routine_exercise`: bloquean la fila padre y calculan la posición dentro de la transacción; el identificador lo pone el cliente, así un reintento no duplica. Un identificador usado para otra cosa da error.
  - Todas `SECURITY INVOKER`, sin acceso anónimo. `nextPosition()` eliminado; ya no se ignoran errores 23505.
  - Editar, archivar y eliminar comprueban filas afectadas; si otro dispositivo cambió el dato, se avisa en lugar de informar éxito.
- Pantalla «No encontrado» en español.
- **Requisito nuevo del propietario** (importar rutinas): solo documentado en `REQUIREMENTS.md` y `docs/importar-rutinas.md`. Sin código.
- Archivos principales: `src/components/{app-nav,notice}.tsx`, `src/app/(privado)`, `src/features/routines`, `scripts/verify-routines.mjs`.

## Decisiones
- Conflictos entre dispositivos con `updated_at` y bloqueos de fila; sin infraestructura nueva.
- Los 89 ejercicios no cambian. Sin imágenes, vídeos ni APIs externas.

## Resultados reales
- `npm run check`: lint, tipos, **134/134** pruebas y build correctos.
- `npm audit`: 0 vulnerabilidades.
- `npm run verify:routines` contra Supabase real: **11/11**. Peticiones simultáneas y repetidas sin duplicados; lista de orden desactualizada rechazada; ejercicio archivado sigue en la rutina; una segunda sesión de A ve sus datos; B no ve ni modifica lo de A; datos previos intactos.
- Analizador de seguridad de Supabase: un aviso (protección de contraseñas filtradas, solo en plan de pago).

### En la app, con registros de prueba
Correcto: crear rutina; añadir tres días; renombrar, reordenar y eliminar un día; añadir ejercicio y editar objetivos; quitarlo; duplicar; archivar, recuperar y eliminar rutinas; crear, editar, archivar y recuperar un ejercicio propio (archivado, sigue en la rutina); favorito persistente tras recargar; cambiar el nombre del perfil; modo claro; cerrar sesión (`/rutinas` redirige al acceso); dirección de una rutina borrada muestra «No encontrado».

### Aislamiento en pantalla
Tras cerrar la sesión de A y entrar con B: 0 rutinas, solo los 89 ejercicios comunes, sin archivados; las direcciones de un ejercicio y de una rutina de A muestran «No encontrado».

### Pantallas y accesibilidad
- Sin desplazamiento horizontal a **320, 390, 768 y 1440 px** en las pantallas revisadas.
- Contraste calculado en ambos temas: texto entre 5,3:1 y 17,9:1; botón principal 13,4:1 (oscuro) y 6,2:1 (claro); borde de campos ≥ 3,6:1.
- Botones de 48 px de alto, foco visible, enlace para saltar al contenido.
- 12 capturas reales (móvil 390 px y escritorio 1440 px, reducidas por la herramienta) en `capturas/`, fuera de Git porque muestran el correo. Corregido durante la revisión: el Perfil se veía estirado en PC.

## No probado
- Otro navegador o dispositivo físico (solo segunda sesión por API).
- Las pantallas de carga y de error inesperado no se forzaron; tampoco el aviso de conflicto desde la interfaz.
- `npm run verify:remote` (exige cuentas sin datos).

## Riesgos y limitaciones
- Todavía no se puede registrar un entrenamiento (Fase 4).
- Una vez, en desarrollo, la consola mostró «The server could not finish this Suspense boundary»; la página se recuperó y no se ha podido reproducir.
- La unidad lb no se ofrece.

## Tareas manuales
- Ninguna pendiente en la app. Las rutinas de prueba están eliminadas; el ejercicio «PRUEBA Claude editado» queda archivado en la cuenta A (la app no borra ejercicios, solo los archiva).
- Autorizar la subida a GitHub.

## Aplazado
Antes de publicar: importar rutinas, envío de correo y recuperación, «Require current password when updating», 2FA. Fase 6: CSP completa, límites de acceso, revisión de dependencias.

## Siguiente
Fase 4 (entrenamiento en vivo), solo tras la aprobación.
