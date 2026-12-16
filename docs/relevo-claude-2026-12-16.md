# Relevo a Claude · avance local de GYMPRO

**15 de diciembre · APROBADO para el relevo a Claude.** La revisión independiente cubre las correcciones de tarjetas A–D de `codex/avance-local`. Jaime aún debe decidir. No hay autorización para hacer commit, fusionar ni publicar. La candidata E de `C:\Users\jaime\.codex\worktrees\marcador-e\GYMPRO` queda fuera del veredicto.

**Riesgo medio confirmado que requiere decisión antes de publicar.** El auditor lo reprodujo en la entrega 1 congelada y en la candidata. Si falla la lectura del almacenamiento al guardar el segundo de dos borradores de opciones, se vuelven a montar las tarjetas y se pierden ambos borradores sin entrar en la cola. Aparece el aviso de cambio no apuntado, pero después se puede permitir finalizar. Ver `src/features/workouts/use-workout.ts`, líneas 389 y 424. El plegado normal sí conserva los borradores. El motor sigue intacto.

El auditor comprobó en memoria dos borradores, el plegado, ambos clics de finalización, la salida de la corrección del historial, guardar uno y descartar otro, cambios externos, la desactivación de la confirmación de eliminación al plegar y los decimales. Verificó medidas y capturas. Programación obtuvo 172/172 pruebas dirigidas y 859/859 en el control completo. Las huellas coinciden con la revisión de `logger.tsx` (`e64889a6c476`), `exercise-card.tsx` (`c11ecb91d28f`), `number-input.tsx` (`6144ed836849`) y `tests/save-flow.test.ts` (`880016438ac8`).

### Texto para copiar a Claude

> Claude, revisa `C:\Users\jaime\.codex\worktrees\avance-local\GYMPRO` frente a `C:\Users\jaime\.codex\worktrees\entrega-1\GYMPRO` sin copiar ramas. Incluye los archivos sin seguimiento, imprescindibles para reproducir ambas copias. Lee primero `docs/relevo-claude-2026-12-16.md`. A–D tiene visto bueno para el relevo. Antes de publicar, valora con Jaime la pérdida de dos borradores si falla la lectura local. E queda aparte.

## Correcciones de tarjetas A–D verificadas

Dirección comunicó **APROBADO CON CORRECCIONES** en la auditoría adicional de la versión anterior, favorable para el relevo. La revisión posterior de estos ajustes figura arriba. Sin autorización para publicar, fusionar ni hacer commit.

### Borradores de opciones

En Chrome aislado se reprodujo el fallo con una nota sin guardar al abrir otro ejercicio y confirmar la finalización. El doble del servidor recibió un cierre y ninguna edición de opciones. El caso abierto ya existía. Marcador permitía ocultarlo al plegar.

- `exercise-card.tsx` compara los campos editables con los valores al abrir las opciones. Plegar conserva la edición y desarma el segundo toque de quitar ejercicio. Cambios del servidor por sí solos y ediciones deshechas no generan aviso. Se conserva el control de versión de P15.
- `logger.tsx` identifica los ejercicios con borrador por fila, comprueba al pedir finalizar, al confirmar y al terminar una corrección. El aviso permite volver a cada ejercicio por nombre y posición. Para conservarlo hay que pulsar «Guardar cambios». Para descartarlo hay que cerrar Opciones y aceptar la pregunta. No hay envío ni descarte automático.
- Los borradores siguen en memoria en la tarjeta montada. Este control no los hace persistentes frente a una recarga, desmontaje o salida del navegador. La cancelación deliberada del entrenamiento mantiene su flujo anterior.

### Legibilidad

En `number-input.tsx`, para campos grandes de seis caracteres o más se usa 1,125 rem (18 px con el tamaño original) y 2 px de relleno lateral. Sin cambios de alto, ancho, valor ni conversión. Se midió en Chrome con Barlow Condensed 600 cargada. El desbordamiento horizontal del campo se midió en píxeles, con el mismo resultado durante la edición y tras salir del campo.

| Ancho | Antes, 100,25 | Antes, 125,125 | Después, ambos | Anterior 102,5×10 |
|---|---:|---:|---:|---|
| 320 | 0 | 4 | 0 | Completo |
| 360 | 4 | 15 | 0 | Completo |
| 390 y 393 | 0 | 0 | 0 | Completo |

También se comprobó que `100.25` pasa a `100,25` al salir. No se ha comprobado el zoom ni el teclado virtual en Safari real.

### Verificación de esta candidata

- Cuatro regresiones nuevas en `tests/save-flow.test.ts` y P15 intacta en sus dos comprobaciones. Se corrigió el montaje inicial de la prueba de plegado, que buscaba el botón en el componente padre. Selección dirigida 172/172. `npm run check` con salida 0, lint, tipos, 859/859 pruebas en 35 archivos y compilación correcta. `git diff --check` limpio.
- Chrome aislado con componentes reales, CSS recompilado, datos sintéticos, servidor sustituido y tráfico externo bloqueado. Dos borradores plegados, volver, guardar uno, rechazar y aceptar el descarte del otro, cierre, revalidación al confirmar, corrección del historial, edición deshecha, cambio externo y baja desarmada al plegar. Solo hubo un envío explícito y un cierre en el recorrido de dos borradores. Sin red, la nota se recuperó y entró en la cola local al pulsar «Guardar cambios». Sin solicitudes externas ni errores de página.
- Capturas en `C:\Users\jaime\Documents\GYMPRO-evidencia-avance-local-2026-12-16` con los nombres `borradores.png` y `pesos-360.png`. El estado de nube de las capturas corresponde al doble de prueba. No se conectó con cuentas ni servicios reales.
- Huellas Git sin filtros de esta revisión en `src/features/workouts/` para `logger.tsx` (`e64889a6c476b7d6ac4f885b2869303e242858b9`), `exercise-card.tsx` (`c11ecb91d28f51fdfb30078e305b59c8a73439ef`), `number-input.tsx` (`6144ed8368494c5f5fbbb9b4b4eae95700f0eba8`) y en `tests/save-flow.test.ts` (`880016438ac823b8713058e0b453c78029d5edc9`).
- Sin cambios en la entrega 1 congelada, motor, sincronización, servidor, guía ni archivo de licencia. Dirección confirmó que los 4357 caracteres normalizados de la licencia coinciden con ambos originales al normalizar espacios y saltos de línea.

## Antecedentes del relevo

**15 de diciembre · Candidata local.** Licencia común de Barlow incorporada y guía para los dos iPhone preparada. Las pruebas físicas esperan un entorno aislado confirmado. Dirección confirmó la coincidencia del texto de licencia normalizado. Sin cambios en la entrega 1 congelada ni autorización para publicar.

[Guía de prueba en iPhone](prueba-iphone-2026-12-16.md) · [Licencia SIL OFL 1.1](../public/licencias/barlow-OFL.txt)

Los seis WOFF2 latinos de Marcador en `src/app/fonts/` corresponden a Barlow 400, 500, 600 y 700 y Barlow Condensed 600 y 700. Copyright 2017 The Barlow Project Authors (https://github.com/jpt/barlow). Se cotejaron los originales de Google Fonts de [Barlow](https://raw.githubusercontent.com/google/fonts/main/ofl/barlow/OFL.txt) y [Barlow Condensed](https://raw.githubusercontent.com/google/fonts/main/ofl/barlowcondensed/OFL.txt). Las 75 líneas no vacías coinciden exactamente en ambas familias. La vista web compactó líneas en blanco y se repuso la separación de párrafos hasta las 93 líneas indicadas por GitHub. Dirección confirmó la igualdad con ambos textos al normalizar espacios y saltos de línea, sin certificar igualdad binaria. Incluir la licencia junto con los seis archivos sin seguimiento.

### Resultados del navegador del 15 de diciembre

**PWA del 15 · 3/3 en Chrome 158 para Windows.** La compilación local `CGNw5-BsOhMlZuVXLdInP` conservó las cinco operaciones ficticias pendientes con el service worker real en instalación limpia, actualización desde entrega 1 y actualización interrumpida. El archivo incompleto quedó fuera de la caché. Los recorridos no cubren la instalación en el sistema operativo, iOS, hardware, autenticación ni sincronización remota. [Informe de la PWA](C:/Users/jaime/Documents/GYMPRO-evidencia-avance-local-2026-12-16/prueba-pwa/candidata-15/INFORME.md).

### Historial de revisiones anteriores

**APROBADO · Revisión independiente final dirigida.** El auditor dio el visto bueno a las dos correcciones de la candidata para el relevo a Claude, sin nuevos bloqueos. El parche congelado de entrega 1 sigue separado. No hay autorización para hacer commit, fusionar ni publicar.

El auditor comprobó en memoria la pausa, la lectura antigua, la edición local, la reanudación remota con 24 segundos más, la reanudación local y el aviso largo. Revisó las capturas a 320 px. Las 855 pruebas y la ejecución en Chrome corresponden a programación. El auditor no las repitió. Se mantiene la cautela si la pausa remota suma cero segundos. Quedan pendientes los dos iPhone y la aprobación de Jaime.

Huellas de la revisión anterior de `logger.tsx` (`e9c25792d47fb332ab6981b8f96e39080055f89f`) y `screen.ts` (`175d87878da6bf8b50c46ac676e8fa0e0c3ab364`).

Trabajo iniciado el 14 de diciembre de 2026. El nombre del archivo corresponde al relevo solicitado para el día 16. Candidata local para revisión de Claude y decisión de Jaime. Sin preparar cambios en el índice, confirmar, fusionar ni publicar.

## Corrección posterior a la revisión independiente

Jaime comunicó el veredicto **APROBADO CON CORRECCIONES** para la versión anterior de esta candidata (852 pruebas), sin bloqueos nuevos de guardado y con un defecto de FUT-001. El resultado de la revisión posterior figura al inicio.

En esta última intervención solo cambiaron `src/features/workouts/logger.tsx`, `src/features/workouts/screen.ts`, `tests/screen.test.ts` y los tres documentos de seguimiento. La entrega 1 permanece separada. No se modificaron `use-workout.ts`, `sync-status.tsx`, la cola, sus pruebas de orden ni el servidor.

### Reanudación en otro dispositivo

1. En Chrome aislado se activó la preferencia, se confirmó una pausa y se hizo fallar la siguiente lectura. El navegador liberó la pantalla.
2. Una edición de notas y una lectura activa antigua con el mismo contador no debían reactivar la solicitud. Se simuló después una lectura válida de la misma sesión, ya activa, con 24 segundos más de pausa y sin pasar por una vista pausada.
3. Antes del cambio se registró una sola solicitud y una liberación. Tras corregirlo hubo dos solicitudes y una liberación. Se comprobó también pausar y reanudar aquí con el contador a cero.

`beforePause` conserva los segundos acumulados al solicitar una pausa que el servidor posteriormente confirma. `awaitingResume` espera una sesión activa sin `pausedAt` y con `pausedSeconds` estrictamente mayor, o una reanudación local confirmada. La referencia se mantiene si falla la lectura, se editan notas o llega el mismo valor o uno menor. La migración local `20261209222403_workout_logging.sql`, función `set_workout_status`, acumula segundos enteros al salir de la pausa. No se añadieron esperas ni se usa la identidad del objeto de sesión.

**Límite.** Una pausa remota tan breve que compute cero segundos no se distingue de una lectura activa antigua con el mismo contador. En ese caso no se vuelve a pedir la pantalla por esa lectura. El contador es acumulado y no identifica cada transición individual. Si se solapan varias transiciones remotas sin observarlas, haría falta una versión de estado del servidor para atribuir inequívocamente cada incremento.

### Control de avisos a 320 × 568 px

- Con notas extensas en conflicto, «Guardar lo mío» y «Descartar lo mío» quedaron alcanzables mediante desplazamiento, foco y comprobación de pulsación de Playwright sin ejecutar la decisión. No hubo desbordamiento horizontal.
- Al bloquear solo la escritura de la cola mientras se editaban notas más abajo, el aviso de almacenamiento quedó a −679 px del borde superior. Se corrigió en `measureBoard`. La cabecera se recoge para dejar visible el aviso original cuando la parte restante cabe en el 40 % de la ventana. Después, el aviso empezaba a 8 px del borde y seguía visible al salir del campo. Se pudo seguir escribiendo sin perder el foco. Se conservó una sola instancia de estado y aviso.
- Si el contenido restante también supera ese límite, por ejemplo con conflictos extensos simultáneos, se mantiene el desplazamiento completo. No se ha comprobado esa combinación ni el efecto del teclado real de iOS.

## Cómo separar las entregas

Carpeta vinculada al chat de programación en `C:\Users\jaime\.codex\worktrees\avance-local\GYMPRO`, rama `codex/avance-local`. Su HEAD es `f8cdc6de94e9c889958bc84e371dd4ee5b9735b7`. El trabajo está en los archivos. Cambiar solo de rama en otro sitio no lo reproduce. Revisar tanto `git diff HEAD` como `git ls-files --others --exclude-standard`.

### Punto de partida congelado

Sobre ese HEAD se copiaron únicamente estos cuatro archivos desde `C:\Users\jaime\.codex\worktrees\entrega-1\GYMPRO`. Identificadores obtenidos con `git hash-object --no-filters`, antes de añadir la documentación nueva.

| Archivo | Identificador de la copia original |
|---|---|
| `src/features/workouts/queue.ts` | `a4034d07aec68bc3cc5254270aaeb071e41c8e74` |
| `tests/send-order.test.ts` | `9ea0b88f1392e667fad11ea3292cf885e87eda50` |
| `REVIEW.md` | `52cd9a8fa4441cad4754fee49469d9fae898e918` |
| `PROGRESS.md` | `7246037e79c9052a77b67b577232a9dbdd9d0064` |

La cola y la prueba de orden conservan exactamente esos bytes. Ambas diferencias frente a HEAD son de entrega 1. Los dos documentos conservan el contenido anterior debajo del apartado nuevo. Para aislar el avance, comparar con la copia congelada, excluyendo dependencias y compilaciones. El parche heredado incluye la corrección de la semilla 2525. Sus límites anteriores siguen en REVIEW.md. No se incorporaron 2a, 2b ni cambios de servidor.

Se reutilizó una copia independiente de `node_modules` de entrega 1, con el mismo `package-lock.json` (objeto Git `d017874f03b4d72e0af57efc62ca2fbbd81d4b61`). Sin instalar, copiar archivos de entorno ni conectar con servicios externos.

## Bloque 1 · FUT-001

- `src/app/(privado)/perfil/page.tsx` y `src/features/profile/screen-setting.tsx` incorporan la casilla nativa «Mantener pantalla encendida». Desactivada de inicio. El texto explica que el sistema puede apagar la pantalla. Si falta soporte o falla la lectura, se deshabilita con explicación. Si falla la escritura, se avisa sin dar el cambio por guardado.
- `src/features/workouts/screen.ts` usa `gympro:pantalla:<userId>` en el almacenamiento local de ese navegador. Comprueba el propietario, la visibilidad y la preferencia. Serializa las solicitudes y liberaciones. Una concesión obsoleta se libera. Una denegación o retirada del sistema no genera un bucle. Otra activación o vuelta al primer plano permite intentarlo de nuevo.
- En `src/features/workouts/logger.tsx` corresponden a este bloque las importaciones de `awaitingResume` y `watchScreen`, el efecto y las condiciones de sesión, turno, bloqueo y pausa confirmada. También la llamada a `setBeforePause` tras confirmar el cambio de estado. El resto del cambio visual en este archivo es del bloque 2. La pausa confirmada inhibe la solicitud aunque falle la siguiente lectura. El entrenamiento visible con turno puede pedirla durante los descansos o sin red. Se conserva el desmontaje por cambio de cuenta.
- `src/features/offline/forget.ts` añade la limpieza individual al eliminar la cuenta. Cerrar sesión conserva la preferencia para esa misma persona.
- `tests/screen.test.ts` y `tests/forget-account.test.ts` cubren la API con dobles, aislamiento, limpieza, almacenamiento bloqueado, estados excluidos, visibilidad, concesión tardía y retirada.

## Bloque 2 · Marcador A–D

Fuente visual leída en `C:\Users\jaime\Documents\APP\GYMPRO\.claude\worktrees\diseno-marcador`, HEAD `8292e3b8e6957a9b13a20b3390e21d74c44e6ad5`, desde la base común `b3a509350faf5701e7ec2ea5066a83bb2aacb5f7`. Se aplicaron los cambios visuales compatibles por diferencias y se adaptaron los puntos compartidos. Referencia de diseño en `design-system/gympro/MASTER.md` del original. Los cuatro archivos visuales con mejoras sin commit se leyeron con estos identificadores sin filtros.

| Original | Identificador |
|---|---|
| `src/app/globals.css` | `b06ac5c9ecc9d58c8bfe12b5479cd1644037168b` |
| `src/features/workouts/exercise-card.tsx` | `556ad21444ca5dad2dae1a898eb146ed7b79277a` |
| `src/features/workouts/logger.tsx` | `d388c734b49924051ff4398650b94cfc0a37b454` |
| `src/features/workouts/series-bar.tsx` | `822b2a2df69615275e4637151552bbf33a60c0d1` |

### Mapa de cambios

| Carpeta | Archivos y alcance |
|---|---|
| `src/app/` | `globals.css`, `layout.tsx` y seis archivos en `fonts/`. Barlow 400/500/600/700 y Barlow Condensed 600/700 en WOFF2 latino, recuperados de los recursos precargados de la compilación de diseño. Se usa `next/font/local` para compilar sin descargar fuentes. |
| `src/components/` | `active-workout.tsx`, `app-nav.tsx`, `form.tsx`, `ui.tsx`. Estilos comunes, conservando el orden, los nombres y los destinos de la navegación. |
| `src/app/(acceso)/` | `login/page.tsx` cambia los colores del texto. |
| `src/app/(privado)/` | Estilos en los `page.tsx` de `ejercicios/[id]/evolucion`, `entrenar`, `historial`, `historial/calendario`, `historial/exportar`, `historial/records`, `inicio`, `rutinas`, `rutinas/[id]` y `rutinas/[id]/ejercicios/[itemId]`. |
| `src/features/` | Clases de `auth/delete-account-form.tsx`, `exercises/exercise-browser.tsx`, `exercises/exercise-form.tsx`, `routines/import/import-wizard.tsx`, `stats/evolution-chart.tsx`, `stats/history-header.tsx` y `stats/record-browser.tsx`. |
| `src/features/workouts/` | `logger.tsx`, `exercise-card.tsx`, `number-input.tsx`, `progress.ts`, `rest-timer.tsx`, `series-bar.tsx` y `summary.tsx`. Cabecera, tarjetas plegables, progreso, series, descanso y resumen. |
| `tests/` | `progress.test.ts` recupera las pruebas de diseño y añade tres de selección. En `save-flow.test.ts` P15 recibe `open`, `onToggle`, `next`, `onNext` y `setDraftIds`, sin cambiar las dos comprobaciones de versión. |

### Diferencias de integración

- Se conserva una sola instancia de `SyncStatus` de entrega 1 en la cabecera. No se copió la versión de diseño ni se usaron sus parámetros `part` y `board`. Se mantienen los mensajes y acciones reales, incluido el reintento. El comportamiento de la cabecera para avisos y conflictos se detalla en el control de 320 px.
- Se preservan `OwnerField`, el control de cuenta y de pestaña, la copia sin conexión, la versión al abrir opciones, las advertencias de baja y el modo de corrección. Sin cambios en `use-workout.ts`, `sync-status.tsx` ni el motor. Sin E/F, «Hoy toca», nuevas rutas ni cambios de modelo.
- La tarjeta inicial se deriva de las series visibles hasta que se interactúa con una tarjeta. Se fija al tocar, enfocar, pulsar una tecla, editar o hacer clic. Se distingue «aún sin elegir» de «todo plegado». Si llega el 4/4 de Dominadas antes de interactuar se abre Remo. Al completar a mano se conserva Dominadas y se ofrece el siguiente ejercicio. La presentación no necesita saber si la cola ya se recuperó. No hay temporizador de selección ni series marcadas automáticamente.
- `number-input.tsx` comprueba que el campo todavía tiene el foco antes del desplazamiento diferido del teclado móvil.

## Evidencia histórica anterior a las correcciones de tarjetas

- Bloque 1 inicial, 97/97 en pantalla, eliminación, cuentas y orden de envío. Tipos correctos. Se corrigió un aviso de lint en el doble de prueba. Se añadió después el caso de fallo de escritura con lectura disponible.
- Selección anterior, 168/168 en `screen`, `progress`, `accounts`, `save-flow` y `send-order`.
- `npm run check` final con salida 0. ESLint, tipos, 855 pruebas en 35 archivos y compilación Next.js completados. `git diff --check` sin incidencias. Revisar también los archivos sin seguimiento, incluidas las fuentes y las pruebas.
- Chrome local sin perfil de usuario, con Playwright disponible, componentes React reales empaquetados en memoria con Vite y CSS de la compilación. Perfil y entrenamiento con datos inventados, acciones del servidor y Wake Lock sustituidos. Navegación interceptada en un origen ficticio, conexiones externas bloqueadas y service workers desactivados. Se corrigió un error del doble de lectura en una ejecución intermedia. La repetición final terminó sin errores de página ni solicitudes externas.
- Se comprobó alternar y recargar la preferencia, escritura bloqueada, entrenamiento durante descanso, segunda pestaña en espera, estado único y reintento sin red, entrada decimal e Intro, plegar y avanzar, pantalla sin conexión y liberación al cambiar de cuenta. Se probó pausa aceptada con lectura posterior fallida. Anchuras de entrenamiento sin desbordamiento horizontal en 320, 390 y 393 px. Perfil claro a 393 px y entrenamiento oscuro.
- Recarga desde Dominadas 3/4 con la cuarta serie marcada manualmente y guardada en la cola local del navegador. Se recuperó el 4/4 y se abrió Remo. Una lectura tardía simulada mantuvo la tarjeta con foco o todas plegadas y eligió Remo sin interacción.
- Capturas temporales fuera de Git en `C:\Users\jaime\AppData\Local\Temp\gympro-avance-0buaatan` con los nombres `entrenamiento.png`, `perfil.png` y `estrecho.png`.
- Copias verificadas fuera de Git en `C:\Users\jaime\Documents\GYMPRO-evidencia-avance-local-2026-12-16`. Se conservan las tres capturas originales junto a `conflicto-320.png`, `escritura-antes.png` y `escritura-despues.png`. El montaje de Chrome se repitió tras la corrección, incluidos los casos de Perfil, dos pestañas, Dominadas, lecturas tardías, teclado, modo sin conexión y cambio de cuenta.

## Pendiente antes de decidir

Claude puede revisar las diferencias contra la entrega congelada y los archivos nuevos, con atención a los avisos extensos, la navegación con teclado y las decisiones de conflicto.

Falta probar en iPhone 15 Pro y 14 con iOS 27, tanto en Safari como en la PWA. En un entorno de prueba aislado, activar el ajuste, entrenar y descansar sin tocar la pantalla, bloquear con el botón lateral, desbloquear, cambiar de aplicación, volver, pausar, reanudar, salir y desactivar el ajuste. Comprobar el consumo y VoiceOver. El sistema puede denegar o retirar el bloqueo.

La prueba local de caché del día 15 se detalla arriba. Siguen sin comprobarse el hardware, la instalación en el dispositivo, el teclado virtual de iOS, el circuito completo de Next con autenticación, los conflictos reales entre dispositivos ni una sincronización remota. No se consultaron cuentas ni se operó en producción.
