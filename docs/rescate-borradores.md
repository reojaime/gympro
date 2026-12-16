# Candidata conjunta · relevo a Claude

## Texto para copiar

> Claude, revisa la carpeta existente `C:\Users\jaime\.codex\worktrees\rescate-borradores\GYMPRO` en `codex/rescate-borradores`. Ya contiene entrega 1 congelada, FUT-001, Marcador A–E y rescate de borradores. No sumes los parches de las cuatro ramas. Desde la base `f8cdc6d`, usa `git diff HEAD` para los 37 archivos modificados y `git ls-files --others --exclude-standard` para los 19 nuevos imprescindibles. Compara los archivos con las copias anteriores sin perder los que están sin seguimiento. Quedan fuera 2a y 2b. Jaime aún no autoriza commit, integración, publicación ni servicios remotos.

## Estado vigente

**Veredicto del auditor independiente sobre el rescate**

> «APROBADO para el relevo a Claude. La copia conjunta corrige la pérdida de ambos borradores, protege la finalización y la corrección del historial, recupera las series rechazadas y mantiene aislado el descarte de conflictos. Verificado en memoria frente a Marcador E. Sin regresiones nuevas detectadas en el alcance revisado.»

Los informes de [A–D](relevo-claude-2026-12-16.md) y [E](marcador-e-relevo.md) son instantáneas anteriores. Ambas etapas también recibieron aprobación para el relevo.

- **Programación local.** Pasaron lint, tipos, 866 pruebas y build. El recorrido de Chrome con servidor simulado comprobó las notas aún sin guardar y el reintento.
- **PWA conjunta `oTDo2lQBcLFUHZ-845BRD`.** Chrome Windows superó 3/3 recorridos con el service worker real y datos ficticios. Conservó cinco operaciones pendientes al reiniciar sin red, al actualizar desde entrega 1 y al interrumpir un JS al 50 % y recuperar la versión anterior antes de reintentar. Esto solo cubre cambios ya encolados. [Informe local de la PWA](C:/Users/jaime/Documents/GYMPRO-evidencia-avance-local-2026-12-16/prueba-pwa/conjunta-rescate/INFORME.md).
- **Pendiente.** [Prueba en los dos iPhone](prueba-iphone-2026-12-16.md), Safari, icono instalado y VoiceOver. Estas pruebas locales no acreditan sincronización con servicios reales.

## Base exacta

En `C:\Users\jaime\.codex\worktrees\rescate-borradores\GYMPRO`, HEAD `f8cdc6de94e9c889958bc84e371dd4ee5b9735b7`. Antes de programar se compararon por SHA-256 los 52 archivos de avance-local (36 modificados y 16 sin seguimiento). Se trasladaron solo las nueve diferencias de la carpeta hermana `marcador-e\GYMPRO` y se verificó la igualdad de los 54 archivos resultantes con E. Al comparar hay que incluir los archivos sin seguimiento. El diff contra HEAD incluye también el trabajo anterior.

E recibió después el visto bueno independiente para el relevo de su interfaz a Claude. Solo variaron sus tres documentos. Esta copia conserva la instantánea previa de `PROGRESS.md` (`c280e8d0ef1d`), `REVIEW.md` (`42d0337a18b0`) y `docs/marcador-e-relevo.md` (`10f777f5d255`) con notas nuevas en los dos primeros. El veredicto de E excluye este rescate.

## Cambios exclusivos frente a la instantánea

Huellas abreviadas de `git hash-object --no-filters`. Los dos archivos de entrenamiento están en `src/features/workouts/`.

| Archivo | E → rescate | Cambio |
| --- | --- | --- |
| use-workout.ts | f76bf142f3f7 → 9fc045d044cd | Comunica si el cambio entró en la cola local, incluso solo en memoria. Un rechazo ya no cambia la clave de todas las tarjetas. El descarte de opciones en conflicto sigue reiniciando la tarjeta afectada. |
| exercise-card.tsx | bd7ca8b89c25 → 80bf7de2f441 | Solo cierra Opciones y actualiza la referencia de apertura al aceptar el cambio. Ante rechazo reinicia los campos de serie y evita anunciar que dejó de contar una serie si su edición falló. |
| tests/save-flow.test.ts | bf26471f6ea9 → bc9f0ab93fcc | Cuatro regresiones para cierre normal, historial, aceptación solo en memoria y campos de serie. El doble de P15 devuelve aceptación explícita. |

Los cambios documentales incluyen este informe, las notas en REVIEW y PROGRESS y la guía de iPhone. Logger sigue en `d4d981f1a29e`. Se mantienen la versión de apertura, el aviso original, el control de pestaña y el desmontaje por cambio de cuenta. Sin almacenamiento nuevo ni cambios en la cola, red, servidor o caché.

## Comprobaciones

- Antes, con E intacta en Chrome local, escribir una nota en Remo y otra en Press, cerrar los paneles y pulsar Finalizar. Aparecen dos opciones para volver. Volver a Press y bloquear la lectura de la cola ficticia al guardar. Aparece el aviso, desaparecen las dos notas y se puede confirmar el cierre con cero envíos. Las dos regresiones de cierre también fallaron en E por el cambio de ambas claves.
- Después, en entrenamiento e historial, el panel permanece abierto con la segunda nota. «Revisar aviso de guardado» lleva el foco al aviso original. Con la lectura aún bloqueada, escribir 12 repeticiones deja de nuevo las 8 aceptadas. Al recuperar la lectura siguen pendientes ambas notas y la salida está protegida.
- Reintentar Press deja un único cambio pendiente hasta la respuesta del servidor simulado. Tras confirmarlo sigue pendiente Remo. Descartar Remo expresamente y reabrir muestra el campo vacío. Solo entonces se completó el recorrido de salida. Un envío en cada recorrido, sin envío del descarte.
- Evidencia permanente de Chrome en `C:\Users\jaime\Documents\GYMPRO-evidencia-avance-local-2026-12-16\rescate-borradores\chrome-local.txt`. Arnés temporal con componentes reales en memoria, servidor simulado, tráfico externo bloqueado y datos ficticios. Sin prueba de estilos, VoiceOver, iOS físico ni servicios reales.
- Pruebas dirigidas de save-flow 66/66. `npm run check` terminó con código 0, lint, tipos, 866/866 pruebas en 35 archivos y build correctos. `git diff --check` limpio.

Los borradores sin aceptar solo viven mientras siga montada la tarjeta. No se recuperan al recargar o cerrar la pestaña. Antes de integrar, repetir en los iPhone con datos de prueba, sin cerrar la única pestaña con cambios pendientes.
