# Estado de GYMPRO (actualizado 2026-12-24)

**Publicado: `6c464b0` en `main`, el 2026-12-24**, con autorización del propietario, en https://gympro-livid.vercel.app. Arregla el cronómetro de descanso:
- **Doble toque (T-01):** en los casos habituales, un segundo toque sin querer ya no salta el descanso, no desmarca la serie ni marca la siguiente. Quedan dos excepciones, A-01 y A-02 (abajo).
- **Pausa (T-02):** una franja fija abajo avisa de que el descanso no empieza y permite reanudar.
- **Pruebas (Q-01):** 26 nuevas, 19 de ellas en un navegador real. `npm run check` con 907/907 en 38 archivos.

Sin migraciones ni cambios en la cola de guardado, el acceso o las dependencias. El propietario confirmó los siete pasos de prueba en los iPhone antes de publicar y, después, que el historial y las rutinas se ven bien en los dos móviles. [Informe](REVIEW.md).

**Publicación anterior: `6f2b603`, el 2026-12-18** (fecha según el registro de Git; no se había anotado aquí). Sustituyó a `3a20c9b` e incluye la tercera ronda de auditorías, las entregas 1a y 1b del guardado, el arreglo del orden de envío, la candidata cierre F (`470047b`: Marcador A–F, rescate de borradores y pantalla encendida) y nueve commits posteriores de barra de ejercicios, teclado y correcciones de auditoría. 881/881 pruebas.

**Auditoría independiente de Codex (2026-12-24): NO APROBADO.** Con el código publicado, dos series marcadas deprisa por los bordes que casi se tocan pueden dejar la segunda sin marcar (A-01), y un doble toque con el dedo desviado 30 px o más puede marcar la siguiente (A-02). Tres intentos de corrección tampoco fueron aprobados (D-01, C-01 y F-01). La quinta revisión lo aprobó con tres correcciones pequeñas y, una vez aplicadas, Codex dio el **APROBADO**. Está en la rama `claude/cronometro-2`, **sin publicar**. [Informe](REVIEW.md).

## Pendiente
- **Publicar la corrección de A-01 y A-02,** con autorización del propietario, y probarla en el iPhone. La fase se cierra cuando él la apruebe.
- **Hallazgos de esa auditoría sin corregir.** B-01 y B-02 ya existían antes del arreglo:

| Id | Hallazgo | Gravedad |
|---|---|---|
| B-01 | Si «Reanudar» llega al servidor pero falla la lectura posterior, la pantalla sigue en pausa. Las series marcadas mientras tanto no descansan. Pulsar otra vez «Reanudar» lo arregla | Media |
| B-02 | Con un descanso en marcha, pausar y marcar otra serie hace que ese descanso no vuelva al reanudar | Media |
| B-03 | Al reanudar, el foco se pierde. Falta comprobarlo con VoiceOver, y que la franja no tape controles con texto grande | Media |

- **En el iPhone, con la versión publicada:** sonido al terminar el descanso y uso sin conexión.
- **Diagnóstico temporal del descanso:** siete archivos sin commit en el worktree de `codex/cierre-f`. No están publicados. El propietario decide si se conservan o se borran.
- **Entregas 2a y 2b del guardado:** aplazadas, fuera de la versión publicada. El código experimental `99c6fdc` sigue excluido.
- **Hallazgos de la auditoría integral de diciembre, sin corregir:**

| Id | Hallazgo | Gravedad |
|---|---|---|
| S-01 | Si falla el servicio de acceso, abrir una página lleva a «Iniciar sesión» | Media |
| S-02 | Volver a `3a20c9b` con cambios pendientes puede guardar un valor antiguo ([procedimiento](docs/vista-previa-iphone.md)) | Media |
| S-03 | Envíos que llegan muy tarde y en desorden pueden pisar lo último | Media |
| S-04 | Aviso falso «También se cambió en otro dispositivo». Causa probable identificada el 2026-12-24 ([detalle](REVIEW.md)) | Baja |
| S-05 | Tras publicar, una pantalla antigua da un error genérico y no pide recargar | Baja |
| S-06 | Un envío sin respuesta se queda en «Guardando…» sin límite | Baja |
| S-07 | Un RIR de 1,25 se guarda como 1,3 sin avisar | Baja |

## Archivo histórico · estados anteriores

Lo que sigue describe cada momento tal como se escribió. Donde dice «sin publicar» o «sin autorización», manda lo de arriba.

### 16 de diciembre

**2026-12-16 · Claude retoma el desarrollo principal.** `codex/cierre-f` queda como candidata de publicación y se confirma en commit local sobre `f8cdc6d`. Comprobado por Claude: `npm run check` con 874/874 pruebas en 35 archivos, sin secretos ni contenido experimental (99c6fdc) y sin migraciones nuevas. Fuera de alcance: entregas 2a y 2b. Pendiente: revisión independiente de la ampliación de 874, prueba en los dos iPhone y autorización del propietario para vista previa, integración y publicación. Sin push, sin despliegues. Vista previa: [docs/vista-previa-iphone.md](docs/vista-previa-iphone.md).

La candidata de cierre F incluye también el parche de cola y sus cinco regresiones. [Relevo conjunto](docs/cierre-f.md). Sin autorización de integración ni publicación.

**Marcador F · pendiente de revisión independiente.** En `codex/cierre-f` se ha ajustado la visibilidad de la serie sobre el descanso, el nombre accesible de los ejercicios y el foco de botones y navegación. [Estado y comprobaciones de F](docs/cierre-f.md). La aprobación siguiente corresponde a la base anterior.

**Candidata conjunta `codex/rescate-borradores` · APROBADO para el relevo a Claude.** La revisión independiente del rescate se suma a las de Marcador A–D y E. El equipo de programación obtuvo 866/866 pruebas y la PWA superó 3/3 recorridos en Chrome Windows con cambios ya encolados. Quedan pendientes los iPhone y la decisión de Jaime. Sin autorización para commit, integración, publicación ni servicios remotos. [Relevo vigente y evidencias](docs/rescate-borradores.md).

### 15 de diciembre y anteriores

**15 de diciembre · Marcador E, propuesta local sin aprobar.** En `codex/marcador-e`, Historial del ejercicio, Opciones, Añadir ejercicio y las confirmaciones de cierre usan paneles inferiores. Se ha actualizado la presentación del resumen. Cerrar Opciones conserva la edición en memoria y la finalización sigue exigiendo resolverla. Sigue pendiente el riesgo heredado ante un fallo de lectura local. [Alcance, pruebas y límites de E](docs/marcador-e-relevo.md).

**15 de diciembre · APROBADO para el relevo a Claude.** La revisión independiente cubre las correcciones de tarjetas A–D de `codex/avance-local`. Jaime aún debe decidir. No hay autorización para hacer commit, fusionar ni publicar. La candidata E de `C:\Users\jaime\.codex\worktrees\marcador-e\GYMPRO` queda fuera del veredicto.

**Riesgo medio confirmado que requiere decisión antes de publicar.** El auditor lo reprodujo en la entrega 1 congelada y en la candidata. Si falla la lectura del almacenamiento al guardar el segundo de dos borradores de opciones, se vuelven a montar las tarjetas y se pierden ambos borradores sin entrar en la cola. Aparece el aviso de cambio no apuntado, pero después se puede permitir finalizar. Ver `src/features/workouts/use-workout.ts`, líneas 389 y 424. El plegado normal sí conserva los borradores. El motor sigue intacto.

El auditor comprobó en memoria dos borradores, el plegado, ambos clics de finalización, la salida de la corrección del historial, guardar uno y descartar otro, cambios externos, la desactivación de la confirmación de eliminación al plegar y los decimales. Verificó medidas y capturas. Programación obtuvo 172/172 pruebas dirigidas y 859/859 en el control completo. Las huellas coinciden con la revisión de `logger.tsx` (`e64889a6c476`), `exercise-card.tsx` (`c11ecb91d28f`), `number-input.tsx` (`6144ed836849`) y `tests/save-flow.test.ts` (`880016438ac8`).

**PWA del 15 · 3/3 en Chrome 158 para Windows.** La compilación local `CGNw5-BsOhMlZuVXLdInP` conservó las cinco operaciones ficticias pendientes con el service worker real en instalación limpia, actualización desde entrega 1 y actualización interrumpida. El archivo incompleto quedó fuera de la caché. Los recorridos no cubren la instalación en el sistema operativo, iOS, hardware, autenticación ni sincronización remota. [Informe de la PWA](C:/Users/jaime/Documents/GYMPRO-evidencia-avance-local-2026-12-16/prueba-pwa/candidata-15/INFORME.md).

Los archivos sin seguimiento son imprescindibles. Dirección verificó la coincidencia del texto OFL con ambas familias normalizando espacios y saltos, sin afirmar identidad binaria. Pendientes las pruebas en ambos iPhone. [Relevo y texto para Claude](docs/relevo-claude-2026-12-16.md).

## Antecedentes

**15 de diciembre · Marcador A–D antes de la revisión dirigida.** La auditoría adicional de la versión previa dio **APROBADO CON CORRECCIONES** para el relevo. Se bloquea la finalización y la salida de la corrección del historial mientras haya borradores de opciones, también plegados. Se corrigió el recorte de pesos largos. 172/172 pruebas dirigidas y `npm run check` completo con 859/859 pruebas. Chrome aislado comprobó la recuperación, el cierre y la lectura a 320, 360, 390 y 393 px. Los borradores viven en memoria hasta resolverlos. Pendientes los dos iPhone y la decisión de Jaime. Sin autorización para publicar. [Pruebas, límites y capturas](docs/relevo-claude-2026-12-16.md).

**15 de diciembre · Candidata local.** Licencia común de Barlow incorporada y guía para los dos iPhone preparada. Las pruebas físicas esperan un entorno aislado confirmado. Dirección confirmó la coincidencia del texto de licencia normalizado. Sin cambios en la entrega 1 congelada ni autorización para publicar. [Guía](docs/prueba-iphone-2026-12-16.md) · [Procedencia y comprobación](docs/relevo-claude-2026-12-16.md)

- **APROBADO para el relevo a Claude** en la revisión independiente final de las dos correcciones. Sin nuevos bloqueos ni autorización de commit, fusión o publicación. Pendientes iPhone y aprobación de Jaime.
- **Revisión independiente de la candidata anterior comunicada por Jaime · APROBADO CON CORRECCIONES.** Sin bloqueos nuevos de guardado. Corregida la reanudación remota de FUT-001 tras fallar la lectura de la pausa. Si el contador no avanza se mantiene la precaución. También se corrigió la visibilidad del aviso de escritura a 320 px. Entrega 1 intacta. Control final con 855/855 pruebas y compilación correcta. [Evidencias y límites](docs/relevo-claude-2026-12-16.md).
- **2026-12-14 · Candidata aislada en `codex/avance-local`.** Sobre la entrega 1 congelada se añadieron FUT-001 en Perfil y Marcador A–D, incluida la selección de tarjeta al recuperar series. Comprobación local completa con 852 pruebas y compilación, más Chrome aislado con datos ficticios. Sin publicar. [Mapa, bases y límites](docs/relevo-claude-2026-12-16.md).
- Fase 1: cerrada.
- Fase 2: aprobada por el propietario el 2026-12-09.
- Fase 3 (rama `fase-3`): correcciones de la revisión hechas (134/134, build, audit 0, 11/11 en Supabase real; detalle en REVIEW.md). Aislamiento comprobado también en pantalla con la segunda cuenta. **Aprobada** el 2026-12-09. Respaldada en GitHub.
- Fase 4 (rama `fase-4`): registro de entrenamientos terminado y probado (175/175, build, audit 0, migración aplicada; detalle en REVIEW.md). Respaldada en GitHub (2026-12-09). Después, cinco correcciones de interfaz (`de96403`, 179/179), subidas a GitHub. Revisión independiente: aprobación funcional con correcciones de fiabilidad, hechas el 2026-12-10 (214/214). Cierre el 2026-12-10: migración `workout_reliability` aplicada, concurrencia real y cambio de cuenta comprobados (216/216, build, audit 0; detalle en REVIEW.md). Respaldada en GitHub (2026-12-10). **Aprobada** el 2026-12-10.
- Fase 5 (rama `fase-5`): historial, calendario, ficha y gráficos por ejercicio, récords, inicio nuevo y exportación CSV/JSON. Migración `history_stats` aplicada; probada en la app. Revisión independiente: corregido que el récord de repeticiones tapaba al de peso del mismo día y que la exportación ignoraba fechas no válidas; 263/263, build, audit 0 (detalle en REVIEW.md). Migración `records_per_kind` aplicada con autorización y verificada en Supabase real y en pantalla. Revisión independiente final: **aprobada definitivamente** el 2026-12-10. Detalle menor, no bloqueante: la ficha del ejercicio y el resumen del entrenamiento presentan los récords de forma algo distinta. Respaldada en GitHub (2026-12-10) con autorización. Sin merge con `main` ni despliegue.
- Fase 6 (rama `fase-6`): plan en [docs/plan-fase-6.md](docs/plan-fase-6.md). Etapa 6.1 (auditoría, solo lectura) hecha el 2026-12-10. Etapa 6.2 (copias de seguridad) hecha el 2026-12-10: [`npm run copia`](docs/copias-de-seguridad.md), primera copia real restaurada y comprobada. Etapa 6.3 (protecciones) hecha el 2026-12-10: reintentos limitados y política de contenido (CSP) completa; 282/282, build y comprobación en el navegador. Etapa 6.4 (cuentas) hecha el 2026-12-10: eliminar cuenta hecho (291/291; migración `delete_account` aplicada con autorización y probada en Supabase real); recuperación de contraseña manual por decisión del propietario; pantalla revisada; el propietario activó «Require current password when updating». Etapa 6.5 (sin Internet) programada el 2026-12-10: aplicación instalable y entrenamiento recuperable sin conexión ([detalle](docs/sin-conexion.md)); 318/318, build y prueba en el navegador con el servidor apagado. Probada también con la cuenta real y un entrenamiento de prueba (borrado después; datos idénticos): lo apuntado sin conexión llegó a Supabase. Falta probar en móviles (6.8). Etapa 6.6 (accesibilidad) hecha el 2026-12-10: revisión con axe y teclado, problemas corregidos y obligaciones documentadas ([detalle](docs/accesibilidad.md)); 347/347 y build. Sin probar con lector de pantalla real. Etapa 6.7 (privacidad) hecha el 2026-12-10: datos, retención, región y proveedores revisados, y borradores de política de privacidad y condiciones sin publicar ([detalle](docs/privacidad.md)); solo documentos. Falta la revisión de un profesional antes de comercializar. Resultados en REVIEW.md, pendientes de revisión.
- Etapa 6.8 (hecha el 2026-12-10, pendiente de revisión): publicada en https://gympro-livid.vercel.app (plan Hobby, región Fráncfort, rama de producción `fase-6`, sin merge con `main`). Comprobado desde fuera: sin sesión solo se llega al acceso, no se sirven archivos internos, ninguna clave en los archivos del navegador y cabeceras de seguridad activas. En el iPhone del propietario: acceso y entrenamiento sin conexión; al volver Internet llegaron las 7 series (3 hechas) sin duplicados. Observado: el aviso «Sin conexión» tarda en aparecer al quitar el wifi. La segunda persona entra desde su móvil y solo ve sus datos. Límite de intentos de acceso activo en Vercel y comprobado (10 por minuto). Cada `push` a `fase-6` publica. Pendiente menor: `NEXT_PUBLIC_SITE_URL` con la dirección real.
- Etapa 6.9 (informe final) hecha el 2026-12-10. Revisión independiente: **fase 6 aprobada con correcciones**.
- Cierre (rama `fase-7`, 2026-12-10, sin subir): importación de rutinas, reintentos que se detienen, limpieza del dispositivo al eliminar la cuenta, reconstrucción desde una copia y documentos de costes y publicación; 426/426, build, audit 0 ([REVIEW.md](REVIEW.md)). Migración `import_routine` aplicada con autorización y probada con una rutina de prueba (borrada; datos idénticos). **Pendiente:** tareas del propietario ([lista](docs/tareas-manuales.md)) y la última revisión.
- Última revisión independiente (2026-12-10): **aprobada con correcciones, sin autorización para publicar.** Corregido: los nombres de ejercicio que valen para varios ahora preguntan; eliminar la cuenta ya no borra nada antes de que el servidor lo confirme; si la limpieza falla, se avisa. 458/458, build, audit 0. Guía de configuración y pruebas manuales en [docs/tareas-manuales.md](docs/tareas-manuales.md), parte 1 (cuentas y servicios) **hecha** por el propietario el 2026-12-10; parte 2 (pruebas con una cuenta temporal) **superada**; parte 3 (reconstrucción y aviso de reintentos en un Supabase temporal) **superada**; falta la 4 (móviles, después de publicar). Pendiente de otra revisión.
- **Publicada el 2026-12-10** desde `main` (`cf90e7b`) en https://gympro-livid.vercel.app. Sin hacer: la prueba sin Internet en los móviles (decisión del propietario) y confirmar el acceso de la segunda cuenta ([informe](docs/informe-publicacion.md)).
- 2026-12-10: biblioteca ampliada de 89 a 158 ejercicios (migración `more_exercises`, aplicada con autorización; solo añade filas). Imágenes por ejercicio: posible más adelante, sin decidir.
- 2026-12-11: ajustes de cada máquina («Polea 8, asiento 4») debajo del nombre del ejercicio al entrenar, y correcciones de las auditorías de Gemini y ChatGPT ([informe](docs/informe-correcciones.md)). Segunda ronda de auditorías corregida el mismo día. Probado en local (505 pruebas); Migración `20261211151355_exercise_setups` aplicada con autorización el 2026-12-11, tras una copia verificada; aislamiento entre las dos cuentas comprobado en Supabase real sin guardar datos. **Publicada** (`3a20c9b`). En el móvil del propietario, ajuste guardado y prueba sin Internet **superada** (comprobadas las series en la base de datos). Falta el segundo móvil. Guardar un ajuste necesita Internet. Idea pendiente: fotos de las máquinas.
- 2026-12-11: tercera auditoría (apta para uso diario). Correcciones hechas en la rama `correcciones-auditoria-3` (509 pruebas, build, audit 0), **sin publicar** ([informe](docs/informe-correcciones.md)). Pendiente: autorización para publicar, segundo móvil y una copia nueva con `npm run copia`. Las mejoras de comodidad quedan para después de usarla unos días.
- 2026-12-12: **entrega 1a del guardado (aislamiento de las dos cuentas)** en la rama `claude/guardado-fiable`, **en commit, sin subir ni publicar** ([informe](REVIEW.md), [plan](docs/plan-guardado-v2-2026-12-12.md)). 1a aprobada por el propietario.
- 2026-12-13: **entrega 1b del guardado (no perder ni pisar)** en la misma rama, **aprobada por el propietario, en commit, sin subir ni publicar** ([informe](REVIEW.md)). La auditoría independiente la declaró primero no aprobada (D01 a D12); corregidos D01 a D04 y, después, D03-R1 y D04-R1, **Codex dio veredicto técnico favorable**, con las 816 pruebas (32 archivos) superadas. D05 a D12 siguen en sus entregas. Mejoras menores pendientes: ejemplo de `weight_required` en las pruebas y comprobar más contenido tras recargar. Sin probar en móviles reales, Safari ni Supabase real.
- 2026-12-14. **Entrega 1 con el arreglo del orden de envío** en `codex/entrega-1`, desde `f8cdc6d`. Solo cambia `waits` y se añaden siete pruebas. Codex verificó lint, tipos, 823 pruebas, compilación y una muestra de 12 secuencias con una pestaña. Diez acabaron guardadas correctamente y dos conservaron un conflicto de orden ya presente en la base. [Resultados y límites](REVIEW.md). La revisión previa del parche fue «aprobado con correcciones». Pendiente de decisión del propietario, sin commit del arreglo ni publicación. 2a y 2b en pausa.
- 2026-12-14. **Ampliación de entrega 1 para la semilla 2525** sobre el parche anterior. `merge` conserva el orden local al renovar altas si la secuencia de operaciones en disco coincide con la base y se lee íntegra. Dos regresiones añadidas. `npm run check` completo con 825 pruebas y 22/22 secuencias dirigidas sin diferencias detectadas ([detalle](REVIEW.md)). Pendiente de revisión de Claude y decisión del propietario. Sin commit ni publicación.
- Preferencia permanente: **sin métricas de volumen** (kg × repeticiones) en ninguna fase.
- Importar rutinas de Gemini u otra IA (JSON y CSV): programado el 2026-12-10 ([guía](docs/importar-rutinas.md)). Activado en Supabase y publicado el 2026-12-10. Probado por el propietario con una rutina real de Gemini: se guardó completa, pero la pantalla de la rutina no mostraba RIR/RPE ni notas; corregido. A petición del propietario, botón «Cambiar ejercicio» en las rutinas guardadas (conserva objetivos y notas, borra el peso).

## Supabase
Proyecto de pruebas `gympro` (ref `pdxrlickzbayqmjyxjia`, eu-central-1, gratuito). Registro cerrado, contraseña mínima 12, 2 cuentas.
Aplicadas: `20261209191330_initial_schema`, `20261209194421_start_workout_lock`, `20261209200740_exercise_library`, `20261209200753_routine_functions`, `20261209203424_routine_reliability`, `20261209222403_workout_logging`, `20261209232619_workout_reliability`, `20261210000636_history_stats`, `20261210090754_records_per_kind`, `20261210124143_delete_account`, `20261210150028_import_routine`, `20261210202826_more_exercises`, `20261211151355_exercise_setups`. No añadir a la segunda persona como miembro de la organización.

## Antes de publicar
- Recuperación de contraseña: **manual** (README), decidido el 2026-12-10. Si algún día se añade correo: poner `EMAIL_RECOVERY_ENABLED = true` y probar la recuperación (comprobar que el token trae `amr` = `recovery`).
- ~~Probar el cambio de contraseña.~~ Probado el 2026-12-10 con «Require current password when updating» activado.
- ~~2FA en Supabase, GitHub y Vercel.~~ Hecho el 2026-12-10, junto con: sin vistas previas en Vercel, sin entrenamiento de IA y sin formas de pago.
- Al desplegar en Vercel, ejecutar las funciones en Fráncfort (por defecto, Washington).

## Fase 6
- Abrir y recargar sin Internet; recuperar el entrenamiento offline mediante la PWA (hecho y probado en PC en 6.5; falta en móviles).
- Sonido, vibración y notificaciones con la pantalla apagada (no garantizados; límites en docs/sin-conexion.md).
- Pruebas en dispositivos físicos Android e iOS.
- Copias de seguridad y restauración probada (hecho en 6.2; repetir la copia cada semana).
- CSP completa (hecha en 6.3), límite de intentos de acceso en Vercel (6.8), revisión de dependencias (6.1).

### Auditoría antes de publicar (pedida el 2026-12-10)
Detalle en REQUIREMENTS.md y SECURITY.md. Sin gastos, cambios de plan ni cambios remotos sin autorización. **No publicar hasta revisar juntos el informe.**
- [x] Planes, cuotas, alertas y límites de gasto en Vercel y Supabase (6.1; ambos en plan gratuito, con avisos automáticos).
- [x] Evaluar Cloudflare (sin instalarlo): no se recomienda.
- [x] Auditoría de seguridad de Supabase y de secretos (6.1).
- [x] Protección contra consumo descontrolado (6.3 y límite de intentos de acceso en 6.8).
- [x] Accesibilidad y obligaciones en España y la UE (6.6, con axe; sin Lighthouse).
- [x] Privacidad y preparación legal (6.7, borradores sin revisar por un profesional).
- [x] Copias de seguridad con una restauración probada (6.2).
- [x] Informe final con la tabla de riesgos (6.9).

Punto de partida: en el repositorio no hay configuración de Vercel ni consta ningún despliegue, así que su plan y ajustes se comprobarán con la cuenta del propietario. La eliminación de cuenta, que ya formaba parte del MVP, se programó en la 6.4.

## Decisiones de diseño
- Pesos en kg; `load_type` distingue carga externa, lastre y asistido.
- Claves compuestas `(id, user_id)`. Ejercicios en uso se archivan; borrar una rutina conserva el historial.
- Una sesión abierta por usuario; `start_workout()` atómico e idempotente. Columna `version` para conflictos.
- Auth solo en servidor, cookies `httpOnly`.
- Biblioteca de 89 ejercicios cargada por migración. Reordenar y duplicar rutinas mediante funciones SQL atómicas.
- Altas de rutinas, días y ejercicios con funciones SQL transaccionales e identificador del cliente (sin duplicados al reintentar).
- Perfil: nombre y modo claro/oscuro. La unidad lb no se ofrece todavía.
- Entrenamientos: cola local por usuario y sesión; cada cambio lleva versión e identificador de operación (`apply_workout_change`). Récords calculados al consultar (`exercise_history`).
- Un entrenamiento se edita en una sola pestaña (Web Locks). Una serie hecha exige peso salvo con peso corporal (trigger en la base de datos).
- Historial y estadísticas: funciones SQL de solo lectura (`history_sessions`, `workout_records`, `exercise_marks`); nada precalculado. Zona horaria por cookie `tz`. Gráfico propio en SVG, sin librería.
