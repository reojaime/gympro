# Correcciones tras las auditorías de Gemini y ChatGPT (2026-12-11)

Cada fallo se comprobó en el código antes de tocarlo. **Nada está publicado** y la tabla `exercise_setups` no existe todavía en la base de datos real.

## Corregido

| Fallo | Quién | Qué se hizo |
|---|---|---|
| Si fallaba la lectura de los ajustes, no se abría el entrenamiento | Ambos | `getSetups()` devuelve «no se saben» y se entrena igual, con un aviso |
| Vaciar un número para corregirlo desmarcaba la serie y quitaba el descanso | Gemini | Se espera a salir del campo |
| «Anterior» sobrescribía una serie ya hecha | Gemini | Desactivado en series hechas |
| Una pestaña antigua podía volver a guardar la copia de otra cuenta | ChatGPT | Se apunta qué cuenta está abierta; las demás no escriben |
| Sin Web Locks, dos pestañas podían pisarse los cambios | ChatGPT | Sustituido en la segunda ronda (abajo) |
| «Guardado» en verde estando sin conexión (si el aparato creía tener red) | Ambos | Si el servidor no responde, pone «Sin conexión». El texto es «Guardado en la nube» |
| Decía «guardado en este dispositivo» aunque el almacenamiento fallara | ChatGPT | Solo lo dice si es verdad; avisa si no se puede guardar la copia sin conexión |
| Ajustes: editables mientras se guardaban, foco perdido, botón pequeño, color de acción | Ambos | Nuevo bloque «Mi configuración» debajo del nombre |
| Ajustes cambiados en otro dispositivo no aparecían | ChatGPT | Se releen al volver a la aplicación o recuperar Internet |
| La importación no proponía las variantes nuevas | Ambos | Nombres de los 69 ejercicios nuevos; «Preacher curl» ahora pregunta |

## Segunda ronda (2026-12-11)

| Fallo | Quién | Qué se hizo |
|---|---|---|
| Una pestaña antigua podía recibir los ajustes o el historial de la otra cuenta | Ambos | El servidor comprueba de quién es la pantalla antes de contestar |
| Tras eliminar una cuenta, una pestaña antigua podía volver a guardar su copia | Ambos | La marca de cuenta se vacía en vez de borrarse |
| Una pantalla antigua seguía abierta tras cerrar sesión o entrar otra persona | ChatGPT | Se cambia por «Esta sesión ya no está abierta» |
| Sin Web Locks, dos pestañas aún podían escribir a la vez | ChatGPT | En esos navegadores (anteriores a 2022) no se edita: pide actualizar |
| «Guardado en la nube» antes de haberlo comprobado | ChatGPT | Pone «Comprobando…» hasta que el servidor contesta |
| Sin almacenamiento, el cartel sin conexión seguía diciendo que guardaba | ChatGPT | Lo dice solo si es verdad |
| El formulario de ajustes se podía cerrar mientras guardaba y perder lo escrito | ChatGPT | Bloqueado al guardar; pregunta antes de descartar |
| «Añadir ajuste» desde opciones dejaba el panel abierto y perdía el foco | Gemini | Cierra el panel y devuelve el foco |
| El temporizador flotaba en la pantalla sin conexión | Gemini | Pegado abajo |
| El aviso rojo de un número no válido se quedaba puesto | Gemini | Desaparece al salir de la casilla |
| `npm run copia` fallaría antes de crear la tabla nueva | Ambos | Copia todo lo demás y avisa |

## Comprobaciones

- `npm run check` (lint, tipos, 505 pruebas, compilación): correcto.
- `npm audit`: 0 vulnerabilidades.
- En el navegador, a tamaño de móvil y con datos de ejemplo: corrección de una serie hecha, nuevo diseño, error al guardar un ajuste sin red, cierre con Escape y opciones de un ejercicio sin máquina. Sin errores en consola.
- Segunda ronda, también en el navegador: temporizador sin conexión, aviso de número no válido, formulario de ajustes (confirmar al descartar, bloqueo al guardar, error sin red, foco), opciones de un ejercicio con barra, cierre de sesión desde otra pestaña y segunda pestaña del mismo entrenamiento.

## Sin comprobar

- Guardar un ajuste contra la base de datos real (la tabla aún no existe).
- La pantalla «Actualiza el navegador» (sin Web Locks) y volver a entrar tras cerrar sesión en la misma pestaña.
- Con las dos cuentas reales: que una pestaña antigua no reciba datos de la otra (solo con pruebas automáticas).
- La prueba completa sin Internet en los dos móviles.
- La copia de seguridad con la tabla nueva contra la base de datos real.

## Orden para publicar (cada paso, con autorización)

1. `npm run copia` (avisará de que `exercise_setups` aún no existe).
2. Aplicar la migración `exercise_setups` en Supabase.
3. Publicar (`push` a `main`).
4. Guardar un ajuste con cada cuenta y repetir `npm run copia`.
5. Prueba sin Internet en los dos móviles.

## No hecho a propósito

- Las mejoras de experiencia (botones +2,5 kg, cabecera fija, ocultar el menú al entrenar, plegar ejercicios, pantalla siempre encendida, resumen final, etc.). ChatGPT recomienda usar antes la app varios entrenamientos.
- Fechas en hora peninsular y pitido tras cambiar de aplicación en iPhone (menores, señalados por Gemini).
