# Cierre de Marcador F · propuesta local

**Punto de continuación al 7 % de cuota.** Control conjunto terminado con salida 0 en `npm run check` (lint, tipos, 874/874 pruebas en 35 archivos y compilación). `git diff --check` limpio antes de esta nota. Procesos cerrados. Siguiente paso pendiente de dirección y revisión independiente, sin aprobación ni publicación.

Rama `codex/cierre-f`, HEAD `f8cdc6d`. Base efectiva de 866 pruebas en `codex/rescate-borradores`. Al copiar se verificaron por SHA-256 los 37 archivos modificados y los 19 nuevos. Mismo lockfile y dependencias locales independientes. Sin aprobación ni publicación.

## Cambios de interfaz

- `src/features/workouts/exercise-card.tsx` mide el espacio tras aceptar una serie con descanso. Desplaza lo justo para ver el aviso y la fila contigua si le toca. Conserva el foco. Si el usuario cambia el foco o desplaza la página durante la espera inicial, se respeta su acción. Con campos extra y poco espacio se limita el recorrido para proteger el botón pulsado.
- La etiqueta incluye el nombre y la fracción visible de series hechas. Regresión en `tests/save-flow.test.ts`. El foco en botones del entrenamiento y navegación pasa a 3 px en `src/app/globals.css` y `src/components/app-nav.tsx`.

## Comprobaciones locales

97/97 en `save-flow`, `progress` y `screen`. CSS generado con PostCSS y Tailwind locales. Chrome con componentes reales, datos ficticios y acciones y rutas sustituidas. Evidencias fuera de Git en `C:/Users/jaime/.codex/visualizations/2026/12/15/01a27a23-5d09-7c73-9c64-c87a77dac48a/cierre-f`. La carpeta hermana `marcador-f` conserva la comparación anterior.

A 320 × 568, al marcar la primera serie, el segundo botón antes quedaba entre 457 y 513 px con el descanso desde 422. Ahora la página se desplaza 121 px, el récord queda entre 292 y 308 y la fila completa entre 332 y 414. El foco sigue en la primera serie. Tab y toque alcanzan la segunda. A 390 × 844 y 393 × 852 no se desplaza la página. Ver `solape.json` y capturas `serie-*-marcada.png`.

En la primera pasada de F a 320, 768 y 1280 px en claro y oscuro se comprobaron 42 vistas, 554 pasos de Tab y 30 retornos con Escape. El foco de los botones del entrenamiento y la navegación midió 3 px. El diálogo pasó de 300 ms a 0 con movimiento reducido. La primera etiqueta explícita aún falló en axe. Se sustituyó por el contenido del botón, con el contador visible y la unidad para lector. Se repitieron las seis vistas afectadas tras incorporar el parche de cola. Sin infracciones automáticas en ellas y con el nombre «Press de banca 1/2 series hechas» comprobado. Para este último resultado usar `etiquetas.json`, que sustituye las seis lecturas anteriores de entrenamiento de `resultados.json`. Los 97 tests dirigidos fueron previos a esta última edición. Pendientes los dispositivos físicos y la revisión independiente.

## Parche de guardado recibido

Se trasladaron solo `src/features/workouts/queue.ts` (de `a4034d07aec6` a `2a3004cfc813be3232f9b1957fd966a383ac31a9`) y `tests/send-order.test.ts` (de `9ea0b88f1392` a `694958370629d6db3007cfc77fd57574526e8694`). Huellas Git comprobadas antes y después. El autor del parche comunicó cinco regresiones reproducidas y 126/126 pruebas dirigidas sobre los avisos de conflicto con el mismo identificador de operación y la conservación y orden B → C ante datos ilegibles.
