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
