# Informe de la Fase 4 (registro de entrenamientos en directo)

2026-12-09 · rama `fase-4` (base `fase-3`) · código en `6c40ca8` · **pendiente de aprobación del propietario**.

## Objetivo
Registrar entrenamientos desde el móvil sin perder datos, recordando por ejercicio lo hecho la última vez y los récords. Sin métricas de volumen.

## Implementado
- **Entrenar** (nuevo en la navegación): elegir rutina y día viendo sus ejercicios, o entrenamiento libre; no se puede empezar un día vacío ni abrir dos sesiones. Aviso en las demás pantallas cuando hay un entrenamiento abierto. Pausar, reanudar, finalizar y cancelar. Historial de los últimos 20.
- **Series:** peso y repeticiones (coma o punto), calentamiento, RIR/RPE, añadir, borrar y completar. Nada se marca solo. Añadir, quitar y ordenar ejercicios, cambiar objetivos, descansos y notas, sin modificar la rutina.
- **Memoria por ejercicio:** fecha de la última vez, columna «Anterior» (se copia con un toque), comparación, récord, máximo de repeticiones por peso e historial con notas sin salir de la pantalla. Aviso de récord, provisional hasta finalizar.
- **Descanso:** automático, con hora de fin absoluta; ±15 s, saltar, aviso visual, sonido y vibración si el navegador lo permite.
- **Guardado:** cada cambio se guarda primero en el dispositivo (separado por usuario) y se envía solo; estados guardando, guardado, pendiente, sin conexión y error. Reintentos sin duplicar. Si otro dispositivo cambió el dato, se pregunta cuál conservar. Aviso al cerrar sesión con cambios pendientes.
- **Resumen:** duración, ejercicios, series, repeticiones, récords y notas. Permite corregir (los récords se recalculan) o eliminar.

## Base de datos
Migración nueva `20261209222403_workout_logging`, aplicada con autorización. No borra datos.
- Columnas `is_warmup` y `client_op`.
- Funciones `set_workout_status`, `apply_workout_change`, `exercise_history`; `start_workout` actualizada.
- Triggers: una sesión terminada o cancelada no cambia de estado; reordenar ejercicios no cambia su versión.
- Todas `SECURITY INVOKER`, `search_path` vacío, sin acceso anónimo. RLS y claves compuestas sin cambios.

## Archivos
`src/features/workouts/` · `src/app/(privado)/entrenar/` · `src/components/{active-workout,app-nav}.tsx` · `layout`, `inicio` y `perfil` · `tests/workouts.test.ts` · `supabase/tests/workouts.test.ts`. Sin dependencias nuevas: `package.json` y `package-lock.json` no cambian.

## Decisiones
- Cola en `localStorage`, sin service worker ni arquitectura offline completa.
- Récords calculados al consultar, no almacenados: editar o borrar los actualiza sin pasos extra.
- Carga externa: manda el peso. Asistido: gana la **menor** ayuda. Peso corporal sin lastre: mandan las repeticiones.
- La primera vez que se hace un ejercicio no cuenta como récord.

## Resultados reales
- `npm run lint`, `npm run typecheck`, `npm run build`: correctos.
- `npm test`: **175/175**.
- `npm audit`: 0 vulnerabilidades.
- Supabase real: `schema-fingerprint.sql` da el mismo resultado que en local (8/8 categorías); analizador de seguridad con un solo aviso (contraseñas filtradas, solo en plan de pago).

## Pruebas
«App» = a mano en el navegador integrado contra Supabase real. «BD local» = PGlite. «Remoto SQL» = consultas en Supabase actuando como cada usuario, con RLS.

| Caso | Dónde | Resultado |
|---|---|---|
| Iniciar y finalizar; día vacío bloqueado | App, BD local | Correcto |
| Pausa y reanudación (el tiempo se detiene) | App, BD local | Correcto |
| Cancelación | App, BD local | Correcto |
| Registrar y modificar series; decimales con coma y punto | App, pruebas | Correcto |
| Temporizador tras recargar, ±15 s y fin del descanso | App | Correcto |
| Recuperar la sesión tras recargar o salir de la pantalla | App | Correcto |
| Pérdida de conexión y envío posterior | App (red simulada) | Correcto |
| Peticiones repetidas sin duplicar | BD local | Correcto |
| Conflicto entre dispositivos | App (segundo dispositivo simulado con SQL), BD local | Correcto |
| Otra cuenta no ve ni modifica entrenamientos | BD local, remoto SQL | Correcto |
| Comparación y copia de la sesión anterior | App | Correcto |
| Récords; calentamientos, incompletas y canceladas excluidos | App, remoto SQL, pruebas | Correcto |
| Carga externa, asistida y peso corporal | Pruebas (en la app, externa y asistida) | Correcto |
| Récord recalculado al corregir (80 kg) y al borrar (75 kg) | App, remoto SQL | Correcto |
| Historial tras eliminar la rutina y desde otro entrenamiento | App | Correcto |
| Historial tras editar o archivar la rutina | BD local | Correcto |
| Pendientes separados por cuenta | Pruebas de la cola | Correcto |
| Sin métricas de volumen | Prueba sobre el código y revisión visual | Correcto |
| 320, 390, 768 y 1440 px sin desplazamiento horizontal | App | Correcto |

Corregido durante las pruebas: a 320 px el título se partía a mitad de palabra y «+ Calentamiento» saltaba de línea.

Los registros de prueba se eliminaron: en la cuenta A queda solo la rutina personal, sin modificar, y ningún entrenamiento.

## No probado
- Un móvil físico: tacto, teclado numérico, sonido y vibración.
- Cortar la red de verdad (se simuló en el navegador) o cerrar la aplicación estando sin conexión.
- Cambiar de cuenta en pantalla con cambios pendientes, y el aviso al cerrar sesión.
- Dos peticiones realmente simultáneas (la protección es un bloqueo de fila; las pruebas son secuenciales).
- Dos pestañas a la vez en el mismo dispositivo.

## Limitaciones y riesgos
- Sin conexión se puede seguir con la pantalla abierta, pero **no abrirla ni recargarla**. Los cambios pendientes no se pierden.
- Pausar, finalizar y cancelar requieren conexión.
- Sin avisos de descanso con la app en segundo plano o la pantalla apagada. El navegador puede bloquear la vibración si no se ha tocado la página.
- Los cambios pendientes quedan en el navegador tras cerrar sesión (a propósito, para no perderlos).
- El historial de cada ejercicio muestra las últimas 10 sesiones; los récords usan todas.

## Tareas manuales
- Probar un entrenamiento en tu ordenador y dar el visto bueno.

Las ramas `fase-3` y `fase-4` se subieron al repositorio privado con autorización (2026-12-09).

## Aplazado
Antes de publicar: importar rutinas, envío de correo y recuperación, «Require current password when updating», 2FA. Fase 5: gráficos de evolución. Fase 6: CSP completa, límites de acceso, revisión de dependencias.

## Correcciones posteriores a este informe (`de96403`)
Tras revisar las pantallas con las pautas «Web Interface Guidelines» de Vercel:
1. Un número fuera de rango guardaba un trozo (al escribir 11 en RPE quedaba 1). Ahora se conserva el valor anterior y se explica el motivo.
2. «Descartar lo mío» y «Quitar de la rutina» piden confirmación.
3. Cerrar las opciones de un ejercicio con cambios sin guardar pregunta antes.
4. Dos toques seguidos ya no amplían la página (`touch-action: manipulation`).
5. La barra del navegador sigue el tema claro u oscuro.

Resultados: `npm run check` correcto, **179/179** pruebas. En la app, con un entrenamiento de prueba ya eliminado: puntos 1 y 3 correctos; 2 correcto (conflicto simulado con SQL; en «Quitar de la rutina» solo se comprobó que pide el segundo toque). El punto 4 se comprobó en los estilos y el 5 en el HTML servido; ninguno en un móvil físico.

Quedan sin hacer los detalles menores de esa revisión: indicador «Guardando…» en algunos botones, textos pulsables pequeños, nombres muy largos, «reducir movimiento» y aviso del fin del descanso a lectores de pantalla.

## Siguiente
Fase 5, solo tras la aprobación.
