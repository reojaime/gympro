# Corrección tras las auditorías del cronómetro · 2026-12-24

**Fase / tarea:** hallazgos de las cinco auditorías independientes de Codex sobre el filtro del doble toque y sus pruebas.
**Rama y commit:** `claude/cronometro-2`, sobre `a97885c`. Commit y subida de esta rama autorizados por el propietario el 2026-12-26; `main` no cambia.
**Estado:** corregido y **aprobado por Codex** el 2026-12-24. **Sin publicar.** Falta probarlo en el iPhone y la aprobación del propietario.

## Primera auditoría, sobre `6f2b603..6c464b0` (lo publicado): NO APROBADO
| Id | Hallazgo | Comprobado | Qué se ha hecho |
|---|---|---|---|
| A-01 | Dos «Hecha» distintas a menos de 30 px y 600 ms: la segunda se ignora sin avisar | En Chrome, a 28 y 18 px | Corregido |
| A-02 | Si las filas suben y el dedo se desvía 30 px o más, se marca la siguiente | En Chrome, a 34 y 48 px | Corregido dentro del botón pulsado (ver riesgos) |
| A-03 | El filtro puede ignorar un botón normal cercano, incluso tras otro toque válido | Prueba del filtro | Corregido tras otro toque válido. Junto al primer toque se mantiene, por C-02 |
| A-04 | Dos activaciones rápidas del mismo botón con el teclado cuentan como una | Prueba del filtro | Se mantiene: es intencionado |
| A-05 | Las pruebas pueden dejar el navegador o su perfil si falla el arranque | Provocando fallos | Corregido (ver D-02) |
| B-01 | «Reanudar» llega al servidor, falla la lectura y la pantalla sigue en pausa | En Chrome | Pendiente. Anterior al arreglo. Pulsarlo otra vez lo resuelve |
| B-02 | Un descanso en marcha se pierde al pausar y marcar otra serie | En Chrome | Pendiente. Anterior al arreglo |
| B-03 | Al reanudar se pierde el foco; la franja puede tapar controles si crece | El foco, en Chrome | Pendiente |
| B-04 | Eventos atípicos de Safari | No | Sin evidencia de que ocurran |
| B-05 | Pruebas que podían pasar con un guardado incorrecto | Leyendo las pruebas | Reforzadas (ver C-03), salvo la recarga sin red |
| B-06 | Sin navegador, las pruebas se omitían y la comprobación podía darse por buena | Leyendo el código | Ahora fallan y lo dicen |

**Discrepancia.** Codex da gravedad alta a A-01 y A-02, porque una serie puede quedar sin registrar o registrarse de más. Claude les da gravedad media: exigen toques descentrados, el resultado se ve en pantalla y se corrige con otro toque. Los dos coinciden en que había que corregirlos antes de cerrar la fase.

## Segunda auditoría, sobre el primer intento: NO APROBADO
| Id | Hallazgo | Comprobado | Qué se ha hecho |
|---|---|---|---|
| D-01 | Un doble toque algo desviado marca la serie que aparece al cerrar el aviso, al saltar o al subir las filas | En Chrome, los tres casos | Corregido |
| D-02 | Tres fallos de arranque o cierre podían dejar recursos abiertos | Provocando los tres | Corregido, con F-03 |
| D-03 | La prueba de recarga aceptaba un descanso reiniciado | Leyendo la prueba | Corregido |
| D-04 | Ninguna prueba vigilaba la excepción del teclado | Quitándola | Corregido |
| R-01 | El botón encoge al pulsarlo y reducía la zona protegida | Prueba del filtro | El margen desde el dedo ya no depende del tamaño. El sitio del botón puede medir hasta 1,4 px menos por lado |
| R-02 | Tocar un hueco borraba la protección | Prueba del filtro | Corregido |

## Tercera auditoría, sobre el segundo intento: NO APROBADO
Aquel intento medía 30 px desde el borde del botón, no desde el dedo, y protegía una zona demasiado grande.

| Id | Hallazgo | Comprobado | Qué se ha hecho |
|---|---|---|---|
| C-01 | Si las filas suben un poco, se ignora un toque en el centro de la serie siguiente | En Chrome | Corregido |
| C-02 | En la última serie, un doble toque algo desviado añade un calentamiento | En Chrome | Corregido |
| C-03 | El servidor simulado no miraba los datos que viajan | Estropeando esos datos: ahora las pruebas fallan | Corregido |
| R-03 | El banco podía esperar sin límite a un navegador que no contesta | Con un navegador que no contesta | Corregido, con F-03 |
| R-04 | Al salirse de «Saltar» se podía marcar la serie que asoma por encima | En Chrome | Corregido |
| E-01 | La causa de S-04 se daba por más segura de lo demostrado | — | Redactado de nuevo (abajo) |

## Cuarta auditoría, sobre el tercer intento: NO APROBADO
| Id | Hallazgo | Comprobado | Qué se ha hecho |
|---|---|---|---|
| F-01 | Al desmarcar una serie, el segundo toque marca la siguiente, que estaba tapada por el descanso | En Chrome | Corregido. La versión publicada sí lo protegía |
| F-02 | Este informe describía mal las diferencias con la versión publicada | Leyendo las dos | Corregido. Además se vuelve a proteger lo que no es un botón, como la casilla de calentamiento |
| F-03 | Quedaban esperas sin límite al conectar con el navegador y al cerrarlo | Provocándolas | Corregido: esas esperas, y las de abrir y cerrar el servidor de pruebas, tienen límite |
| R-05 | «Ya no influye» era demasiado rotundo en R-01 | — | Redactado de nuevo (arriba) |
| R-06 | Ninguna prueba vigilaba el sitio que ocupaban «Saltar» y «Reanudar» | Quitándolo | Corregido |

## Quinta auditoría, sobre el cuarto intento: APROBADO CON CORRECCIONES
| Id | Hallazgo | Comprobado | Qué se ha hecho |
|---|---|---|---|
| Q-01 | Si las filas se mueven 1 o 2 px, se podía marcar una serie en un punto que antes era un hueco | Prueba del filtro | Corregido |
| Q-02 | Quedaba una espera sin límite al preparar el servidor de pruebas | Provocándola | Corregido |
| Q-03 | La prueba del teclado no incluía «Saltar» | Quitando esa protección | Corregido |
| R-07 | `tapTwice` mira qué hay bajo el dedo justo antes del toque, no después | — | Se deja: exigiría un cambio de pantalla en ese instante |
| R-08 | Solo se tiene en cuenta lo que tapa la franja de abajo, no la cabecera | — | Se deja: Codex no encontró ninguna secuencia que lo provoque |

## Regla actual
Al pulsar «Hecha», «Saltar», «Cerrar aviso» o el «Reanudar» de abajo se anota dónde ha tocado el dedo, qué sitio ocupaba el botón y qué tapaba la franja de abajo. Si es «Hecha», también dónde está cada una de las demás. Durante 600 ms se ignora:
1. el mismo botón;
2. «Saltar» o «Cerrar aviso»;
3. cualquier otra cosa, si el dedo sigue a menos de 30 px del primer toque o dentro del sitio que ocupaba el botón pulsado.

La excepción a la tercera son dos «Hecha» seguidas: la segunda vale si ese punto ya era suyo, estaba a la vista y no se ha movido más de 2 px. Los toques sin posición (teclado) solo cumplen las dos primeras. La espera termina antes si se toca otro botón o enlace y ese toque se atiende.

**Frente a la versión publicada cambian tres cosas:**
- **Atiende** la «Hecha» de al lado si ya estaba ahí, quieta y a la vista (A-01).
- **Ignora** lo que llega al sitio del botón pulsado aunque el dedo se haya desviado 30 px o más (A-02).
- **Tocar otro botón termina la espera** (A-03). Por ejemplo, «Hecha», «+15» y «Saltar» en menos de 0,6 s: la publicada ignora «Saltar» y ahora se atiende.

## Cambios
| Archivo | Cambio |
|---|---|
| `src/features/workouts/repeat-tap.ts` | La regla anterior. Es el único cambio en la app |
| `tests/repeat-tap.test.ts` | De 7 a 32 pruebas. Cada toque lo recibe el botón que haya de verdad en ese punto, y se vigilan los límites exactos |
| `tests/browser/rest.test.ts` | De 19 a 30 pruebas: bordes, desvíos, pantalla de 320 px, desplazamientos pequeños, última serie, serie tapada, varias seguidas con comparación, y descanso que sigue por donde iba tras recargar (con menos de 2 s de margen) |
| `tests/browser/browser.ts` | Recoge todo aunque falle un paso, no espera sin límite, limpia entre pruebas sin página abierta y espera a que la pantalla cambie antes del segundo toque |
| `tests/browser/doubles.tsx` | El servidor simulado trata versiones y reintentos como la base de datos, y guarda los datos que viajan |
| `tests/browser/page.tsx` | Opción de tener una sesión anterior |

## Comprobaciones
| Comprobación | Resultado |
|---|---|
| Pruebas de C-01, C-02 y R-04 con el segundo intento, y de F-01 con el tercero | Fallan en Chrome, las cuatro |
| Comparación con la versión publicada, por cálculo: 14,7 millones de pares de toques, a los dos anchos, con filas que suben o bajan y con la franja | Ninguna diferencia fuera de las dos primeras de arriba. La tercera, con pruebas del filtro |
| Cambiando cada parte de la regla y sus límites (22 variantes) | Siempre falla alguna prueba |
| Pruebas de navegador sin el filtro | Fallan 18 de 30: detectan su ausencia |
| Enviando mal al servidor si la serie está hecha | Falla la prueba de guardado |
| Siete fallos provocados al preparar, arrancar, conectar, usar y cerrar el navegador y su servidor | Avisan y no dejan procesos ni perfiles |
| Lint, tipos, pruebas y compilación | Los cuatro pasos de `npm run check`, correctos: 943/943 pruebas en 38 archivos. Las pruebas se pasaron en tres partes a la vez. Variables ficticias, sin conexión a Supabase |

`tapTwice` da la hora dentro del propio toque. Sirve para comprobar el filtro, no para medir la velocidad real de un iPhone.

## S-04, causa probable (sin corregir)
Al preparar estas pruebas se ha reproducido el aviso falso «También se cambió en otro dispositivo»: 5 de 24 intentos con el equipo cargado. En los cinco, el segundo cambio de la serie salió con la versión anterior y sin referencia al primero.

El mecanismo que encaja: un cambio se envía 0,6 s después del último toque. Cuando el servidor lo confirma, se retira de la cola; si se vuelve a tocar esa serie (por ejemplo, «Saltar») antes de que la pantalla use la versión nueva, `saveSet` toma la antigua (`use-workout.ts`). Falta reproducir esa secuencia paso a paso para darla por segura.

No se pierden datos, pero hay que elegir en el aviso. No depende del filtro: ese código no ha cambiado. No se corrige aquí porque afecta al guardado. La prueba de «Saltar» espera al guardado para no toparse con él.

## No probado
- La corrección en el iPhone, Safari ni VoiceOver.
- Abrir o recargar la aplicación sin red en estas pruebas: usan la página ya abierta.
- Medidas con texto ampliado.

## Riesgos pendientes
- Un doble toque que se desvía 30 px o más y además se sale del botón pulsado puede actuar sobre lo que haya debajo. Ya pasaba en la versión publicada.
- Un doble toque en el borde entre dos series quietas puede marcar las dos: no se distingue de dos toques a propósito.
- Un toque voluntario se ignora si llega en menos de 0,6 s, junto al primero, y cae en otro tipo de botón o en una serie que estaba tapada o se acaba de mover hasta ahí. Ya pasaba, salvo cuando el dedo se desvía 30 px o más dentro del sitio del botón pulsado.
- «Saltar» pulsado a propósito menos de 0,6 s después de marcar se ignora, salvo que se haya tocado otro botón entre medias.
- Sin Chrome ni Edge, `npm run check` falla. Es intencionado.

## Tareas manuales del propietario
1. Poner `claude/cronometro-2` como rama de `gympro-pruebas` en Vercel y desplegarla (no tocar `gympro`).
2. En el iPhone: marcar varias series muy seguidas, y repetir el doble toque abajo del todo y en «Cerrar aviso».
3. Si va bien, autorizar la publicación en `main`.

## Verificación de Q-01 a Q-03 por Codex: APROBADO
Sin defectos pendientes dentro de lo revisado. Lo comprobó ejecutando el filtro y sus 32 pruebas en memoria, y leyendo el resto. No ejecutó las pruebas de navegador ni la compilación: esos resultados son de Claude.

---

# Cronómetro de descanso: doble toque y pausa · 2026-12-24

> Informe del cambio publicado en `6c464b0`. La auditoría posterior no lo aprobó: ver arriba. Se corrigen aquí dos frases inexactas.

**Fase / tarea:** correcciones T-01, T-02 y Q-01 de la auditoría integral.
**Rama y commits:** `claude/cronometro`, desde `6f2b603`: `4ab1f25` (arreglo) y `6c464b0` (pruebas en navegador). En `main` y publicado el 2026-12-24 con autorización del propietario.
**Estado:** publicado antes de la auditoría independiente, que después dio **NO APROBADO**.

## Objetivo
Que cada serie marcada conserve su descanso, y que en pausa se vea por qué no empieza.

## Causa
- **T-01.** «Saltar» aparece en la misma columna que «Hecha», y las filas pueden subir justo después de marcar. Un segundo toque sin querer saltaba el descanso, desmarcaba la serie o marcaba la siguiente. Dos toques en «Saltar» marcaban la fila de detrás.
- **T-02.** En pausa no se crea descanso, y el único aviso estaba arriba, fuera de la vista.

Está reproducido en Chromium. Que fuera la causa de lo observado en el iPhone del propietario es la explicación con más respaldo, no un hecho demostrado.

## Cambios
| Archivo | Cambio |
|---|---|
| `src/features/workouts/repeat-tap.ts` (nuevo) | Reconoce el toque repetido: durante 600 ms ignora otro toque en el mismo botón, a menos de 30 px del primero o en «Saltar» |
| `src/features/workouts/logger.tsx` | Aplica el filtro a la pantalla del entrenamiento y muestra la franja de pausa en lugar de la tarjeta de arriba |
| `src/features/workouts/rest-timer.tsx` | Franja `PauseBar`, en el sitio del cronómetro, con «Reanudar» y el error si no se puede |
| `src/features/workouts/exercise-card.tsx` | Una línea: identifica el botón «Hecha» |
| `tests/repeat-tap.test.ts` (nuevo) | 7 pruebas del filtro |
| `tests/browser/` (nuevo) | 19 pruebas con toques de dedo simulados sobre la pantalla real, con datos inventados |

Sin cambios en base de datos, cola de guardado, acceso, service worker ni dependencias.

## Decisiones
- El primer toque actúa al instante. Después de «Hecha», «Saltar» o «Reanudar» se ignoran durante 600 ms los toques en el mismo botón, a menos de 30 px o en «Saltar», aunque entre medias haya otro válido (A-03).
- **En pausa se pueden seguir marcando series.** Reanudar necesita conexión, y bloquearlas impediría apuntar sin cobertura.
- No se ha tocado `visualViewport` ni el posicionamiento: no había pruebas de que hiciera falta.
- Las pruebas de navegador usan el Chrome o Edge instalado y el Vite que trae Vitest, sin dependencias nuevas.

## Comprobaciones
| Comprobación | Resultado |
|---|---|
| Pruebas de navegador con el código sin corregir | Fallan 12 de 19, por el motivo esperado |
| Las mismas con el arreglo | 19 de 19 |
| `npm run check` | Lint, tipos, 907/907 pruebas en 38 archivos, ninguna omitida, y compilación correcta |
| App compilada con el SQL de las migraciones en PGlite, en local | 10/10: doble toque, guardado único, recarga, «Saltar», pausa, reanudar y desmarcar |
| Campo enfocado, antes y después, en Chromium | Con un toque, misma posición del cronómetro. Sin teclado real |
| Aspecto del aviso a 393 px, y a 320 px en claro con error | Sin desplazamiento horizontal |
| iPhone, antes de publicar | Siete pasos correctos, según el propietario: doble toque, saltar, desmarcar, teclado abierto, pausa, reanudar y bloqueo de 20 segundos |
| Web publicada, sin iniciar sesión | Sirve el código nuevo; `/login`, `/sin-conexion`, el manifiesto y `sw.js` responden 200 |
| Cuentas reales, después de publicar | Historial y rutinas correctos en los dos móviles, según el propietario |

## Pruebas que no se ejecutaron
- Sonido al terminar el descanso y uso sin conexión en el iPhone. Sin conexión solo está probado en Chromium.
- `npm run copia` y `npm run verify:*`: trabajan contra el Supabase real y no estaban autorizados. No había migraciones.
- El panel de Vercel no se consultó. La publicación se comprobó en la propia web.

## Riesgos pendientes
- «Saltar» pulsado a propósito menos de 0,6 s después de marcar se ignora, y hay que repetirlo.
- Si las filas se mueven y el dedo se desvía 30 px o más, el segundo toque marca otra fila (A-02). Y dos series marcadas deprisa por los bordes pueden quedarse en una (A-01).
- Si falla «Reanudar», la franja crece y puede tapar unos 23 px de «Cancelar entrenamiento» al final de la página.
- Sin Chrome ni Edge, las 19 pruebas de navegador se omiten, y Vitest lo indica.
- Siguen abiertos S-01 a S-07 ([PROGRESS.md](PROGRESS.md)).

## Volver atrás
Vercel → `gympro` → **Deployments** → **Instant Rollback**. La versión anterior es `6f2b603`, que tiene la misma cola de guardado y la misma base de datos, así que no le afecta S-02. Ese riesgo solo existe al volver a `3a20c9b`.

## Tareas manuales del propietario
1. Comprobar en el iPhone el sonido al terminar el descanso y un entrenamiento sin conexión.
2. Decidir qué se hace con los siete archivos del diagnóstico en `codex/cierre-f`.

---

# Avance local · 2026-12-15

El [relevo de cierre F](docs/cierre-f.md) recoge también las huellas del parche de cola recibido. Revisar los conflictos con el mismo identificador y el orden de los pendientes ante lecturas fallidas.

**Cierre F · sin aprobar ni publicar.** Comparar con la copia sin commit de `codex/rescate-borradores`. Revisar el desplazamiento solo al marcar una serie con descanso, el foco de teclado y la correspondencia del nombre accesible con el contador visible. [Relevo de F](docs/cierre-f.md).

**Candidata conjunta `codex/rescate-borradores` · APROBADO para el relevo a Claude.** La revisión independiente del rescate se suma a las de Marcador A–D y E. El equipo de programación obtuvo 866/866 pruebas y la PWA superó 3/3 recorridos en Chrome Windows con cambios ya encolados. Quedan pendientes los iPhone y la decisión de Jaime. Sin autorización para commit, integración, publicación ni servicios remotos. [Relevo vigente y evidencias](docs/rescate-borradores.md).

## Archivo histórico · estados anteriores

### Marcador E antes de su revisión independiente

Propuesta separada en `codex/marcador-e`. Revisar contra la copia sin commit de `codex/avance-local`, incluidos los archivos nuevos. Comprobar especialmente el retorno del foco, el acceso a avisos de guardado y la conservación de opciones al cerrar, mover, plegar o revisar borradores. La aprobación previa de A–D no incluye E. [Informe para el auditor](docs/marcador-e-relevo.md).

## Base de A–D

**15 de diciembre · APROBADO para el relevo a Claude.** La revisión independiente cubre las correcciones de tarjetas A–D de `codex/avance-local`. Jaime aún debe decidir. No hay autorización para hacer commit, fusionar ni publicar. La candidata E de `C:\Users\jaime\.codex\worktrees\marcador-e\GYMPRO` queda fuera del veredicto.

**Riesgo medio confirmado que requiere decisión antes de publicar.** El auditor lo reprodujo en la entrega 1 congelada y en la candidata. Si falla la lectura del almacenamiento al guardar el segundo de dos borradores de opciones, se vuelven a montar las tarjetas y se pierden ambos borradores sin entrar en la cola. Aparece el aviso de cambio no apuntado, pero después se puede permitir finalizar. Ver `src/features/workouts/use-workout.ts`, líneas 389 y 424. El plegado normal sí conserva los borradores. El motor sigue intacto.

El auditor comprobó en memoria dos borradores, el plegado, ambos clics de finalización, la salida de la corrección del historial, guardar uno y descartar otro, cambios externos, la desactivación de la confirmación de eliminación al plegar y los decimales. Verificó medidas y capturas. Programación obtuvo 172/172 pruebas dirigidas y 859/859 en el control completo. Las huellas coinciden con la revisión de `logger.tsx` (`e64889a6c476`), `exercise-card.tsx` (`c11ecb91d28f`), `number-input.tsx` (`6144ed836849`) y `tests/save-flow.test.ts` (`880016438ac8`).

**PWA del 15 · 3/3 en Chrome 158 para Windows.** La compilación local `CGNw5-BsOhMlZuVXLdInP` conservó las cinco operaciones ficticias pendientes con el service worker real en instalación limpia, actualización desde entrega 1 y actualización interrumpida. El archivo incompleto quedó fuera de la caché. Los recorridos no cubren la instalación en el sistema operativo, iOS, hardware, autenticación ni sincronización remota. [Informe de la PWA](C:/Users/jaime/Documents/GYMPRO-evidencia-avance-local-2026-12-16/prueba-pwa/candidata-15/INFORME.md).

Los archivos sin seguimiento son imprescindibles. Dirección verificó la coincidencia del texto OFL con ambas familias normalizando espacios y saltos, sin afirmar identidad binaria. Pendientes las pruebas en ambos iPhone. [Relevo y texto para Claude](docs/relevo-claude-2026-12-16.md).

## Antecedentes

**15 de diciembre · Marcador A–D antes de la revisión dirigida.** La auditoría adicional de la versión previa dio **APROBADO CON CORRECCIONES** para el relevo. Se bloquea la finalización y la salida de la corrección del historial mientras haya borradores de opciones, también plegados. Se corrigió el recorte de pesos largos. 172/172 pruebas dirigidas y `npm run check` completo con 859/859 pruebas. Chrome aislado comprobó la recuperación, el cierre y la lectura a 320, 360, 390 y 393 px. Los borradores viven en memoria hasta resolverlos. Pendientes los dos iPhone y la decisión de Jaime. Sin autorización para publicar. [Pruebas, límites y capturas](docs/relevo-claude-2026-12-16.md).

**15 de diciembre · Candidata local.** Licencia común de Barlow incorporada y guía para los dos iPhone preparada. Las pruebas físicas esperan un entorno aislado confirmado. Dirección confirmó la coincidencia del texto de licencia normalizado. Sin cambios en la entrega 1 congelada ni autorización para publicar. [Guía](docs/prueba-iphone-2026-12-16.md) · [Procedencia y comprobación](docs/relevo-claude-2026-12-16.md)

**APROBADO · Revisión independiente final dirigida.** El auditor dio el visto bueno a las dos correcciones de la candidata para el relevo a Claude, sin nuevos bloqueos. El parche congelado de entrega 1 sigue separado. No hay autorización para hacer commit, fusionar ni publicar.

El auditor comprobó en memoria la pausa, la lectura antigua, la edición local, la reanudación remota con 24 segundos más, la reanudación local y el aviso largo. Revisó las capturas a 320 px. Las 855 pruebas y la ejecución en Chrome corresponden a programación. El auditor no las repitió. Se mantiene la cautela si la pausa remota suma cero segundos. Quedan pendientes los dos iPhone y la aprobación de Jaime.

## Corrección de la candidata tras la revisión independiente

Jaime comunicó **APROBADO CON CORRECCIONES** para la versión previa de 852 pruebas. El informe recibido no encontró bloqueos nuevos de guardado y señaló un defecto nuevo en FUT-001. Es independiente del parche de orden de entrega 1, cuyos archivos se conservan idénticos.

- Reproducido en Chrome aislado con la API y las respuestas del servidor sustituidas. Tras pausa confirmada, lectura fallida y reanudación remota con 24 segundos más, quedaba una sola solicitud. Ahora hay dos y una liberación. Las notas locales y una lectura antigua no reactivan la pantalla. Si la pausa suma cero segundos se espera una señal inequívoca, como reanudar aquí.
- A 320 px las dos decisiones del conflicto largo son accesibles. Se detectó además que, al editar notas, un fallo de escritura dejaba el aviso fuera de vista. La cabecera ahora conserva visible el aviso original si cabe. Si coinciden avisos más largos que el espacio reservado, se permite recorrerlos completos.
- 168/168 pruebas dirigidas y `npm run check` con 855/855 en 35 archivos, lint, tipos y compilación correctos. `git diff --check` limpio. Pruebas anteriores de Chrome repetidas sin errores. [Relevo, capturas, licencias y limitaciones](docs/relevo-claude-2026-12-16.md).

## Candidata anterior

Candidata de programación en `codex/avance-local`, antes de la revisión independiente. El [relevo a Claude](docs/relevo-claude-2026-12-16.md) separa el parche congelado de entrega 1, FUT-001 y la presentación de Marcador A–D. Los informes anteriores que siguen pertenecen a la copia de partida.

- La cola y la prueba de orden coinciden byte a byte con entrega 1. Se conserva el estado de guardado de esa entrega en una sola instancia. No se modificó el motor.
- Pantalla encendida opcional por cuenta y dispositivo. Se probaron con dobles las denegaciones, promesas tardías, limpieza, pausa, cambio de cuenta, visibilidad, falta de soporte y bloqueo del almacenamiento.
- Al recuperar Dominadas 4/4 se abre Remo si nadie ha interactuado. La edición manual, el foco y el plegado conservan la selección. Comprobado en Chrome aislado con cola local y datos ficticios.
- Últimas pruebas dirigidas 165/165. `npm run check` final con lint, tipos, 852/852 en 35 archivos y compilación correcta. Sin pruebas en dispositivos físicos, VoiceOver, instalación real de PWA ni servicios remotos. Sin publicación.

# Entrega 1 · Corrección de la semilla 2525 · 2026-12-14

Pendiente de revisión de Claude y decisión del propietario. Rama local `codex/entrega-1`, HEAD `f8cdc6d`. El informe siguiente corresponde al parche previo de `waits`, que se conserva. Su veredicto no cubre esta ampliación.

Con A ya guardado, añadir B y C sin conexión y cambiar primero el descanso de C a 60 s y luego el de B a 90 s renovaba los identificadores. Al guardar, `merge` enviaba B al final. El servidor asignaba posición por llegada y la pantalla acababa en «Guardado» con A-C-B y sin pendientes.

Ahora `merge` conserva la cola local si la lectura es íntegra y la secuencia completa de identificadores de operación coincide con la base. Esto respeta también la posición que da `enqueue` a bajas y reordenaciones. Si difieren los identificadores o la lectura está dañada, sigue la combinación anterior. No cambia el formato ni se reconstruye el orden de colas ya invertidas.

- Las dos regresiones nuevas de `tests/send-order.test.ts` fallaron antes del cambio con C-60, B-90. Guardan y releen cada edición, con escritura normal y con fallo y recuperación, y comprueban el envío de B antes de C.
- Simulador adaptado en memoria, una pestaña, PGlite local, datos ficticios, 24 pasos por modo (`net` y `disk`). Antes de ampliar `merge`, 2525 falló en ambos modos. 333, 844, 1776 y 2782 dieron `order:changed` en ambos y 1022 solo en red.
- Tras el cambio, esas seis semillas y 2067, 2920, 1403, 402 y 1373 terminaron en ambos modos con estado `saved`, cola vacía y sin diferencias detectadas (22/22). En 2525 el orden fue A-B-C con descansos 90, 90 y 60 s.
- El primer `npm run check` detectó una implementación incompleta de Storage en la prueba. Corregida, la repetición superó lint, tipos, 825 pruebas en 33 archivos y compilación.

Muestra dirigida. Sin campaña masiva, navegador, móviles, dos pestañas reales ni servicios remotos. Siguen pendientes los límites del informe anterior sobre rechazo definitivo y capitalización de UUID. Sin commit ni publicación.

---

# Arreglo del orden de envío sobre la entrega 1b

2026-12-14 · Rama local `codex/entrega-1` desde `f8cdc6de94e9c889958bc84e371dd4ee5b9735b7`. Sin commit ni publicación del arreglo. Se verificaron los cuatro archivos de Claude antes de actualizar estos dos documentos.

Al editar un ejercicio nuevo sin conexión, su alta podía quedar detrás de sus series o del orden que lo nombraba. Solo cambia `waits` en `src/features/workouts/queue.ts` (blob `0c1e0217696e7756d13afe28f8b2c5498708d9c5`). La primera operación del ejercicio determina si hay que esperar. Así una edición atrasada detrás de una baja no bloquea la serie que la baja necesita. Sin migraciones ni cambios de formato.

## Verificación local de Codex

- `npm run test -- tests/send-order.test.ts --reporter=verbose` superó los siete casos del archivo nuevo (blob `bc5526003e314e12f99d9915b564db8e745f5e6f`), incluidas colas antiguas, alta en conflicto y edición tras una baja.
- `npm run check` superó lint, tipos, 823 pruebas en 33 archivos y compilación. Dependencias locales copiadas con idéntico lockfile. `git diff --check` correcto.
- Comparación acotada con PostgreSQL en memoria (PGlite), datos ficticios y React simulado. Se adaptó en memoria `b1/tests/zz-fuzz.test.ts` para repetir solo seis semillas de una pestaña, 24 pasos, en modos de red y disco. Se desactivó la caché de módulos de Vitest y se comprobó la versión con una serie delante de su alta. Se descartó la primera comparación por reutilización de caché.

| Semilla | Base f8cdc6d | Con arreglo |
|---|---|---|
| 2067 y 2920 | Una o tres series en conflicto tras editar el descanso del ejercicio nuevo | Guardado correcto |
| 1403 | Orden distinto con cola vacía y estado Guardado tras reordenar, añadir otro ejercicio y editar el primero | Orden correcto |
| 402 | Baja de serie pendiente por conflicto | Guardado correcto |
| 1373 | Seis pendientes en disco, correcto en red | Guardado correcto |
| 844 | Conflicto de orden al reordenar y quitar un ejercicio | Sigue pendiente de decisión en ambos modos |

Con el parche, 10 de 12 terminaron con cola vacía, estado Guardado y sin diferencias detectadas por el simulador. Los otros dos mostraron el conflicto de orden. El simulador solo contrasta el contenido final completo de los campos que verifica cuando la cola queda vacía. Esta muestra dirigida no acredita la ausencia de pérdidas en general.

## Evidencia anterior y límites

Claude comunicó que en navegador con servidor simulado el ejercicio salió antes que su serie. También comunicó 6 casos de red y 5 de disco por 3.000 con una pestaña, frente a 31 y 21 en la base. Con dos pestañas comunicó 0 y 19 en ambas versiones. En la carpeta temporal se encontraron los resúmenes de la base, sin el desglose equivalente del parche. Con dos pestañas y disco, el registro de la base agrupa ocho avisos de Guardado con cola, seis bajas de altas sin enviar y cinco diferencias de notas. No se repitieron esas tandas ni se verificó que los 19 casos sean idénticos.

La revisión previa de Codex del arreglo fue **aprobado con correcciones**. Tras el rechazo definitivo de un alta, una baja de serie puede adelantarse al alta renovada, sin pérdida demostrada. Un UUID escrito con distinta capitalización puede eludir la espera. No consta que la app lo genere normalmente. Ambos casos quedan fuera del parche recuperado.

Sin nueva prueba de navegador, móviles, Safari, dos pestañas reales ni Supabase real. Pendiente de decisión del propietario sobre los riesgos y el commit. Publicar requiere autorización aparte, revisión y copia previa según [la guía](docs/publicar.md). Entrega 2 en pausa.

---
# Entrega 1b del guardado: no perder ni pisar

2026-12-13 · rama `claude/guardado-fiable`, base `cd0e5a2`. **Aprobada por el propietario y en commit; sin subir y sin publicar.** La primera auditoría independiente la declaró no aprobada (D01 a D12) y se corrigieron D01 a D04; la segunda dejó D03-R1 y D04-R1; corregidos estos, **el veredicto técnico de Codex es APROBADO**. Plan: [plan v2](docs/plan-guardado-v2-2026-12-12.md), reglas 1, 3, 4, 5, 7 y 9. Sin migraciones; el formato de lo guardado en el móvil solo gana un campo opcional.

## Veredicto final de Codex: APROBADO
Auditoría independiente, en solo lectura, de las correcciones D03-R1 y D04-R1:
- Ejecutó por su cuenta las 816 pruebas de los 32 archivos: todas correctas.
- Repitió los dos defectos originales y confirmó que están corregidos.
- Cargó el código de la versión publicada (`3a20c9b`) y generó 48 operaciones de los seis tipos de cambio: las 48 pasan la validación de la cola y la acción de guardado, con el servidor simulado.
- No encontró incompatibilidades bloqueantes, ni un debilitamiento material de las pruebas anteriores, ni regresiones funcionales en la cobertura de la 1a y la 1b.

D05 a D12 siguen en sus entregas.

## Mejoras pendientes (sin implementar)
Observaciones menores de Codex, no bloqueantes, registradas por decisión del propietario:
1. `tests/save-change.test.ts`: el ejemplo de `weight_required` usa una serie con peso y sin completar; debería ser una serie completada y sin peso.
2. `tests/save-flow.test.ts`: tras recargar, comprobar también el contenido de lo pendiente y no solo cuántas entradas hay o cuáles son.

## Correcciones tras la auditoría independiente (D01 a D04)
| Hallazgo | Qué pasaba | Qué hace ahora |
|---|---|---|
| D01 | Descartar sin poder leer la nube dejaba en pantalla el valor descartado, que podía volver a enviarse con el siguiente cambio | Primero se lee el servidor; si falla, no se descarta nada. Lo que se cambie mientras se consulta se conserva, y si lo elegido ya no es lo mismo tampoco se descarta. Al descartar opciones de un ejercicio, su tarjeta se rehace |
| D02 | Una lectura atrasada podía pisar otra más nueva | Las lecturas se numeran y una respuesta más antigua que la ya atendida se ignora entera |
| D03 | Un descarte se daba por hecho aunque no quedara escrito en el dispositivo | Solo es definitivo si queda escrito (o si lo descartado solo vivía en la pestaña); si no, no cambia nada y se avisa. En «Entrenar», en el entrenamiento abierto, al quitar lo que ya no tiene destino y con los datos ilegibles |
| D04 | Una operación mal formada pasaba la validación y podía romper la pantalla o el envío | Se valida entrada por entrada según su tipo. La que no vale se aparta sin borrarla y las demás siguen. Las colas de la versión publicada se siguen aceptando |

D05 a D12 siguen en las entregas ya planificadas. Al corregir D04 apareció y se arregló otro fallo: quitar un ejercicio con un cambio de orden antiguo (sin el orden previo) rompía la pantalla.

Límites de estas correcciones:
- **Descartar ahora necesita conexión**, salvo que el entrenamiento ya no exista.
- Los avisos nuevos usan el cuadro de diálogo del navegador (así no se toca `sync-status.tsx`).
- Borrar una serie o un ejercicio mientras el dispositivo no deja escribir sigue siendo un cambio normal: vive solo en la pestaña y se avisa (entrega 4).
- Una entrada apartada por dañada no se puede recuperar desde la app: se conserva en el dispositivo hasta que la persona la borre. Las que dependían de ella pueden pedir una decisión.

## Correcciones tras la segunda auditoría (D03-R1 y D04-R1)
| Hallazgo | Qué pasaba | Qué hace ahora |
|---|---|---|
| D03-R1 | Si el almacenamiento dejaba de responder justo después de leerlo, el descarte se daba por hecho, el cambio desaparecía de la pantalla y volvía al recargar | Solo se da por hecho si queda escrito o si se puede volver a mirar el dispositivo y ya no está. Si no, se conserva y se avisa («este dispositivo no deja leer lo pendiente») |
| D04-R1 | Un envío con `data: {}` llegaba a la base de datos, que toma lo que falta por vacío: una serie de 60 kg × 8 quedaba sin peso, sin repeticiones y sin completar | Cada tipo tiene que llevar todos sus campos, con su tipo y, si la fila está apuntada al lado, con sus mismos valores. Se comprueba al leer la cola y otra vez en el servidor de la app. La operación que no cumple no se envía y se conserva apartada |

Ambos se reprodujeron antes de corregirlos (35 pruebas en rojo; D04-R1, también contra la base de datos en local). Las colas de la versión publicada se siguen aceptando: las series y los ejercicios siempre llevaron todos sus campos.

Límites:
- La comprobación está en la app. La función `apply_workout_change` de la base de datos sigue aceptando datos incompletos de quien la llame directamente con su propia sesión; endurecerla necesita una migración, no autorizada.
- Una operación alterada de forma coherente (datos y fila a la vez, o unas notas vaciadas) no se distingue de un cambio hecho a propósito.
- Si el dispositivo no deja leer, no se puede descartar hasta que vuelva a dejar.
- Varias pruebas anteriores usaban operaciones con `data` vacío o parcial, que la app nunca apunta; ahora llevan los datos completos.

## Riesgos que quedan resueltos
| Riesgo | Qué hace ahora |
|---|---|
| Descartar las opciones de un ejercicio borraba sus series pendientes (P7) | Un descarte solo quita ese cambio. Si lo rechazado es el alta del ejercicio, el botón se llama «Quitar el ejercicio» y dice cuántas series se pierden |
| Quitar un ejercicio eliminaba de la cola series sin enviar (P7b) | El borrado va detrás: primero salen el alta y las series. Solo se quita todo si es seguro que nunca salió del móvil |
| «Guardar lo mío» forzaba y podía pisar algo no visto (P6) | No existe «forzar». Cada resolución es un envío nuevo sobre lo que enseña la tarjeta, que enseña todo lo que se va a sustituir (N3) y no se ofrece sin haber leído el servidor |
| Un formulario abierto guardaba valores viejos con la versión nueva (P15) | Recuerda la versión con la que se abrió |
| Con una petición en curso se perdía o cambiaba lo pendiente (N8) | Lo enviado no se toca: lo nuevo va en otra entrada detrás y se envía cuando la primera responde |
| Se podía descartar un envío sin respuesta (N5) | No se ofrece. Si el entrenamiento ya no existe, «Entrenar» enseña todo antes de descartar, y solo descarta lo enseñado |
| Lo ilegible o una lectura fallida acababan en borrado (P1, P2) | Lo ilegible se aparta; sin poder leer no se escribe, ni se envía, ni se apunta |
| La copia en memoria pisaba lo de otra pestaña (P3) | Lo ajeno va delante; lo ya resuelto por otra pestaña no vuelve |
| Relevo forzado entre pestañas | Eliminado: la segunda espera a que se cierre la primera |

Con mala cobertura se puede seguir entrenando: todo queda en el móvil y se envía al volver la red, también si la app se cierra entre medias.

El aislamiento de cuentas de la 1a se mantiene (sus pruebas pasan).

## Dos decisiones que conviene revisar
- **Sin poder leer el almacenamiento del móvil, lo que se escribe no se apunta** y la app lo dice («No se puede leer lo pendiente»). Es la regla 1 del plan al pie de la letra; el borrador sin guardar es de la entrega 4. No se ha visto ocurrir en un navegador real.
- **Desviación del plan (P3):** cuando dos pestañas tocan lo mismo sin verse (solo posible si una no pudo escribir en el móvil), el plan decía enseñarlo como conflicto al momento. Ahora decide el servidor y el aviso sale cuando responde. La versión anterior (marca «en este dispositivo») provocó cuatro defectos en la auditoría.
- **Un cambio rechazado** por no poder leer deja el campo como estaba y un aviso hasta pulsar «Entendido».

## Lo que depende de las siguientes entregas
| Entrega | Sigue sin resolver |
|---|---|
| 2 (app preparada y migración) | Una petición atrasada recrea lo borrado o devuelve notas u orden anteriores (N7, P9); algo ya aplicado sale como conflicto si el entrenamiento se cerró (P10); quitar un ejercicio borra sin avisar series de otro dispositivo sin peso ni reps (N1); reordenar mueve un ejercicio añadido fuera (N2) |
| 3 (conflictos) | Recuperar un ejercicio borrado (sus series se conservan, sin «Guardar lo mío»); parar el envío en el primer conflicto (hoy sigue con lo de otras filas); RIR/RPE con decimales de más (N4) |
| 4 (conservación en el móvil) | Si el móvil no deja **escribir**, lo pendiente vive solo en la pestaña (P4, P8) y se envía sin poder anotar en disco que sale (resto de P5: al reabrir todo cuenta como enviado); reintentos que saltan el límite (P14); copia sin conexión (N6, C6) |

## Comprobaciones
- `npm run check` completo (lint, tipos, 816 pruebas en 32 archivos y compilación normal con Turbopack): correcto. Antes de la 1b eran 649, antes de corregir D01 a D04 eran 734 y antes de D03-R1 y D04-R1, 776.
- D03-R1 y D04-R1 en el navegador, contra un Supabase falso: editar y completar una serie, añadirla y borrarla, notas, opciones del ejercicio y quitarlo se envían como antes; una operación con `data: {}` dejada en el dispositivo queda apartada, con aviso y sin enviarse. Reordenar y el bloqueo del almacenamiento a mitad de un descarte solo están cubiertos por las pruebas.
- D01 a D04: las pruebas nuevas se vieron fallar antes de cada corrección; cubren recargas, fallos de almacenamiento seguidos y cambios posteriores. Se quitaron tres pruebas que describían el comportamiento defectuoso (descartar sin ver el servidor, C7 y P12) y se sustituyeron por las del comportamiento correcto.
- D01 a D04 en el navegador, contra un Supabase falso: descarte sin conexión (no descarta, avisa) y con ella (vuelve al valor de la nube); dispositivo que no deja escribir ni borrar (avisa y el cambio sigue tras recargar), también desde «Entrenar»; y formulario de opciones rehecho al descartar. El corte de conexión se simuló en la página y, como el panel no muestra cuadros de diálogo, se sustituyeron para leer su texto: su aspecto no se ha visto.
- El fallo de compilación de la 1a era del worktree, que no tenía `node_modules` (como en DISEÑO APP). Se instalaron con `npm ci --offline`, sin cambiar dependencias.
- Pruebas propias de la 1b: `tests/save-queue.test.ts`, `tests/save-flow.test.ts` y `supabase/tests/published-queue.test.ts` (una cola con la forma de la app publicada, enviada contra la base de datos en local). Vistas fallar antes de cada cambio.
- Navegador, contra un Supabase falso con datos inventados: petición colgada y recarga, conflicto y «Guardar lo mío», aviso de quitar ejercicio, dos pestañas, descarte desde «Entrenar» y lectura rota (el campo vuelve a lo apuntado). El recorrido de la petición colgada y el de «Entrenar» se hicieron antes de las correcciones de las auditorías.

## Auditoría de Codex (solo lectura)
Las seis primeras las pidió Claude durante el trabajo; la séptima, el propietario. Las seis primeras no vieron D01 ni D04.

1. No aprobado: nueve defectos (D1 a D9). Corregidos.
2. No aprobado: cuatro defectos en la mezcla entre memoria y dispositivo (B1 a B4), tres de ellos creados al corregir los anteriores. Se simplificó esa parte.
3. No aprobado: tres más (T1 a T3): un borrado que se llevaba una serie no vista, un borrado enviado antes que su alta y un campo que enseñaba un número no guardado. Corregidos.
4. No aprobado: uno (T4), dos correcciones seguidas acababan en dos series. Corregido.
5. **Aprobado**, sin otros bloqueantes. Codex no ejecuta la compilación.
6. **Aprobado** (veredicto final de Codex): revisión exclusiva del único cambio de código hecho mientras se esperaba el quinto veredicto, en `logger.tsx` (la clave que repinta las tarjetas pasó a cada tarjeta, para no chocar con el diseño). Sin regresiones y sin cambios en el guardado ni en el aislamiento de cuentas; al unirlo con el diseño, `logger.tsx` pasa de un conflicto a ninguno (la unión no se ha visto en pantalla). Las 734 pruebas, el lint, los tipos y la compilación ya se habían pasado con ese cambio, y el caso de lectura rota se repitió en el navegador.
7. **No aprobado** (auditoría independiente encargada por el propietario): D01 a D12. Corregidos D01 a D04.
8. Repetición de la anterior: D01 y D02 con valoración favorable; **D03-R1 y D04-R1 reproducibles**. Corregidos.
9. **Aprobado** (auditoría independiente de D03-R1 y D04-R1): detalle al principio de este informe.

## No probado
Móviles reales, iOS/Safari, Supabase real, dos pestañas reales con pérdida de cobertura a la vez, `next build` de producción en el navegador.

## Solapamiento con DISEÑO APP
No se ha tocado su rama. Las correcciones cambian una línea más de `logger.tsx` (la clave de las tarjetas) y la simulación se ha repetido. Una fusión simulada con lo que tiene en commit da conflictos solo en `sync-status.tsx`, `PROGRESS.md` y `REVIEW.md`; `logger.tsx` y `exercise-card.tsx` se unen solos (los dos, también con sus cambios sin commit). Al resolver `sync-status.tsx` hay que quedarse con el comportamiento de la 1b (avisos de lectura, «Guardar lo mío» con lo leído, «Quitar el ejercicio») y el aspecto del diseño. Además tiene cambios sin commit en `exercise-card.tsx`, `logger.tsx`, `sync-status.tsx`, `series-bar.tsx`, `globals.css`, `PROGRESS.md` y `REVIEW.md`; de ellos se han simulado `exercise-card.tsx`, `logger.tsx`, `sync-status.tsx`, `PROGRESS.md` y `REVIEW.md`, y pueden aparecer más conflictos cuando los cambie o confirme.

## Siguiente paso
El propietario aprobó la 1b y autorizó su commit. La 1a y la 1b se publican juntas, solo con permiso, cerrando antes la app en los dos móviles. Antes de programar la entrega 2: plan detallado, revisión de Codex y autorización del propietario.

---

# Entrega 1a del guardado: aislamiento de las dos cuentas

2026-12-12 · rama `claude/guardado-fiable`, base `a08955e`, en commit y **sin subir ni publicar**. Pendiente de la revisión del propietario. Plan: [plan v2](docs/plan-guardado-v2-2026-12-12.md).

## Defectos corregidos
| Defecto | Qué pasaba | Qué hace ahora |
|---|---|---|
| C1 | Un cambio que solo estaba en la memoria de la pestaña se perdía al pulsar «Continuar» tras un cambio de cuenta, aunque el aviso decía que estaba guardado | La pantalla se oculta sin borrarse, avisa de no cerrarla y el navegador pregunta antes de salir |
| C2 | Una respuesta atrasada de otra cuenta, o de una entrada anterior, podía reactivarla y borrar la copia sin conexión | Se descarta: cada entrada deja una marca distinta |
| C3 | Una lista antigua podía descartar pendientes de otra cuenta | No se muestra y el descarte se comprueba al borrar |
| C4 | «Cerrar sesión» desde un Perfil antiguo cerraba la sesión de la otra cuenta | No cierra nada; se comprueba en la pantalla y en el servidor |
| C5, C8 | Desde una pantalla antigua se podía crear o borrar entrenamientos, cambiar la contraseña o eliminar la cuenta de quien estuviera dentro | Toda acción que escribe exige el dueño de la pantalla |
| Hallados en las auditorías | Abrir la importación con otra cuenta borraba el borrador; una pantalla de un entrenamiento anterior podía borrar o pisar la copia del nuevo; un cierre atrasado arrastraba a su resumen | Un borrador por cuenta; la copia solo la quita o sustituye su entrenamiento o uno posterior; el cierre atrasado no navega |

Se conservan el formato de las colas y de la copia, y la base de datos no cambia (sin migraciones).

## Archivos
- Nuevos: `src/features/auth/{account-guard.tsx,account-mark.ts,leaving.ts,owner-db.ts,owner.ts}`, `src/app/auth/continuar/route.ts`, `src/features/offline/elsewhere-notice.tsx`, `src/features/routines/import/draft.ts`, `tests/accounts.test.ts`.
- Modificados: acciones de `auth`, `exercises`, `profile`, `routines`, `routines/import` y `workouts`; sus formularios y páginas privadas; `offline/{snapshot.ts,offline-copy.tsx,forget.ts}`; `workouts/{logger.tsx,pending.tsx,queue.ts,summary.tsx}`; `(privado)/layout.tsx`; `auth/logout/route.ts`; `components/notice.tsx`; `tests/{delete-account,replace-exercise}.test.ts`; `SECURITY.md`; `PROGRESS.md`.
- De la etapa 0, en un commit aparte: el plan, `docs/propuesta-migracion/` y las pruebas `repro-*`.

## Decisiones
- La marca de cuenta es una cookie legible (`gympro-cuenta`). Solo sirve para descartar pantallas antiguas; el control de acceso sigue siendo la sesión verificada y RLS.
- `proxy.ts` no la escribe: una petición atrasada podría pisar la de ahora.

## Comprobaciones
- `vitest run`: 582 de 582 (25 archivos) sin las pruebas de la etapa 0; con ellas, 649 de 649 (30 archivos). `npm run lint` y `npm run typecheck`: sin avisos.
- `next build --webpack`: correcto. El `build` de `npm run check` (Turbopack) no funciona dentro de este worktree anidado.
- Navegador, contra un Supabase falso con datos inventados: dos pestañas con cambio de cuenta, pestaña antigua bloqueada, «Continuar», cierre con dueño equivocado, pendientes conservados y enviados al volver, cambio solo en memoria, sesión sin marca, cierre de un entrenamiento. El bloqueo, la marca y «Continuar» se repitieron tras las correcciones.

## Auditoría de Codex (solo lectura)
1. No aprobado: cinco defectos y uno menor. Corregidos.
2. No aprobado: la copia sin conexión aún se podía pisar o borrar desde una pantalla antigua. Corregido.
3. Aprobado con correcciones: el cierre atrasado aún navegaba. Corregido.
4. **Aprobado**. El propietario autorizó después el commit; publicar sigue sin autorizar.

## No probado
Móvil real, iOS/Safari, `next build` de producción en el navegador, Supabase real. La carrera de una respuesta atrasada solo está probada con pruebas unitarias.

## Riesgos pendientes
- Una pestaña que aún ejecute el código anterior puede tocar lo guardado en el dispositivo hasta recargarse: al publicar, cerrar todas.
- Almacenamiento que deja leer pero no escribir ni borrar, o que falla al leer: puede bloquear a quien entra, tardar en ocultar otra ventana o conservar una copia cerrada. Sin reproducir en un navegador real.
- En iOS el navegador puede no preguntar antes de salir.
- Fuera de 1a: borrado de la copia antes de saber si el cierre funcionó (C6) y descarte no escrito dado por hecho (C7), de la entrega 4; y las peticiones atrasadas al servidor, de la 1b y la 2.

## Solapamiento con DISEÑO APP
No se ha tocado su rama. Comparten archivo: `entrenar/page.tsx`, `rutinas/[id]/page.tsx`, `rutinas/[id]/ejercicios/[itemId]/page.tsx`, `delete-account-form.tsx`, `exercise-browser.tsx`, `exercise-form.tsx`, `import-wizard.tsx`, `logger.tsx`, `summary.tsx`. Además tiene cambios sin commit en `logger.tsx` (junto a la función `Logger`, posible conflicto pequeño), `PROGRESS.md` y `REVIEW.md`. Con lo que tiene confirmado (`8292e3b`), una fusión simulada no da conflictos.

## Siguiente paso
Revisión del propietario. 1a se publica junto con 1b, que no está empezada ni autorizada.

---

# GYMPRO: cierre de la fase 6 e importación de rutinas

2026-12-10 · **publicada** desde `main` con el visto bueno de la revisión independiente ([informe de publicación](docs/informe-publicacion.md)). Lo que sigue es el informe previo a publicar.

## Correcciones tras la revisión independiente
| Punto señalado | Qué pasaba | Qué se ha hecho | Cómo se ha comprobado |
|---|---|---|---|
| Alias que asociaban ejercicios distintos | «Hip Thrust», «Lateral Raise», «Overhead Press», «Dips» y «Cable Kickback» elegían uno solo | Preguntan y ofrecen todas las variantes. Lo mismo con «Military Press», «Press militar», «Elevaciones laterales», «Rear Delt Fly», «Pájaros», «Crunch», «Incline Bench Press» y «Bent Over Row» | Pruebas nuevas en `tests/import-match.test.ts` (18 fallaban antes del cambio) y vista previa en el navegador |
| La eliminación de cuenta borraba datos antes de tiempo | `onSubmit={() => clearSnapshot()}` borraba la copia sin conexión aunque el intento fallara | Quitado. Solo se limpia en la pantalla de acceso, cuando el servidor ya ha eliminado la cuenta | Dos pruebas (contraseña mal y fallo del servidor) conservan entrenamiento y pendientes; fallaban antes |
| Fallos de limpieza ocultos | Un solo `try/catch` vacío; un error cortaba el resto sin decir nada | Cada parte se intenta por separado y, si alguna falla, aparece un aviso en rojo | Cuatro pruebas en `tests/forget-account.test.ts`. El aviso no se ha visto en un navegador |
| Configuración de producción | — | El propietario activó 2FA, desactivó el entrenamiento de IA y comprobó que no hay formas de pago. Las variables no se podían editar (Vercel no deja con las *Secret* que empiezan por `NEXT_PUBLIC_`), así que se desactivaron las vistas previas con **Only build production** | Capturas y confirmación del propietario. La cancelación de vistas previas se verá al subir la siguiente rama |
| Pruebas manuales | — | Con una cuenta temporal y con un Supabase temporal (dos apartados siguientes). Faltan los móviles: [guía, parte 4](docs/tareas-manuales.md) | Superadas |

**Decisión que conviene revisar:** «Bench Press», «press banca», «Romanian Deadlift» y «RDL» se siguen reconociendo solos como la versión con barra, aunque existe con mancuernas, porque el encargo original los puso como ejemplos que debían reconocerse. Si la IA indica otro material, se pregunta.

Resultados de esta ronda: `npm run check` sin errores, 458 de 458 pruebas en 23 archivos, `npm audit` 0 vulnerabilidades, búsqueda de secretos sin novedades. Sin dependencias, servicios ni migraciones nuevas.

## Pruebas del propietario con una cuenta temporal (2026-12-10)
En el PC, contra el Supabase real, con una cuenta creada para esto y borrada al terminar.

| Prueba | Resultado |
|---|---|
| Cambiar la contraseña escribiendo mal la actual | Rechazado con aviso |
| Cambiarla bien, con «Require current password» activado, y volver a entrar | Funciona |
| Importar `rutina-ejemplo.json` desde archivo | 2 días, 6 ejercicios, 5 reconocidos y 1 por confirmar; guardada tras crear el ejercicio propio |
| Importar `rutina-ejemplo.csv` desde archivo | Guardada |
| Entrenar y empezar después la otra rutina | «Anterior» muestra 40 × 8 |
| Eliminar la cuenta con la contraseña mal | Da error |
| Eliminar la cuenta con la contraseña bien | «Tu cuenta y tus datos se han eliminado»; en `/sin-conexion` no queda ningún entrenamiento |

Comprobado después en la base de datos: la cuenta temporal ya no existe, quedan las dos reales y no hay rutinas ni entrenamientos de nadie más.

**Sin confirmar a mano:** que tras el intento fallido el entrenamiento seguía en el dispositivo. Sí lo cubren las pruebas automáticas.

## Pruebas en un Supabase temporal (2026-12-10)
Proyecto gratuito creado para esto y borrado al terminar. El proyecto real no se tocó.

| Prueba | Resultado |
|---|---|
| Copia nueva de los datos reales y archivo de reconstrucción | Las 10 tablas verificadas antes de generarlo |
| Ejecutar el archivo en el SQL Editor del proyecto vacío, con las dos cuentas creadas con los mismos correos | Sin errores |
| Comparar con el proyecto real | Iguales: filas de las 10 tablas, rutinas y entrenamientos de cada cuenta, 10 tablas todas con RLS, 11 políticas y 15 funciones, ninguna ejecutable sin sesión |
| Entrar en la aplicación conectada al proyecto reconstruido | El propietario ve sus datos |
| Quitar el permiso de `apply_workout_change` y apuntar una serie | Aparece «He dejado de reintentarlo solo…» |
| Devolver el permiso y pulsar «Reintentar ahora» | «Guardado»; el cambio pendiente está en la base de datos |
| Limpieza | Archivo `.sql` sin cifrar y proyecto temporal borrados |

No probado: reponer los ajustes de acceso en el proyecto nuevo ni apuntar Vercel a él.

## Resumen
- La importación de rutinas desde Gemini, ChatGPT o Claude está programada, activada en Supabase y probada por el propietario con una rutina real de Gemini. Se publicó después, el 2026-12-10 ([informe](docs/informe-publicacion.md)).
- De esa prueba salieron dos mejoras: la rutina muestra el esfuerzo y las notas, y se puede cambiar un ejercicio sin volver a escribir sus datos.
- Corregido: reintentos sin fin ante errores permanentes, datos que quedaban en el dispositivo al eliminar la cuenta y la imposibilidad de reconstruir un proyecto perdido.
- Coste actual de la infraestructura: **0 €** (Supabase Free, Vercel Hobby).
- No está demostrado que sea imposible recibir cargos, perder datos o sufrir un ataque; abajo se detalla lo comprobado y lo que no.

## Objetivo
Corregir lo pendiente de seguridad y fiabilidad señalado en la revisión («fase 6 aprobada con correcciones»), programar la importación de rutinas y dejar GYMPRO lista para la publicación definitiva.

## Cambios
| Commit | Qué hace |
|---|---|
| `a53f43b` | Importar rutinas (JSON y CSV): lectura, reconocimiento de ejercicios, vista previa, guardado y pruebas |
| `0635da2` | Guía, prompt y archivos de ejemplo |
| `2370bfe` | Reintentos que se detienen; eliminar la cuenta limpia el dispositivo |
| `bb08c92` | Reconstruir un Supabase vacío desde una copia |
| `e6fb3e7` | Costes y cómo apagar la app, publicación y revisión de seguridad |
| `30e4566` y siguiente | Documentos de este cierre |
| `3b539f8` | La rutina muestra RIR, RPE y notas de cada ejercicio (se guardaban, pero no se veían) |
| `f1f4b62` | Botón «Cambiar ejercicio» en las rutinas, pedido por el propietario: conserva objetivos y notas y borra el peso |
| `050db1b` | Correcciones de la revisión: nombres ambiguos y limpieza al eliminar la cuenta |

Dependencias: sin cambios (`package.json` y `package-lock.json` iguales).

## Importación de rutinas
**Recorrido:** exportar historial (opcional) → copiar el prompt → pegarlo en la IA → pegar la respuesta o subir el archivo → vista previa → resolver ejercicios dudosos → guardar. GYMPRO no envía nada a ninguna IA.

| Parte | Archivo |
|---|---|
| Leer y validar JSON y CSV | `src/features/routines/import/parse.ts` |
| Reconocer ejercicios y alias | `match.ts`, `aliases.ts` |
| Preparar y validar lo que se guarda | `plan.ts`, `schema.ts` |
| Prompt | `prompt.ts` |
| Guardar | `actions.ts` y `supabase/migrations/20261210150028_import_routine.sql` |
| Pantallas | `import-wizard.tsx`, `exercise-choice.tsx`, ruta `/rutinas/importar` |

- Un ejercicio se reconoce solo si coincide el nombre o un alias y no se contradicen material ni tipo de carga. «Sentadilla» o «Curl» preguntan.
- El contenido se trata como no fiable: máximo 200 KB, 14 días y 40 ejercicios por día; validación en el navegador, en el servidor y en la base de datos. El dueño sale siempre de la sesión.
- La función guarda todo o nada, y repetir la misma petición no duplica.
- No crea entrenamientos ni toca los anteriores; al reutilizar el identificador del ejercicio, las marcas anteriores siguen apareciendo.

Prompt definitivo, formato y uso: [docs/importar-rutinas.md](docs/importar-rutinas.md). Ejemplos: [JSON](docs/ejemplos/rutina-ejemplo.json) y [CSV](docs/ejemplos/rutina-ejemplo.csv).

## Correcciones
- **Reintentos:** sin conexión, cada vez más espaciados. Tras 10 errores seguidos del servidor, o ante un rechazo (permiso, dato no válido, ya no existe, sesión de otra cuenta), se detienen. No se borra nada y aparece «Reintentar ahora».
- **Eliminar cuenta:** cuando el servidor lo confirma, se borran en ese dispositivo sus cambios pendientes, la copia sin conexión y el borrador de importación, sin tocar los de otra cuenta. Una prueba de base de datos comprueba que la cuenta borrada ya no puede escribir.
- **Recuperación total:** `--proyecto-nuevo` genera un único SQL con tablas, funciones, reglas, permisos y datos, y enlaza las cuentas recreadas por su correo. [Procedimiento](docs/copias-de-seguridad.md).

## Costes y parada de emergencia
Límites gratuitos, qué pasa al superarlos y cómo apagar la web o la base de datos: [docs/costes-y-parada.md](docs/costes-y-parada.md). Ninguno de los dos planes gratuitos tiene límite de gasto configurable. **Hallazgo nuevo:** las condiciones de Vercel Hobby permiten usar el contenido subido para entrenar IA salvo que se desactive.

## Seguridad
Detalle en [SECURITY.md](SECURITY.md): registro cerrado, tablas inaccesibles sin sesión, todas con RLS, 14 funciones sin privilegios elevados ni acceso anónimo y política de contenido revisada directiva a directiva. Ramas y vistas previas sin datos reales: [docs/publicar.md](docs/publicar.md).

## Decisiones
- Los alias de ejercicios van en el código, sin migración: es más fácil ampliarlos.
- Las superseries y demás técnicas no admitidas se copian a las notas, con un aviso.
- Sin servicios nuevos, sin Cloudflare y sin envío de correo.

## Comprobaciones
### Automáticas (en el PC)
| Comando | Resultado |
|---|---|
| `npm run check` (lint, tipos, pruebas y compilación) | Sin errores |
| Pruebas | 458 de 458, en 23 archivos (antes de este cierre, 347) |
| `npm audit` | 0 vulnerabilidades |
| Búsqueda de secretos en archivos e historial | Ninguna clave real (solo inventadas en `tests/auth.test.ts`; el historial contiene la dirección `localhost`) |

Las pruebas de base de datos usan un PostgreSQL local con una imitación de Supabase. La importación cubre: JSON, CSV (coma y punto y coma), respuesta con bloque de código, varios días, decimales, rangos, opcionales, notas, español e inglés, alias, ambiguos, desconocidos, ejercicio propio, archivos erróneos, demasiado grandes y maliciosos, intentos de fijar el propietario, repeticiones, fallos sin dejar nada a medias, aislamiento entre cuentas e historial conservado.

### En el Supabase y la web reales (solo lectura)
| Comprobación | Resultado |
|---|---|
| Plan y tamaño | Free; 12 MB de 500 MB; 2 cuentas |
| Registro público y accesos | Cerrado; solo correo |
| Tablas sin iniciar sesión | 401 |
| Tablas sin RLS, vistas, almacenes de archivos | 0, 0, 0 |
| Esquema y funciones frente al código | Idénticos |
| Security Advisor | Solo contraseñas filtradas (plan de pago) |
| Web publicada | Las rutas privadas llevan al acceso; CSP y HSTS presentes |

### Escritura en el Supabase real (autorizada)
| Paso | Resultado |
|---|---|
| Aplicar `import_routine` | Aplicada (`20261210150028`); idéntica a la del código, sin acceso anónimo; Security Advisor sin avisos nuevos |
| Importar desde la app una rutina de 2 días y 4 ejercicios escritos en inglés | Los 4 reconocidos y guardada |
| Revisar en la base de datos | Orden, series, rangos, 62,5 kg, descanso, RIR, RPE y nota exactos |
| Borrar la rutina de prueba desde la app | Las 10 tablas quedan idénticas a antes (mismas filas y misma huella) |

### Prueba del propietario con Gemini (versión local, Supabase real)
| Paso | Resultado |
|---|---|
| Pedir una rutina a Gemini con el prompt, pegarla y guardarla | 1 día y 8 ejercicios, con series, repeticiones, RIR, descansos y notas técnicas |
| Mirar la rutina guardada | No se veían el RIR ni las notas. Corregido y comprobado en pantalla |
| Cambiar un ejercicio y volver a poner el anterior | Series, repeticiones, RIR, descanso y notas intactos (comprobado en la base de datos) |

### En el navegador (versión local)
- Vista previa con ejercicios reconocidos y dudosos, elección y creación de ejercicio propio, error al faltar un dato, borrador que sobrevive a recargar y descarte.
- axe 4.14.1 sin fallos en móvil y PC, en oscuro y claro. Teclado: ningún control tapado, sin nombre o menor de 24 px.

## Tabla final
### 1. Problemas imprescindibles resueltos
| Problema | Estado |
|---|---|
| No se podían importar rutinas de una IA | Resuelto y probado en el Supabase real; falta publicarlo |
| Un cambio rechazado se reintentaba sin fin | Resuelto |
| Eliminar la cuenta dejaba datos en el dispositivo | Resuelto; sin probar borrando una cuenta real |
| No había forma de reconstruir un proyecto perdido | Resuelto; sin probar en un Supabase real |
| No había forma documentada de apagar la app ante un consumo raro | Documentado; no se ha ensayado |

**Hecho por el propietario el 2026-12-10:** verificación en dos pasos en GitHub, Supabase y Vercel; vistas previas desactivadas, para que no usen la base de datos real; entrenamiento de IA desactivado en Vercel; sin formas de pago en los tres servicios.

### 2. Mejoras opcionales
- El aviso «Sin conexión» tarda en aparecer al quitar el wifi (no se pierde nada).
- Importar desde texto libre.
- Que la exportación incluya rutinas, ejercicios propios y favoritos.
- Índices de la base de datos, si crecen mucho los datos.
- `NEXT_PUBLIC_SITE_URL` en Vercel con la dirección real (solo la usa el correo, desactivado).

### 3. Limitaciones aceptadas
- La contraseña olvidada la repone el administrador.
- El esfuerzo es un solo número: un «RIR 0–1» de la IA queda como un valor, y el rango solo si está en las notas.
- Las copias son manuales: se pierde lo posterior a la última.
- Supabase puede pausar el proyecto tras 7 días de poca actividad.
- No se puede borrar a distancia lo que quede en otro dispositivo.
- Con la pantalla apagada no se garantiza el aviso del descanso.
- Un acceso revocado puede valer hasta que caduca (por defecto, una hora).
- La política de contenido admite estilos en línea.
- Sin comprobación de contraseñas filtradas (plan de pago).
- Una descarga de más de 4,5 MB habría que hacerla por fechas.

### 4. Pruebas pendientes
| Prueba | Necesita |
|---|---|
| Escenario sin conexión de 12 pasos, en los dos móviles | Publicar y el propietario (guía, parte 4) |
| Lector de pantalla real, Lighthouse y navegador sin «Web Locks» | — |

### 5. Requisitos para una futura comercialización
- Vercel de pago (el gratuito no permite uso comercial).
- Política de privacidad y condiciones revisadas por un profesional; consentimiento para datos de salud.
- Registro de usuarios, recuperación por correo y cuotas por usuario.
- Obligaciones de accesibilidad (Ley 11/2023).

## Tareas manuales
Paso a paso en [docs/tareas-manuales.md](docs/tareas-manuales.md).

## Pasos siguientes
1. Última revisión independiente de estas correcciones.
2. Con autorización: publicar siguiendo [docs/publicar.md](docs/publicar.md).
3. El propietario: prueba sin Internet en los dos móviles ([guía, parte 4](docs/tareas-manuales.md)).
