# Estado de GYMPRO (actualizado 2026-12-11)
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
- 2026-12-12: **entrega 1a del guardado (aislamiento de las dos cuentas)** en la rama `claude/guardado-fiable`, **en commit, sin subir ni publicar** ([informe](REVIEW.md), [plan](docs/plan-guardado-v2-2026-12-12.md)). Pendiente: revisión del propietario. La 1b no está empezada.
- Preferencia permanente: **sin métricas de volumen** (kg × repeticiones) en ninguna fase.
- Importar rutinas de Gemini u otra IA (JSON y CSV): programado el 2026-12-10 ([guía](docs/importar-rutinas.md)). Activado en Supabase y publicado el 2026-12-10. Probado por el propietario con una rutina real de Gemini: se guardó completa, pero la pantalla de la rutina no mostraba RIR/RPE ni notas; corregido. A petición del propietario, botón «Cambiar ejercicio» en las rutinas guardadas (conserva objetivos y notas, borra el peso).

## Supabase
Proyecto de pruebas `gympro` (ref `pdxrlickzbayqmjyxjia`, eu-central-1, gratuito). Registro cerrado, contraseña mínima 12, 2 cuentas.
Aplicadas: `20261209191330_initial_schema`, `20261209194421_start_workout_lock`, `20261209200740_exercise_library`, `20261209200753_routine_functions`, `20261209203424_routine_reliability`, `20261209222403_workout_logging`, `20261209232619_workout_reliability`, `20261210000636_history_stats`, `20261210090754_records_per_kind`, `20261210124143_delete_account`, `20261210150028_import_routine`. No añadir a la segunda persona como miembro de la organización.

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
