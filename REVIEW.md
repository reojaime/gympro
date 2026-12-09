# Cierre de la Fase 4

2026-12-10 · rama `fase-4` · diff desde la última revisión (`6cb2ea7`): `revision-fase-4-cierre.diff` · **pendiente de aprobación del propietario**.

El informe anterior (correcciones de fiabilidad) está en el historial de Git: `git show 6cb2ea7:REVIEW.md`.

## Estado
- Comprobaciones pedidas: hechas.
- Migración `20261209232619_workout_reliability` (antes `20261209235900`; solo cambia el número, que asigna Supabase): **aplicada** con autorización. Las anteriores no se han modificado ni repetido.
- Correcciones posteriores a `d292461`: subidas al GitHub privado con autorización (2026-12-10).

## Cambios de código desde la última revisión (`21e4c6c`)
1. **Cola dañada:** finalizar o terminar de corregir exige confirmar que se han revisado los datos. Si no se puede ni apartar la copia dañada, el aviso sale igualmente.
2. **Relevo entre pestañas:** se reprodujo el fallo (una respuesta atrasada de la pestaña anterior vaciaba la cola). Ahora una pestaña que ha perdido el bloqueo no puede tocarla.
3. **Sin almacenamiento local:** se avisa al abrir el entrenamiento y ningún mensaje afirma que los datos estén guardados en el dispositivo.

## Supabase
- Historial antes de aplicar: 6 migraciones; después: 7.
- Esquema remoto igual al local: columnas, restricciones, índices, políticas, RLS, permisos, funciones privadas y triggers (mismo recuento y hash), y contenido de las funciones de entrenamiento.
- Asesor de seguridad: un solo aviso, protección de contraseñas filtradas desactivada (función de pago).

## Concurrencia real (`npm run verify:concurrency`, contraseña escrita por el propietario)
| Caso | Resultado |
|---|---|
| 10 cambios simultáneos de una serie | OK: se guarda 1 y 9 avisan |
| 5 reintentos simultáneos del mismo cambio | OK: se aplica una vez |
| Dos reordenaciones simultáneas | OK: gana una, la otra avisa |
| 3 reintentos simultáneos de una reordenación | OK |
| Borrar un ejercicio mientras se corrige una serie | OK: la corrección no se pierde sin avisar |
| Serie hecha sin peso | OK: rechazada |
| Finalizar mientras llega un cambio | OK: entra antes de cerrar o avisa |
| Limpieza | OK: entrenamiento de prueba borrado, rutinas sin cambios |

## Cambio de cuenta en la interfaz real
Con un cambio sin enviar en la cuenta A, se cerró sesión en otra pestaña y se entró con la cuenta B (contraseñas escritas por el propietario).

| Comprobación | Resultado |
|---|---|
| La pestaña de A intenta enviar | «Hay otra cuenta abierta»; el servidor no cambia |
| B ve el entrenamiento o su pendiente | No; su dirección muestra «No encontrado» |
| El cambio pendiente | Se conserva en el dispositivo |
| A vuelve a entrar | Se envía solo y queda «Guardado» |

En el mismo entrenamiento de prueba, reordenar y quitar un ejercicio se guardan correctamente con la migración nueva. Después se eliminó: quedan 0 entrenamientos y la rutina personal intacta.

## Resultados locales
- `npm run check` (lint, tipos, pruebas, build): correcto, **216/216** pruebas.
- `npm audit`: 0 vulnerabilidades.
- Sin dependencias nuevas.

## No probado
- Las tarjetas de conflicto al quitar un ejercicio o reordenar, vistas en pantalla (el conflicto sí está probado en la base de datos real).
- Móvil físico, corte real de red, sonido y vibración.

## Limitaciones
- Un navegador sin Web Locks no protege frente a dos pestañas.
- Sin `localStorage`, cerrar o recargar la pestaña pierde lo no enviado (se avisa).
- A 320 px un peso de seis cifras (999,999) no se ve entero; los habituales (122,75) sí.

## Pendiente
- **Obligatorio antes de publicar:** importar rutinas creadas con Gemini u otra IA, en JSON y CSV.
- Funcionamiento sin Internet completo (fase 6).
- Pruebas en móviles físicos Android e iOS.
- Copias de seguridad y restauración probada.
- Seguridad: CSP completa, límites de acceso, revisión de dependencias; antes de publicar, correo propio y recuperación de contraseña, «Require current password when updating» y 2FA.

## Siguiente
Fase 5, solo tras la aprobación. Sin métricas de volumen total.
