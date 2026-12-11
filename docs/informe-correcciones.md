# Correcciones tras las auditorías de Gemini y ChatGPT (2026-12-11)

Cada fallo se comprobó en el código antes de tocarlo. **Nada está publicado** y la tabla `exercise_setups` no existe todavía en la base de datos real.

## Corregido

| Fallo | Quién | Qué se hizo |
|---|---|---|
| Si fallaba la lectura de los ajustes, no se abría el entrenamiento | Ambos | `getSetups()` devuelve «no se saben» y se entrena igual, con un aviso |
| Vaciar un número para corregirlo desmarcaba la serie y quitaba el descanso | Gemini | Se espera a salir del campo |
| «Anterior» sobrescribía una serie ya hecha | Gemini | Desactivado en series hechas |
| Una pestaña antigua podía volver a guardar la copia de otra cuenta | ChatGPT | Se apunta qué cuenta está abierta; las demás no escriben |
| Sin Web Locks, dos pestañas podían pisarse los cambios | ChatGPT | Solo escribe la última que se abre |
| «Guardado» en verde estando sin conexión (si el aparato creía tener red) | Ambos | Si el servidor no responde, pone «Sin conexión». El texto es «Guardado en la nube» |
| Decía «guardado en este dispositivo» aunque el almacenamiento fallara | ChatGPT | Solo lo dice si es verdad; avisa si no se puede guardar la copia sin conexión |
| Ajustes: editables mientras se guardaban, foco perdido, botón pequeño, color de acción | Ambos | Nuevo bloque «Mi configuración» debajo del nombre |
| Ajustes cambiados en otro dispositivo no aparecían | ChatGPT | Se releen al volver a la aplicación o recuperar Internet |
| La importación no proponía las variantes nuevas | Ambos | Nombres de los 69 ejercicios nuevos; «Preacher curl» ahora pregunta |

## Comprobaciones

- `npm run check` (lint, tipos, 494 pruebas, compilación): correcto.
- `npm audit`: 0 vulnerabilidades.
- En el navegador, a tamaño de móvil y con datos de ejemplo: corrección de una serie hecha, nuevo diseño, error al guardar un ajuste sin red, cierre con Escape y opciones de un ejercicio sin máquina. Sin errores en consola.

## Sin comprobar

- Guardar un ajuste contra la base de datos real (la tabla aún no existe).
- El cambio de cuenta entre pestañas y el caso sin Web Locks: solo con pruebas automáticas, no en un navegador real.
- La prueba completa sin Internet en los dos móviles.
- La copia de seguridad con la tabla nueva contra la base de datos real.

## No hecho a propósito

- Las mejoras de experiencia (botones +2,5 kg, cabecera fija, ocultar el menú al entrenar, plegar ejercicios, pantalla siempre encendida, resumen final, etc.). ChatGPT recomienda usar antes la app varios entrenamientos.
- Fechas en hora peninsular y pitido tras cambiar de aplicación en iPhone (menores, señalados por Gemini).
