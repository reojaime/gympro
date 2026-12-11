# Correcciones tras las auditorías de Gemini y ChatGPT (2026-12-11)

Cada fallo se comprobó en el código antes de tocarlo. **Publicado el 2026-12-11** con autorización del propietario (ver «Publicación»).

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

## Tercera ronda (2026-12-11, sin publicar)

Rama `correcciones-auditoria-3`. Las dos auditorías consideran la versión publicada apta para el uso diario.

| Fallo | Quién | Qué se hizo |
|---|---|---|
| La pantalla antigua se ocultaba, pero seguía enviando y retenía el turno de la pestaña | Ambos | Se desmonta entera: suelta el turno y no pide nada. Lo pendiente se conserva |
| Con «Atrás», una pantalla antigua podía volver a poner su cuenta como la abierta | ChatGPT | Cada respuesta del servidor se aplica una sola vez |
| Al volver Internet ponía «Guardado en la nube» antes de comprobarlo | Ambos | Vuelve a poner «Comprobando…» hasta que el servidor contesta |
| Salía en verde habiendo cambios ilegibles sin revisar | ChatGPT | Pone «Faltan cambios por revisar» |
| El cartel sin conexión podía prometer que guardaba cuando el almacenamiento ya fallaba | ChatGPT | Ya no promete nada; del guardado informa solo el entrenamiento |
| El cartel se quedaba en «Sin conexión» al reabrir la app con Internet | Gemini | Lo revisa al volver a la aplicación |
| «Descartar» podía borrar cambios de un entrenamiento abierto en otra pestaña | ChatGPT | No deja mientras esté abierto |
| «Cerrar sesión» sin Internet borraba la copia del entrenamiento | Gemini | Sin conexión no cierra sesión y lo dice |
| Una copia de seguridad podía darse por buena sin la tabla de ajustes | Ambos | Si falta cualquier tabla, no hay copia. Las antiguas se siguen pudiendo abrir |

Comprobado: `npm run check` (509 pruebas y compilación) y `npm audit` (0). En el navegador, con datos de ejemplo y el servidor simulado: reconexión lenta, wifi sin Internet, cambio de cuenta desde otra pestaña (la antigua suelta el turno y lo recupera al volver su cuenta) y aviso de cambios ilegibles.

Solo con pruebas automáticas: «Atrás» y «Descartar» con otra pestaña abierta. Sin probar: el aviso al cerrar sesión sin conexión.

## Comprobaciones

Primera y segunda ronda:

- `npm run check` (lint, tipos, 505 pruebas, compilación): correcto.
- `npm audit`: 0 vulnerabilidades.
- En el navegador, a tamaño de móvil y con datos de ejemplo: corrección de una serie hecha, nuevo diseño, error al guardar un ajuste sin red, cierre con Escape y opciones de un ejercicio sin máquina. Sin errores en consola.
- Segunda ronda, también en el navegador: temporizador sin conexión, aviso de número no válido, formulario de ajustes (confirmar al descartar, bloqueo al guardar, error sin red, foco), opciones de un ejercicio con barra, cierre de sesión desde otra pestaña y segunda pestaña del mismo entrenamiento.

## Sin comprobar

- La pantalla «Actualiza el navegador» (sin Web Locks) y volver a entrar tras cerrar sesión en la misma pestaña.
- Con las dos cuentas reales: que una pestaña antigua no reciba datos de la otra (solo con pruebas automáticas).
- La prueba sin Internet en el segundo móvil (en el del propietario, superada).
- La copia de seguridad con la tabla nueva contra la base de datos real.

## Publicación (2026-12-11)

| Paso | Resultado |
|---|---|
| Copia de seguridad previa | Correcta y con la restauración comprobada |
| Migración `20261211151355_exercise_setups` | Aplicada. Rutinas, entrenamientos (2) y series (42) iguales antes y después |
| Aislamiento en Supabase real | Cada cuenta ve solo lo suyo y no puede leer, cambiar, borrar ni crear ajustes de la otra; sin sesión no hay acceso. La prueba no guardó datos |
| Web publicada | `3a20c9b`. Páginas privadas cerradas sin sesión y cabeceras de seguridad presentes |
| Sin red, en Edge de escritorio | Se instala y al abrir la app sale la pantalla sin conexión |

En el móvil del propietario, el mismo día:

- Guardar un ajuste de máquina: correcto, comprobado en la base de datos.
- Sin Internet: 3 series visibles tras cerrar la app en modo avión; una cuarta añadida sin conexión; al volver Internet se finalizó y las 4 llegaron con sus pesos y repeticiones, sin faltar ni duplicarse.

Pendiente: lo mismo en el segundo móvil y repetir `npm run copia`.

## No hecho a propósito

- Las mejoras de experiencia (botones +2,5 kg, cabecera fija, ocultar el menú al entrenar, plegar ejercicios, pantalla siempre encendida, resumen final, etc.). ChatGPT recomienda usar antes la app varios entrenamientos.
- Fechas en hora peninsular y pitido tras cambiar de aplicación en iPhone (menores, señalados por Gemini).
