# Marcador E · candidata local para revisión

15 de diciembre de 2026. Sin aprobación, commit, fusión ni publicación. La revisión de A–D corresponde a la base.

## Cómo comparar

En `C:\Users\jaime\.codex\worktrees\marcador-e\GYMPRO`, rama `codex/marcador-e`, HEAD sigue en `f8cdc6d`. La base efectiva es la carpeta hermana `avance-local\GYMPRO` en su estado sin commit. Se verificaron por SHA-256 los 36 archivos modificados y los 16 nuevos de la base. Se actualizaron los tres documentos de coordinación antes de añadir las notas de E. El lockfile coincide y las dependencias se copiaron localmente.

Para aislar E, comparar cada archivo de ambas carpetas con `git diff --no-index` e incluir los dos nuevos. El diff contra HEAD también contiene todo el avance anterior.

| Archivos de E | Qué revisar |
| --- | --- |
| `src/features/workouts/workout-panel.tsx` (nuevo), `src/app/globals.css` | Diálogo nativo, foco, Escape, desplazamiento, teclado móvil, movimiento reducido y acceso al aviso original. |
| `src/features/workouts/exercise-card.tsx` | Historial, opciones, volver de las confirmaciones y conservar la versión de apertura. La X y Escape conservan el borrador. Descartarlo o quitar el ejercicio exige confirmar. |
| `src/features/workouts/logger.tsx` | Añadir, volver a los borradores, avisos y confirmaciones. Se conserva la doble comprobación al finalizar y el bloqueo al terminar de corregir. Cancelar el entrenamiento avisa de las opciones y cambios que se perderían. |
| `src/features/workouts/summary.tsx` | Presentación de las cifras y los récords, con el mismo cálculo y las mismas condiciones para mostrar el cierre. |
| `tests/save-flow.test.ts` | Tres regresiones sobre reapertura, descarte y vuelta de la cancelación. |
| `PROGRESS.md`, `REVIEW.md` y este documento (nuevo) | Estado y límites de la propuesta. |

Sin cambios propios en acciones, cola, sincronización, `sync-status`, navegación global, FUT-001 ni en las fases F, 2a y 2b.

## Comprobaciones de E

- 194/194 pruebas dirigidas en 7 archivos. Se ejecutó `npm run test -- tests/save-flow.test.ts tests/progress.test.ts tests/screen.test.ts tests/workouts.test.ts tests/exercise-setup.test.ts tests/send-order.test.ts`. El filtro también recoge `supabase/tests/workouts.test.ts` en local.
- `npm run check` con salida 0. Lint, tipos, 862/862 pruebas en 35 archivos y compilación correctos. `git diff --check` limpio. Comparación de contenido contra la base definitiva con siete modificaciones y dos archivos nuevos.
- Chrome local a 320, 390 y 393 px, tema claro a 390 y oscuro en los otros dos. Componentes reales con CSS compilado y datos ficticios. Acciones del servidor y navegación sustituidas, sin solicitudes externas de la página ni errores de JavaScript. Un primer montaje falló porque usaba la propiedad reservada `window.status` para guardar llamadas. Se corrigió el arnés y se repitió completo.
- Se comprobó un diálogo abierto, foco y Escape, búsqueda sin resultados y selección, objetivos de al menos 44 px en los paneles medidos, coma decimal y validación, dos borradores, mover, ajuste de máquina, volver de quitar o descartar, cierre y corrección protegidos, fin del descanso y error del servidor. Con fallo de escritura se volvió desde Opciones al aviso original, se recuperó la nota y se comprobó que la finalización con pendientes no llamó al cierre. El resumen se montó por separado con datos de sesión finalizada y cancelada.
- Se guardaron 33 capturas y `prueba-e.cjs` en `C:\Users\jaime\.codex\visualizations\2026\12\15\01a27a23-5d09-7c73-9c64-c87a77dac48a`. Para comparar a 320 px, abrir `aviso-320.png` y `original-320.png`. El estado de nube visible en algunas imágenes procede del doble local.

## Límites

Se redujo la ventana a 320 px de alto para comprobar el campo activo. Quedan sin verificar el teclado y el gesto Atrás de un móvil físico, VoiceOver y la navegación de extremo a extremo con servidor. Los recorridos de actualización de la PWA de A–D no se repitieron en E.

Los borradores viven en la tarjeta montada. Se aplaza el enlace de Historial a Evolución si hay opciones pendientes y se pide al navegador que avise al abandonar el documento. No se garantiza recuperar opciones tras recargar, cambiar de página o desmontar la tarjeta.

**Riesgo heredado de A–D.** Si falla la lectura del almacenamiento del móvil al guardar uno de dos borradores, se pueden volver a montar las tarjetas, perder ambos sin entrar en la cola y permitir después finalizar. Aparece un aviso de cambio no apuntado. El [relevo de la base](relevo-claude-2026-12-16.md) documenta la reproducción independiente. E no modifica ese mecanismo. La prueba de fallo de escritura con la pestaña abierta cubre otro caso.
