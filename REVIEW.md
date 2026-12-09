# Cierre de la Fase 4: correcciones de fiabilidad

2026-12-10 · rama `fase-4` · sobre `d292461` · diff: `revision-fase-4-correcciones.diff` · **pendiente de aprobación del propietario**.

El informe original de la fase 4 está en el historial de Git (`git show d292461:REVIEW.md`).

## Estado
- Código y pruebas: hechos.
- Migración `20261209235900_workout_reliability`: **sin aplicar** en Supabase (requiere autorización).
- Peticiones simultáneas contra Supabase: script preparado, **sin ejecutar** (necesita la migración y la contraseña del propietario).
- Estas correcciones **no se han subido** a GitHub. Las fases 3 y 4 anteriores sí estaban respaldadas.

## Cambios por punto de la revisión
1. **Finalizar:** al finalizar, cancelar o terminar de corregir se bloquea la edición y la cola rechaza cambios nuevos. Solo se da por finalizado si no queda nada pendiente; si falla, vuelven los controles con los datos. Cancelar avisa de cuántos cambios sin enviar se descartarán.
2. **Series:** borrar el peso (carga externa o asistida) o las repeticiones desmarca la serie y lo explica. La base de datos lo rechaza además con un trigger. Peso corporal sin lastre sigue valiendo. Un peso desconocido ya no cuenta como 0 kg en récords, comparaciones ni textos.
3. **Pestañas y guardado:** un entrenamiento se edita en una sola pestaña (Web Locks); la otra puede tomar el relevo. Una cola dañada se aparta y se avisa, no se borra. Sin `localStorage`, la cola queda en memoria, el mensaje lo dice y el navegador pregunta antes de salir.
4. **Conflictos:** quitar un ejercicio avisa si otro dispositivo cambió o añadió series. Reordenar ya no pisa el orden del otro, ni al reintentar. El aviso muestra «Lo tuyo» y «Guardado».
5. **Récords:** el comportamiento ya era correcto salvo el peso ausente (corregido). Pruebas nuevas: borrar un entrenamiento entero y peso corporal con y sin lastre.
6. **Visual:** el temporizador no tapa los últimos botones a 320 ni a 390 px. A 320 px el botón «−15» pisaba la cuenta atrás: corregido.
7. **Aplazado:** documentado abajo y en REQUIREMENTS.md.

## Migración nueva
No borra datos ni modifica migraciones anteriores.
- Función `private.require_weight` y trigger `require_weight` en `workout_sets`.
- Columna `workout_sessions.order_op`.
- `apply_workout_change` y `exercise_history` redefinidas (`SECURITY INVOKER`, `search_path` vacío, mismos permisos).

**Hay que aplicarla para usar este código:** sin ella, quitar un ejercicio con series hechas se mostraría siempre como conflicto, y las reglas de peso y orden no se aplicarían en la base de datos.

## Resultados reales
- `npm run check` (lint, tipos, pruebas, build): correcto, **214/214** pruebas.
- `npm audit`: 0 vulnerabilidades.
- Sin dependencias nuevas.

## Probado en la app (navegador integrado, Supabase real, datos de prueba ya eliminados)
| Caso | Resultado |
|---|---|
| Borrar el peso de una serie hecha | Se desmarca y queda guardado |
| Finalizar con el servidor lento (simulado) | Edición bloqueada; finaliza una vez |
| Finalizar sin conexión (simulada) | No finaliza; vuelven los controles; no se pierde nada |
| Cancelar con cambios pendientes | Avisa de que se descartarán |
| Respuesta perdida (simulada) | Reintenta solo, sin duplicar ni conflicto |
| Recargar con un cambio sin enviar | Se recupera y se envía |
| Navegador que no deja guardar (simulado) | Mensaje correcto; se envía al volver |
| Cola dañada | Aviso; los datos se conservan hasta que se descartan |
| Dos pestañas | Segunda bloqueada; relevo manual y automático al cerrar |
| Conflicto en una serie (otro dispositivo simulado con SQL) | Muestra las dos versiones; descartar recupera la guardada |
| Cerrar sesión con cambios pendientes | Avisa y permite no salir |
| Temporizador y campos a 320 y 390 px | Sin solapes ni desplazamiento horizontal |

La rutina personal no se ha tocado.

## Probado solo con pruebas automáticas (base de datos local PGlite)
Rechazo de series sin peso en la base de datos, conflictos al quitar un ejercicio y al reordenar (con reintentos), récords asistidos y de peso corporal, recálculo al corregir y borrar. Cambio de cuenta con pendientes: prueba de la acción de servidor y de la cola.

## No probado
- Peticiones realmente simultáneas (pendiente: `npm run verify:concurrency`).
- Los conflictos de quitar ejercicio y reordenar en la app contra Supabase (necesitan la migración).
- Cambiar de cuenta en pantalla con cambios pendientes.
- Móvil físico, corte real de red, sonido y vibración.

## Limitaciones
- Un navegador sin Web Locks no protege frente a dos pestañas.
- Sin `localStorage`, cerrar o recargar la pestaña pierde lo no enviado (se avisa).
- A 320 px un peso de seis cifras (999,999) no se ve entero; los habituales (122,75) sí.

## Tareas manuales
1. Autorizar la migración.
2. Tras aplicarla, ejecutar `npm run verify:concurrency -- tu-correo` y escribir la contraseña.
3. Autorizar la subida a GitHub.

## Aplazado a la fase 6
- Abrir y recargar la aplicación sin Internet.
- Recuperar el entrenamiento sin conexión mediante la PWA (no hay service worker).
- Sonido, vibración y notificaciones con la pantalla apagada o la app en segundo plano: hoy no están garantizados.
- Pruebas en dispositivos físicos Android e iOS.
- Copias de seguridad y restauración probada.
- Seguridad pendiente de fases anteriores: CSP completa, límites de acceso y revisión de dependencias. Antes de publicar: correo propio y recuperación de contraseña, «Require current password when updating» y 2FA.

**Obligatorio antes de publicar:** importar rutinas creadas con Gemini u otra IA, en JSON y CSV.

## Siguiente
Fase 5, solo tras la aprobación.
