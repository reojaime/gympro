# Plan de guardado y sincronización de GYMPRO (versión 2, definitiva)

2026-12-12 · Codex aprobó el plan con correcciones (aplicadas). El propietario autorizó
**solo la entrega 1a**, hecha en esta rama, en commit y **sin subir ni publicar**
([informe](../REVIEW.md)). La 1b y siguientes no están autorizadas y no se ha
aplicado ninguna migración en Supabase. Sustituye a `plan-guardado-2026-12-12.md`.

## 1. Recomendación

No implementar la versión 4 ni rescatar el código experimental (`99c6fdc`).
Corregir el guardado actual **sin cambiar el formato de lo que se guarda en el
móvil** y añadir una **migración pequeña** que haga que el servidor recuerde cada
operación. Orden: primero lo que puede tocar la otra cuenta, borrar o pisar lo
pendiente; después la migración, que cierra las peticiones atrasadas. **Hasta la
entrega 2 la protección frente a peticiones atrasadas es parcial** (6.1).

## 2. Versiones

| Qué | Estado |
|---|---|
| Publicada | `3a20c9b` (`main` en GitHub). No comprobado en el panel de Vercel |
| Tercera auditoría | `74ac2ad`, **sin publicar**, no aprobada (apartado 5) |
| Base del trabajo | `b3a5093`; rama `claude/guardado-fiable` |
| Base de datos real | 13 migraciones, las del repositorio. 6 funciones de guardado idénticas (huella). RLS activa en las 11 tablas. Solo se leyó el catálogo |

## 3. Cómo se ha comprobado

Pruebas `repro-*.test.ts`, datos inventados, PostgreSQL aislado
(PGlite), la cola real, `useWorkout` y componentes reales con React simulado.
Las de defectos **pasan mientras el defecto exista**. `repro-migracion` aplica el
borrador `docs/propuesta-migracion/guardado.sql` solo en PGlite. Sin navegador,
móvil, concurrencia real ni Supabase real.

## 4. Problemas de guardado (en la versión publicada)

| Ref. | Problema | Prueba | Entrega |
|---|---|---|---|
| N8 | Una confirmación atrasada (tras cambiar de pestaña) olvida las peticiones anteriores y una antigua puede quedar la última | reproducido | 1 |
| P1, P2, P3 | Lo ilegible puede sobrescribirse; una lectura fallida cuenta como cola vacía; una cola que solo está en memoria pisa lo que guardó otra pestaña | reproducido | 1 |
| P15 | El formulario de opciones abierto guarda valores antiguos con la versión nueva | reproducido | 1 |
| P7 | Descartar las opciones de un ejercicio borra sus series pendientes | reproducido | 1 |
| P7b | Quitar un ejercicio elimina de la cola sus series sin enviar | reproducido | 1 |
| N5 | Se ofrece descartar un envío sin respuesta, que aún puede llegar | reproducido | 1 |
| P6, P5 | «Guardar lo mío» envía forzado, se reintenta forzado y se envía sin anotar que sale | reproducido | 1 |
| N3 | La tarjeta de conflicto oculta datos | peso: reproducido; opciones y servidor sin leer: lectura | 1 |
| N7 | Una petición atrasada recrea lo borrado o devuelve notas u orden anteriores | reproducido en SQL | 2 |
| P9 | El servidor solo recuerda la última operación de cada fila | reproducido | 2 |
| P10 | Algo ya aplicado sale como conflicto si el entrenamiento se cerró | reproducido | 2 |
| N1 | Quitar un ejercicio borra sin avisar series de otro dispositivo sin peso ni repeticiones | reproducido | 2 |
| N4 | RIR y RPE admiten 3 decimales; la base redondea a 1 sin decirlo | reproducido | 3 |
| P4, P8 | Lo confirmado que no se pudo borrar se reenvía; lo que solo está en memoria pierde el aviso | reproducido | 4 |
| P12, P14 | Validación incompleta; reintentos que se saltan el límite | reproducido | 4 |
| P11, P13, N6 | Mensaje sin saber el resultado; alta en dos escrituras; la copia sin conexión incluye lo pendiente | lectura | 4 |
| N2 | Reordenar mueve un ejercicio añadido en otro dispositivo | reproducido | 2 |

**Mientras no se corrija:** en un aviso de un ejercicio con series sin enviar no
pulsar «Descartar lo mío» ni «Descartarlo».

## 5. Auditoría de Codex a la tercera auditoría: NO APROBADO

`74ac2ad` mejora los recorridos normales, pero empeora dos casos.

| Ref. | Problema | ¿Nuevo en `74ac2ad`? | Comprobación |
|---|---|---|---|
| C1 | Si el móvil no deja guardar y se cambia de cuenta, «Continuar» pierde lo que solo está en memoria, aunque dice que sigue guardado | **Sí** | lectura |
| C2 | Una respuesta atrasada de la cuenta anterior la vuelve a activar y borra la copia sin conexión de la nueva | **Sí** (amplía uno anterior) | reproducido |
| C3 | La lista antigua de «Entrenar» permite descartar lo pendiente de la otra cuenta | No | reproducido |
| C4 | «Cerrar sesión» desde un Perfil antiguo cierra la sesión de la otra cuenta y borra su copia | No | copia: reproducido; sesión: lectura |
| C5 | «Entrenamiento libre» desde una pantalla antigua crea el entrenamiento en la cuenta nueva | No | reproducido |
| C6 | Cerrar sesión borra la copia antes de saber si ha funcionado | No | lectura |
| C7 | Un descarte que no se ha podido escribir se da por hecho | No | reproducido |
| C8 | Cambiar la contraseña, eliminar la cuenta o borrar un entrenamiento desde una pantalla antigua actúa con la cuenta nueva. Contraseña y eliminación exigen además la contraseña de esa cuenta; el borrado de un entrenamiento de la otra lo impide la base (RLS) | No | lectura |

**No se debe publicar nada salido de `b3a5093` sin corregir C1 y C2**, incluida
la rama de diseño, que parte de ahí.

## 6. Garantías pedidas

### 6.1. Una petición antigua y una corrección posterior

La serie sigue siendo editable sin respuesta, pero **el cambio nuevo no sale
hasta que el servidor responda al anterior** (regla 3): nunca viajan a la vez dos
contenidos distintos de la misma serie. Queda el duplicado de una misma petición
que se quedó por el camino. El servidor de la entrega 2 además se protege solo,
con cadenas probadas en cada orden de llegada y después repetidas:

| Caso (lo que hace la persona) | Órdenes que pierden lo último, hoy | Con la migración |
|---|---|---|
| Serie nueva 8 → 10 → 12 | 0 de 6 | 0 |
| Serie guardada 8 → 10 → 8 | 0 de 6 | 0 |
| Opciones de ejercicio 90 → 120 → 90 | 0 de 2 | 0 |
| Serie nueva, corregida y borrada | **4 de 6** (reaparece) | 0 |
| Notas vacías → texto → vacías | **1 de 2** | 0 |
| Orden AB → BA → AB | **1 de 2** | 0 |

Son cadenas construidas en la prueba: no intercalan confirmaciones, cambios de
pestaña ni recargas. Esas pruebas, con la cola real, son de la entrega 1.

Qué garantiza cada entrega:

| Caso | Tras la entrega 1 | Tras la entrega 2 |
|---|---|---|
| Series y opciones ya guardadas | Protegidas por la versión de la fila: se quita «forzar» en el servidor de la app y hay un solo envío sin resolver por fila | Igual |
| Serie borrada y después llega un duplicado de su alta o de una edición | **No protegido** (como hoy: reaparece, y al reaparecer vuelve a la versión 1) | Protegido: lo borrado no se recrea |
| Notas y orden, varias correcciones del mismo móvil | **Parcial**: solo si llega un duplicado atrasado | Protegido: registro y revisión |
| Notas y orden, otro dispositivo cambia y deja el mismo valor | **No protegido** | Protegido por la revisión `rev` |
| Cola creada por la app actual, sin `rev` | Comparación por contenido | Igual: **límite** hasta que se envíe |

En ningún caso de los probados una petición atrasada borra una serie guardada.

### 6.2. Los siete puntos

| Punto | Cómo se garantiza | Entrega | Lo que queda fuera |
|---|---|---|---|
| Descartar opciones no elimina series | Un descarte solo quita la entrada que nombra. Si lo rechazado es el alta del ejercicio, la acción se llama «Quitar el ejercicio», dice cuántas series se perderán y pide confirmación | 1 | Es un borrado pedido por la persona |
| Quitar un ejercicio no elimina datos de la cola | Regla 4 | 1 | Ejercicio que seguro nunca salió del móvil: se quita con sus series, avisando |
| Resolver no sobrescribe lo no visto | Sin «forzar»; se compara con lo que enseña la tarjeta, que enseña todo; cada resolución es una orden nueva | 1; 2 para series sin peso ni repeticiones, notas y orden | Entre 1 y 2, lo marcado arriba |
| Cuentas aisladas, también con pestañas antiguas | Regla 11 | 1 | Ver límite de la regla 11 |
| Reintentos sin duplicar | Identificadores de fila creados en el móvil; el servidor registra cada operación y repite su resultado | 2 (hoy no duplica filas) | «Añadir ejercicio» son dos escrituras (P13), cada una con su identificador |
| Migración segura y recuperable | Apartado 9 | 2 | Concurrencia real sin probar |
| Datos pendientes actuales compatibles | Apartado 10 | 1 | Lo que la app publicada ya quitó de la cola no se recupera |

## 7. Reglas del diseño

1. **Leer** da tres resultados: bien, fallo o ilegible. Un fallo no es una cola
   vacía: no se escribe ni se envía. (Entrega 1.)
2. **Aceptar es escribir.** Lo que no se puede guardar en el móvil queda a la
   vista como borrador sin guardar, con su dueño, impide finalizar y se puede
   reintentar. Si el navegador no deja escribir nada y se cierra, se pierde: la
   app debe decirlo. (Entrega 4; hasta entonces sigue la cola en memoria.)
3. **Un solo envío sin resolver por fila.** La primera orden de cada fila, una
   vez enviada, no se cambia: se reintenta igual, con su identificador. Si la
   persona sigue escribiendo, eso va a **una segunda entrada** de la misma fila,
   que se sigue editando y sale cuando la primera tiene respuesta. Así `prior` no
   crece (el límite de 500 sube a 5000 solo para colas antiguas).
   - Al abrir la página, **todas** las órdenes guardadas se tratan como enviadas,
     conste o no la marca, y lo que se escriba va a una entrada nueva detrás: una
     segunda orden pudo salir aunque en el disco siga la primera. Con la página
     abierta hay como mucho dos por fila; tras recargar, las guardadas más una.
   - Una confirmación solo actúa si su orden sigue en la cola.
   - Si la primera se rechaza por no ser válida, se envía la segunda en su lugar;
     si es un conflicto, la segunda queda en conflicto y la tarjeta enseña lo
     último escrito.
   - **Lo enviado sin respuesta no se descarta.** Si el entrenamiento ya no
     existe, se enseña entero lo pendiente antes de descartarlo, también desde
     «Entrenar».
   - Se quita el relevo forzado de pestaña.
   - **Memoria y disco** (P3): lo que solo está en memoria se aplica encima de lo
     guardado, nunca en su lugar; si el disco tiene para la misma fila una orden
     que la memoria no conocía, se muestran las dos como conflicto.
   - El formato de lo guardado no cambia; lo nuevo es que puede haber más de una
     entrada de la misma fila.
4. **Quitar un ejercicio** no borra nada que pueda haber salido:
   - si su alta seguro que no salió (se creó con la página abierta y no se ha
     enviado), se quita con sus series, diciendo cuántas son;
   - en otro caso el borrado se pone detrás en la cola: primero salen su alta y
     sus series pendientes, y **el borrado no se envía mientras quede una**; las
     declara conocidas. Para saber de qué ejercicio es un borrado de serie, este
     pasa a guardarlo; con uno antiguo que no lo diga, el borrado del ejercicio
     espera. Si una serie está en conflicto, primero se resuelve.
5. **No existe «forzar»**, y **toda resolución usa un identificador nuevo**,
   aunque solo cambien la versión, `previous`, `rev` o que sea edición del
   historial. El servidor de la app deja de reenviarlo desde la
   entrega 1 y el SQL lo ignora desde la 2. «Guardar lo mío» usa lo que enseña la
   tarjeta (versión; o texto y orden completo, con su revisión), no se ofrece sin
   haber leído el servidor, y una serie borrada se guarda con identificador nuevo.
   Si el entrenamiento se **terminó** en otro sitio, se envía como edición del
   historial, diciéndolo (es lo que hoy permite «forzar»). La tarjeta enseña todo
   lo que va a sustituir (N3). En un conflicto de orden enseña el orden completo
   que quedaría: el suyo, sin los ejercicios que ya no están y con los nuevos al
   final. Recuperar un ejercicio borrado (crearlo de nuevo y
   reasignarle series y orden, en una sola escritura de la cola) es de la entrega
   3; hasta entonces sus series se conservan en la cola y no se ofrece «Guardar
   lo mío».
6. El envío **se para en el primer conflicto**, con un solo mecanismo y un único
   límite de reintentos. **Solo cuando exista la recuperación de la regla 5**
   (entrega 3), para no dejar la cola sin salida.
7. Un formulario abierto recuerda la versión con la que se abrió. (Entrega 1.)
8. La copia sin conexión guarda **lo confirmado**; lo pendiente se aplica encima.
   Una copia antigua no se da por confirmada. (Entrega 4.)
9. Sin relevo forzado de pestaña (regla 3, entrega 1). La pestaña en espera dice
   que se cierre la otra; el turno pasa solo al cerrarla.
10. **Servidor** (`docs/propuesta-migracion/guardado.sql`): la función actual se
    mueve intacta a un esquema privado y una nueva la envuelve. Bajo el bloqueo
    del entrenamiento: (a) una operación ya registrada devuelve su resultado,
    marcado como repetido; (b) el mismo identificador con otro contenido no se da
    por guardado; (c) las de `prior` quedan anuladas; (d) lo borrado no se recrea;
    (e) «force» se ignora; (f) quitar un ejercicio avisa de toda serie no vista;
    (g) notas y orden llevan revisión, y un orden que no nombra exactamente los
    ejercicios que hay no se aplica; (h) se registra el resultado en la misma
    transacción; (i) dos disparadores anotan todo borrado e impiden volver a crear
    lo borrado, también con la migración desactivada; (j) al activarla sube la
    revisión de notas y orden. Condiciones
    para la app, **publicadas antes que el SQL** (entrega 2a): todo cambio de
    contenido lleva identificador nuevo; ante un resultado repetido se vuelve a
    leer el servidor sin tocar lo pendiente y, si la lectura falla, no se muestra
    como comprobado.
    **Revisión:** la app la lee **antes** que las notas y los ejercicios (así, si
    algo cambia entre medias, sale un aviso y no se pisa), la guarda junto a ellos
    también en la copia sin conexión, y la manda siempre; si no la conoce manda 0.
    Solo adopta una revisión nueva con su contenido: la de un guardado propio
    confirmado o la leída antes de volver a cargar.
11. **Una pantalla antigua no actúa.** Toda acción que escribe en el servidor,
    incluidas contraseña, eliminación de cuenta y borrado de entrenamientos,
    **exige** el dueño de la pantalla y, si falta o no coincide, no hace nada: así
    una pestaña con código antiguo tampoco puede escribir. Además, al cambiar de
    cuenta la parte privada se bloquea desde un solo sitio sin perder lo que haya
    en memoria, y una respuesta anterior al último cambio no se aplica (C2; el
    mecanismo se fija con su prueba). **Límite:** una pestaña que aún ejecute el
    código antiguo puede seguir tocando lo guardado en el dispositivo (la lista de
    pendientes, la copia) hasta que se recargue: al publicar se cierran todas.

## 8. Entregas y archivos

Cada una: pruebas que fallan primero (una por problema), cambio, `npm run check`,
auditoría de Codex y aprobación del propietario. Rutas dentro de `src/`.

| Entrega | Contenido | Archivos |
|---|---|---|
| 1a. Cuentas | C1 a C5, C8, regla 11 | `features/workouts/`: `logger.tsx`, `pending.tsx`, `summary.tsx`, `actions.ts`; `features/offline/`: `snapshot.ts`, `offline-copy.tsx`, `use-elsewhere.ts`, `forget.ts`; `features/auth/`: `actions.ts`, `delete-account-form.tsx`, `new-password-form.tsx`; `app/(privado)/layout.tsx`, `app/(privado)/entrenar/page.tsx`, `app/auth/logout/route.ts`; acciones de `profile`, `exercises`, `routines` e `import` y sus formularios (`profile-form.tsx`, `exercise-browser.tsx`, `exercise-form.tsx`, `routines/forms.tsx`, `import-wizard.tsx` y las páginas `perfil`, `ejercicios/[id]`, `rutinas/[id]` y `rutinas/[id]/ejercicios/[itemId]`) |
| 1b. No perder ni pisar | N8, P1, P2, P3, P15, P7, P7b, N5, P6, P5, N3; reglas 1, 3, 4, 5, 7 y 9. **Sin cambiar el formato ni la base** | `features/workouts/`: `queue.ts`, `use-workout.ts`, `tab-lock.ts`, `conflicts.ts`, `sync-status.tsx`, `exercise-card.tsx`, `logger.tsx`, `pending.tsx`, `actions.ts` |
| 2a. App preparada | Respuesta repetida y lectura de `rev`; funciona con y sin migración. Se publica y se usa antes del SQL | `features/workouts/`: `queue.ts`, `use-workout.ts`, `actions.ts`, `data.ts`, `types.ts`; `features/offline/snapshot.ts` |
| 2b. Migración | N7, P9, P10, N1, N2; regla 10 | una migración nueva, `scripts/backup/lib.ts`, huella del esquema, `supabase/tests`, `tests/backup.test.ts` |
| 3. Conflictos | N4, recuperar un ejercicio borrado, regla 6 | `features/workouts/`: `queue.ts`, `use-workout.ts`, `conflicts.ts`, `sync-status.tsx`, `exercise-card.tsx`, `records.ts`, `number-input.tsx` |
| 4. Conservación en el móvil | P4, P8, P11 a P14, N6, C6, C7, `restored`, revisar pendientes al borrar un entrenamiento; reglas 2 y 8 | `queue.ts`, `use-workout.ts`, `logger.tsx`, `pending.tsx`, `summary.tsx`, `retry.ts`, `sync-status.tsx`, `features/offline/*`, `public/sw.js` |

Publicación: cada entrega por separado y con autorización; 1a y 1b juntas.

Condiciones que Codex pide comprobar con una prueba, cada una en su entrega:

- **1b:** confirmar la primera orden conserva la segunda y solo cambia su base y
  antecedentes; en conflicto se enseña lo último que se quiso, aunque sea un
  borrado; una respuesta transitoria o desconocida no adelanta la segunda; quitar
  un ejercicio espera sus altas, series y borrados sin atascar la cola; mezclar
  disco y memoria conserva todo; finalizar espera las dos entradas y se bloquea
  con conflicto, lectura fallida o escritura pendiente; «Entrenar» enseña todo
  antes de descartar; una cola de `3a20c9b` sobrevive a recarga, reintento,
  conflicto y cambio de cuenta.
- **2a:** un cambio sin revisión conocida manda 0; un resultado repetido con
  lectura fallida conserva lo pendiente y no se anuncia como comprobado.
- **2b:** el orden resuelto nombra una sola vez cada ejercicio; guardar, finalizar
  y borrar a la vez se ensayan con conexiones independientes.

## 9. Migración: seguridad y recuperación

Añade una tabla, disparadores de borrado y de alta, una función envolvente y dos
filas de revisión por entrenamiento; no cambia ni borra datos. La función actual queda
intacta (misma huella que en producción).

**Procedimiento, cada paso con permiso:**
1. Entregas 1 y 2a publicadas y en los dos móviles; sin pendientes ni conflictos;
   apps cerradas, y el resto del procedimiento al menos una hora después del
   último uso.
2. Copia cifrada con el programa **actual** y restauración comprobada.
3. Ensayo en PGlite: migración, pruebas, vuelta atrás y volver a aplicar.
4. Aplicar `guardado.sql` en una sola transacción, sin nadie usando la app.
5. Comprobar en solo lectura: huella de la función movida, permisos, RLS, tabla y
   que el esquema `private` **no** está expuesto en la API.
6. Un entrenamiento de prueba que luego se cancela.
7. Copia con el programa **actualizado**, que incluye `workout_ops`, y
   restauración comprobada.

**Recuperación:** `docs/propuesta-migracion/vuelta-atras.sql` devuelve la función
anterior, idéntica (comprobado por huella en PGlite). La tabla se conserva y no
hay datos que convertir. Para volver a activarla se ejecuta **el mismo**
`guardado.sql` (comprobado), repitiendo antes el paso 1.

Peticiones que se quedaron por el camino:
- Con la migración desactivada o después, lo borrado **no se recrea**: lo impiden
  los disparadores, que no se quitan. Series y opciones las protege su versión.
- Notas y orden: mientras está desactivada se comparan por contenido, como hoy; al
  reactivarla sube la revisión, salvo para colas antiguas sin `rev`.
- **Riesgo que queda, solo en la primera instalación:** un duplicado de un alta que
  se creó y borró antes de existir el registro. La espera del paso 1 lo reduce,
  no lo elimina.
- Los borrados de series que caen al quitar un ejercicio no se anotan uno a uno;
  sin el ejercicio tampoco se pueden recrear.

**Límite de la copia:** restaurar solo repone filas que
falten; no revierte un valor cambiado. Para eso habría que comparar a mano con la
copia.

**Cambios de comportamiento** (pruebas actuales con el borrador: 162 de 173):
- «force» se ignora: explica 9 de las 11. Una app antigua que pulse «Guardar lo
  mío» volverá a ver el aviso; no pierde datos, pero tiene que actualizarse.
- Repetir una operación antigua devuelve su resultado de entonces, no un
  conflicto (1 prueba).
- Repetir un identificador con otra hora dentro ya no vale (1 prueba); la app
  reenvía siempre el mismo contenido.

La tabla crece con cada guardado y se borra con su entrenamiento. Sin purga por
ahora; se vigila el tamaño. Los identificadores son únicos para las dos cuentas:
dos iguales por azar darían un error visible, nunca una lectura de datos ajenos.

**Alcance de las garantías:** protegen contra peticiones atrasadas, repetidas o de
pantallas antiguas de la app. No protegen de quien manipule **sus propios** datos
a mano: hoy cada persona ya puede escribir sus filas por la API con sus permisos,
y la función movida a `private` sigue siendo ejecutable por su rol. No puede tocar
los datos de la otra persona (RLS).

## 10. Datos pendientes que hay hoy en los móviles

| En el móvil | Qué pasa |
|---|---|
| Cola normal | Se lee igual: el formato no cambia |
| Entradas «forzadas» | La marca no se reenvía; el servidor decide y, si cambió algo, pregunta |
| Entradas ya en conflicto | Siguen como avisos |
| Enviadas sin respuesta | Se reintentan con el mismo identificador |
| Sin marca de «enviado» | No se da por hecho que nunca salieran: regla 3 |
| Borrados de serie, sin ejercicio anotado | Se envían; un borrado de ejercicio espera a que salgan |
| Notas u orden sin `rev` | Comparación por contenido, como hoy |
| Borrados de ejercicio ya encolados | Se envían como están. Las series que la app publicada quitó de la cola al crearlos no se pueden recuperar |
| Datos ilegibles apartados, copia sin conexión, borrador de importación | No se tocan |

Prueba obligatoria en la entrega 1: colas generadas con el código de `3a20c9b`,
leídas y enviadas por el código nuevo.

## 11. Solapamientos con DISEÑO APP

Frente a `b3a5093`, la rama de diseño tiene 44 archivos en su commit `bbaa562`
más 7 sin commit. No toca `queue.ts`, `use-workout.ts`, `conflicts.ts`,
`tab-lock.ts`, `records.ts`, `pending.tsx`, `actions.ts`, `features/offline/*`,
`app/(privado)/layout.tsx` ni `supabase/`.

| Archivo común | Entrega | Riesgo al unir |
|---|---|---|
| `sync-status.tsx` | 1b, 3, 4 | **Alto** |
| `exercise-card.tsx` | 1b, 3 | Medio |
| `number-input.tsx` | 3 | Bajo a medio |
| `logger.tsx` | 1a, 1b, 4 | Bajo en 1, medio en 4 |
| `entrenar/page.tsx`, importación, ejercicios, rutinas y `delete-account-form.tsx` | 1a | Muy bajo (el diseño solo cambió estilos) |
| `summary.tsx` | 1a, 4 | Bajo |

Propuesta: primero la entrega 1, sin nada del diseño; después DISEÑO APP
actualiza su rama encima.

## 12. Límites generales

PGlite no prueba concurrencia real. Sin probar: móvil, iOS, Safari, cuota real y
actualización de la versión sin conexión. Borrar un entrenamiento terminado lo
borra entero, con confirmación.

## 13. Revisiones

- Ninguna ronda de código anterior fue aprobada por Codex.
- Plan v2, primera revisión: no aprobado. Segunda: aprobado con correcciones.
- Revisión final pedida por el propietario (plan y SQL): **no aprobado** (D1 a
  D9). Las correcciones están en este texto.
- Segunda pasada tras corregir: **no aprobado** (cinco bloqueantes: lectura de
  `rev`, `prior` sin límite, conflicto de orden sin salida, cola en memoria y
  ventana de la vuelta atrás). Las correcciones están en este texto.
- Tercera pasada: **no aprobado** por dos puntos (una segunda orden que pudo
  salir antes de recargar, y recrear lo borrado con la migración desactivada).
  Corregidos en este texto.
- Comprobación final de esos dos puntos: **aprobado con correcciones**, sin
  bloqueantes nuevos (las correcciones están aplicadas). Las siete garantías y la
  de peticiones atrasadas quedan «garantizadas con condiciones»: dependen de que
  cada entrega pase sus pruebas y su auditoría.
- Enviar aunque no se pueda guardar la marca de «enviado»: Codex lo acepta con
  condiciones. Riesgo que queda: si el móvil no deja guardar **nada** y se cierra
  la app, lo que no llegó al servidor se pierde.
