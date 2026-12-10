# Fase 6: auditoría (6.1), copias (6.2), protecciones (6.3), cuentas (6.4), sin Internet (6.5), accesibilidad (6.6), privacidad (6.7) y publicación de prueba (6.8)

2026-12-10 · rama `fase-6` (parte de `fase-5`), sin merge con `main` · cambios remotos, todos con autorización: migración `delete_account` en Supabase (6.4), rama subida a GitHub y aplicación publicada en Vercel (6.8) · pendiente de revisión y aprobación del propietario.

El informe anterior (cierre de la fase 5) está en Git: `git show a240690:REVIEW.md`.

## Resumen
- **No se ha encontrado ninguna forma de que una cuenta, o alguien sin cuenta, lea o cambie datos ajenos.**
- Lo más urgente era que no había copias de seguridad: **ya hay una, y se ha comprobado que se restaura.**
- Con los planes gratuitos actuales no puede llegar una factura inesperada; si se superan los límites, el servicio se pausa o se restringe.

## Etapa 6.8: publicación de prueba y móviles
**Objetivo:** ponerla en Internet y probarla en móviles reales. Autorizada por el propietario el 2026-12-10. Dirección: https://gympro-livid.vercel.app

**Cambios:**
- `vercel.json`: el servidor se ejecuta en Fráncfort (commit `779510a`).
- Proyecto `gympro` en Vercel, plan Hobby (gratuito), con `fase-6` como rama de producción. El propietario pegó las tres variables de entorno.
- Regla del cortafuegos de Vercel: como máximo 10 envíos por minuto y dirección a `/login`.

**Resultados:**
| Comprobación | Resultado |
|---|---|
| `npm run check` antes de subir | Sin errores |
| 11 rutas privadas sin sesión | Todas llevan al acceso |
| Documentos internos y `.env` | No se sirven |
| 13 archivos que recibe el navegador | Ninguna clave |
| Conexión | HTTPS obligatorio, CSP y cabeceras activas, ejecución en `fra1` |
| Límite de intentos | 10 envíos aceptados; del 11 en adelante, rechazados (429). La pantalla se sigue pudiendo abrir |
| iPhone del propietario, sin conexión | El entrenamiento se recupera; al volver Internet llegaron 7 series (3 hechas) sin duplicados |
| Móvil de la segunda persona | Entra y solo ve sus datos (comprobado por los usuarios) |

**Observado:** el aviso «Sin conexión» tarda en aparecer al quitar el wifi. No se pierde nada, porque se guarda en el móvil antes de enviar. Sin cambios.

**No probado:** el modo sin conexión en el segundo móvil ni los avisos del descanso con la pantalla apagada. No pude abrir la dirección en mi navegador; las comprobaciones desde fuera se hicieron con peticiones directas.

**Riesgos y pendientes:**
- Desde ahora, cada `push` a `fase-6` publica una versión nueva: pedir permiso antes.
- El límite solo cubre `/login`; Supabase mantiene además el suyo.
- `NEXT_PUBLIC_SITE_URL` en Vercel conserva el valor local. Solo lo usa la recuperación por correo, que está desactivada.

## Etapa 6.7: privacidad
**Objetivo:** saber qué datos se guardan, dónde y cuánto tiempo, y dejar preparados los textos legales.

**Cambios** (solo documentos; nada de código ni remoto):
- [docs/privacidad.md](docs/privacidad.md): datos, retención, región, proveedores, borrador del registro de tratamiento y lo que haría falta si se abre el registro o se cobra.
- [Borrador de política de privacidad](docs/borrador-politica-de-privacidad.md) y [de condiciones de uso](docs/borrador-condiciones-de-uso.md), sin publicar y con huecos por rellenar.
- Las copias de seguridad se conservan 12 meses como máximo (propuesta).

**Conclusiones:**
- Hoy, uso privado: a mi entender no hay que publicar nada ni hacer trámites (RGPD, art. 2.2.c). No es asesoramiento legal.
- Al publicar en Vercel hay que elegir Fráncfort: por defecto ejecuta en Washington.
- Antes de abrir a terceros: aclarar si el contrato de protección de datos de Vercel cubre el plan gratuito (y el de Supabase), y resolver los datos de salud que puedan escribirse en las notas.
- La aplicación solo exporta el historial; no rutinas, ejercicios propios, favoritos ni perfil.
- Los cambios sin enviar siguen en el dispositivo aunque se cierre sesión o se elimine la cuenta.

**Comprobado:** las leyes citadas, en el BOE; los datos de los proveedores, en sus páginas oficiales (2026-12-10). Búsqueda de secretos en el repositorio: solo las claves falsas de las pruebas.

**No comprobado:** ningún profesional ha revisado los textos; no se leyó la lista de subcontratistas de Supabase ni la de Vercel.

## Etapa 6.6: accesibilidad
**Objetivo:** que se pueda usar con teclado, lector de pantalla y poca vista, sin rediseñar. Detalle y obligaciones legales en [docs/accesibilidad.md](docs/accesibilidad.md).

**Cambios** (sin migraciones, sin dependencias nuevas, nada remoto):
- Un título propio en cada pantalla.
- El elemento con el foco ya no queda tapado por la barra inferior ni por el descanso.
- Corregidos: contraste del calendario, nombre del botón «Anterior», aviso de fin de descanso, foco al confirmar el final, enlaces pequeños, alto contraste de Windows y «reducir movimiento».
- Los récords se explican igual en el resumen, la ficha del ejercicio y la pantalla de récords (detalle pendiente de la revisión de la fase 5).

**Resultados:**
- `npm run typecheck`, `lint` y `build` sin errores; `npm test` 347/347 (29 nuevas, que fallaban antes del cambio).
- axe-core en el navegador, con la cuenta real y solo leyendo: tenía avisos en el calendario y en el botón «Anterior»; tras corregirlos, ninguno en las pantallas vueltas a revisar. La pantalla de entrenar se revisó con datos inventados.
- Foco tapado: 30 de 186 controles en Ejercicios y 11 de 62 entrenando; ahora ninguno.

**No probado:** con un lector de pantalla real, en móviles ni con Lighthouse.

**Obligaciones:** hoy, uso privado, a mi entender no hay ninguna. Si se vende, la Ley 11/2023 exime a las microempresas que prestan servicios. No es asesoramiento legal.

## Etapa 6.5: sin Internet
**Objetivo:** abrir y recargar la aplicación sin conexión y recuperar el entrenamiento. Uso y límites en [docs/sin-conexion.md](docs/sin-conexion.md).

**Cambios** (sin migraciones, sin dependencias nuevas, nada remoto):
- La aplicación se puede instalar (`manifest` e iconos).
- `public/sw.js`: solo guarda la pantalla `/sin-conexion`, pedida sin cookies, y sus archivos. Las páginas con datos salen siempre del servidor y no se guardan; los envíos no se tocan.
- La pantalla del entrenamiento deja una copia en el dispositivo; `/sin-conexion` la muestra con la misma pantalla y la misma cola de cambios de siempre. La copia se borra al cerrar el entrenamiento o la sesión, o si entra otra cuenta.
- Un envío que no llega al servidor se muestra ahora como «Sin conexión», aunque haya wifi; antes salía «Error de sincronización» con la opción de descartar un cambio que era válido.
- La política de contenido añade `worker-src 'self'`; `/sin-conexion` es pública.

**Resultados:**
- `npm run typecheck`, `lint` y `build` sin errores; `npm test` 318/318 (27 nuevas).
- Versión de producción en el navegador, **con el servidor apagado** y un entrenamiento inventado en el dispositivo: abrir `/inicio` o el entrenamiento lleva a la pantalla de reserva; se completa una serie, sigue tras recargar, y finalizar se rechaza sin perder nada. Con el servidor encendido y sin sesión, lleva al acceso y el cambio sigue pendiente.
- En la copia del navegador solo hay la pantalla de reserva y archivos del programa; se actualiza sola con una versión nueva.

**Con la cuenta real** (2026-12-10, con permiso, en el PC): se empezó un entrenamiento libre de prueba y se añadió un ejercicio; con el servidor apagado se apuntó una serie de 50 kg × 8, que sobrevivió a recargar y que Supabase aún no tenía; al encender el servidor llegó sola. Después se canceló y se eliminó el entrenamiento de prueba: las cuentas y las 10 tablas quedaron idénticas a como estaban antes.

**No probado:** en móviles, instalada, con el modo avión de verdad, ni los avisos con la pantalla apagada (6.8).

**Riesgos:** quien tenga el dispositivo desbloqueado y sin Internet puede ver el entrenamiento abierto sin escribir la contraseña (igual que con la sesión iniciada). La pantalla guardada reutiliza el mismo código de seguridad (nonce) hasta que se actualiza; no contiene datos ni texto de terceros.

## Etapa 6.4: cuentas
**Objetivo:** eliminar cuenta, pedir la contraseña actual al cambiarla y recuperar la contraseña por correo.

| Parte | Estado |
|---|---|
| Eliminar cuenta | **Hecho.** Migración aplicada en Supabase con autorización y probada allí; pantalla revisada sin pulsar el botón final. |
| Contraseña actual al cambiarla | La app la pide y la envía. El propietario activó «Require current password when updating» en Supabase (2026-12-10). No lo he podido comprobar: ese ajuste no se puede leer ni probar sin una contraseña real. |
| Recuperación de contraseña | **Se queda manual** (decisión del propietario, 2026-12-10): el administrador pone una temporal, según el README. Instrucciones ensayadas en Supabase con una cuenta temporal: la contraseña nueva vale y las sesiones se cierran. Sin servicio de correo. |

**Cambios:**
- Perfil → «Eliminar cuenta»: explica qué se borra, ofrece exportar antes y pide la contraseña y una casilla de confirmación.
- Migración `20261210124143_delete_account.sql`: función `SECURITY DEFINER` en el esquema privado (segunda del proyecto) que solo borra a quien la llama y exige la contraseña escrita en los últimos 5 minutos, comprobado en la propia base de datos. La función pública que usa la API no tiene privilegios. Añade a `authenticated` permiso de uso del esquema `private`; el resto de sus funciones siguen sin poder ejecutarse.
- Archivos: `src/features/auth/actions.ts` y `delete-account-form.tsx`, `src/app/(privado)/perfil/`, página de acceso (aviso), `supabase/tests/account.test.ts`, `tests/delete-account.test.ts`; `database.test.ts` y `supabase-stub.sql` (`auth.jwt()`).

**Resultados:** `npm run typecheck`, `lint` y `build` sin errores; `npm test` 291/291 (9 nuevas).

**En Supabase real**, con dos cuentas temporales dentro de una transacción que se deshace entera:

| Comprobación | Resultado |
|---|---|
| La cuenta temporal A elimina su cuenta | Cuenta, perfil, sesiones y datos: 0 filas |
| Datos de la cuenta temporal B | Intactos (8 filas antes y después) |
| Contraseña escrita hace más de 5 minutos | Rechazado (`reauthentication_required`) |
| Sesión abierta con un enlace de correo | Rechazado (`reauthentication_required`) |
| Sin sesión | Rechazado (`permission denied`) |
| Borrar otra cuenta directamente | Rechazado (`permission denied for table users`) |
| Funciones privadas que un usuario puede ejecutar | Solo `delete_account` |

Después: las 2 cuentas reales y las 10 tablas son idénticas a como estaban antes; la huella del esquema coincide con la local en los 8 apartados; el Security Advisor solo mantiene el aviso ya conocido (contraseñas filtradas, de pago).

**No probado:** el borrado completo desde la aplicación con una cuenta real, que no se puede deshacer.

**Limitación:** los cambios sin enviar guardados en un dispositivo no se borran al eliminar la cuenta.

## Etapa 6.3: protecciones
**Objetivo:** corregir los reintentos sin límite (P2) y la política de contenido incompleta (M3), y revisar los límites de peticiones.

**Cambios:**
- Un guardado que falla se reintenta a los 5, 10, 20, 40 segundos… hasta un máximo de 5 minutos (menos de 300 intentos al día por pestaña; antes unas 17.000). No se rinde, y empieza de nuevo al guardar algo o al volver la conexión. «Reintentar ahora» sigue siendo inmediato.
- Política de contenido completa: solo se ejecutan los scripts marcados con un código distinto en cada visita, y el navegador solo puede hablar con la propia aplicación.
- Archivos: `src/features/workouts/retry.ts` y `use-workout.ts`, `src/lib/csp.ts`, `src/proxy.ts`, `next.config.ts`, `tests/retry.test.ts`, `tests/csp.test.ts`. Sin migraciones ni cambios en Supabase.

**Resultados:**
- `npm run typecheck`, `lint` y `build` sin errores; `npm test` 282/282 (10 nuevas).
- Versión de producción en el navegador: inicio, récords, rutinas, resumen de entrenamiento y gráfico funcionan sin errores. Un script inyectado a propósito y un envío a otra web quedaron **bloqueados**. La versión de desarrollo también funciona.
- Reintentos medidos con un cambio de prueba que el servidor rechaza antes de guardar nada: intentos a los 1, 6, 16, 36 y 76 segundos (antes habrían sido unos 20). Los entrenamientos en Supabase siguen idénticos a la copia.

**Límites revisados (sin cambios):**
| Qué | Cómo está |
|---|---|
| Tamaño de las peticiones | Máximo de 1 MB (Next.js); textos con longitud máxima en la app y en la base de datos |
| Listas largas | Historial de 15 en 15; la exportación lee por bloques de 500 |
| Peticiones repetidas | Cada cambio lleva un identificador: no se duplica |
| Consultas lentas | La base de datos las corta a los 8 segundos |
| Intentos de acceso | Límite propio de Supabase; el adicional (M2) se configura en Vercel, en la 6.8 |

**No probado:** inicio de sesión y formularios con la política nueva en producción, y navegadores de móvil (6.8).

## Etapa 6.2: copias de seguridad
**Objetivo:** una copia sin coste, que no se dé por válida hasta restaurarla.

**Cambios** (commit `b9bef64`):
- `npm run copia` descarga todo, lo guarda cifrado en `Documentos\GYMPRO-copias` y lo restaura en una base de datos temporal para comprobarlo.
- `npm run copia:restaurar` comprueba una copia guardada y, con `--sql`, prepara la recuperación de lo borrado.
- Archivos: `scripts/copia.ts`, `scripts/copia-restaurar.ts`, `scripts/backup/`, `tests/backup.test.ts`, `docs/copias-de-seguridad.md`; `package.json` (dos comandos) y `tsconfig.json` (`allowImportingTsExtensions`).

**Decisiones:**
- Sin servicios ni dependencias nuevas. Cifrado AES-256-GCM con una contraseña del propietario.
- Leer todos los datos exige la clave secreta de Supabase. El propietario la pega en cada copia; no se guarda y la aplicación sigue sin usar claves administrativas.
- La recuperación solo añade lo que falta; no cambia ni borra lo que existe.

**Resultados:**
- `npm run typecheck`, `lint` y `build` sin errores; `npm test` 272/272 (9 nuevas).
- Ensayo completo de los dos comandos contra un servidor falso en el PC.
- Copia real hecha por el propietario: 2 cuentas y 110 filas. Restaurada en una base de datos temporal, **las huellas de las 10 tablas coinciden con las calculadas en Supabase.**

**No probado:** ejecutar la recuperación sobre el Supabase real (para no tocar datos) ni reconstruir un proyecto desde cero.

**Riesgos que quedan:** la copia es manual (lo hecho desde la última se perdería) y sin su contraseña no se puede abrir.

**Tarea manual:** ejecutar `npm run copia` una vez por semana.

## Tabla de riesgos
### Problemas reales
| # | Riesgo | Gravedad | Probabilidad | Medida correctora | Coste | Estado |
|---|---|---|---|---|---|---|
| P1 | Sin copias de seguridad: el plan gratuito de Supabase no ofrece copias descargables. Un borrado accidental no se puede deshacer. | Alta | Baja | Copia propia periódica y restauración probada | 0 € | **Resuelto (6.2)**; hay que repetirla cada semana |
| P2 | Un guardado que falla se reintenta cada 5 s sin límite (`src/features/workouts/use-workout.ts:176`). Una pestaña olvidada haría unas 17.000 peticiones al día: en un mes, la mitad de las invocaciones incluidas en Vercel. | Media | Baja | Esperas cada vez más largas y un tope | 0 € | **Resuelto (6.3)** |
| P3 | Quien olvide su contraseña no puede recuperarla solo (no hay envío de correo). | Media | Media | Correo propio y activar la recuperación | 0 € o un dominio | Aceptado: recuperación manual (6.4) |

### Mejoras preventivas
| # | Riesgo | Gravedad | Probabilidad | Medida correctora | Coste | Estado |
|---|---|---|---|---|---|---|
| M1 | Quien entre en tu cuenta de Supabase, GitHub o Vercel lo controla todo. No he podido comprobar si tienen verificación en dos pasos. | Alta | Baja | Activarla en las tres | 0 € | **Pendiente: lo haces tú** |
| M2 | El inicio de sesión pasa por el servidor, así que Supabase ve todos los intentos desde la misma dirección. Alguien insistiendo podría bloquearos el acceso un rato. (Adivinar una contraseña de 12 caracteres sigue siendo impracticable.) | Media | Baja | Regla de límite de intentos en el cortafuegos de Vercel (una incluida gratis) | 0 € | **Resuelto (6.8)** |
| M3 | La política de contenido del navegador (CSP) no limita qué scripts pueden ejecutarse. No se ha encontrado ninguna vía para inyectarlos. | Media | Baja | Completar la CSP | 0 € | **Resuelto (6.3)** |
| M4 | «Require current password when updating» sin activar (según el registro del proyecto): con una sesión robada se podría cambiar la contraseña saltándose la aplicación. | Media | Baja | Activarlo y probarlo | 0 € | Activado por el propietario (6.4); sin probar |
| M5 | Supabase puede pausar un proyecto gratuito con poca actividad durante 7 días; la aplicación deja de funcionar hasta reactivarlo. | Baja | Baja si entrenáis cada semana | Reactivarlo desde el panel | 0 € | Se propone aceptarlo |
| M6 | Protección contra contraseñas filtradas desactivada (**único aviso del Security Advisor**). | Baja | Baja | Contraseñas largas y no repetidas | Activarla exige plan Pro (25 US$/mes) | Se propone aceptarlo |
| M7 | 9 claves foráneas sin índice y 4 índices sin usar (avisos **informativos** de rendimiento, no de seguridad). | Baja | Muy baja con 2 usuarios | Revisar si crecen los datos | 0 € | Sin acción |

### Requisitos para una futura comercialización
| # | Requisito | Gravedad si se vende | Probabilidad de que haga falta | Medida | Coste | Estado |
|---|---|---|---|---|---|---|
| C1 | El plan gratuito de Vercel (Hobby) solo permite uso personal, no comercial. | Alta | Segura | Pasar a un plan de pago | De pago | No necesario ahora |
| C2 | No se puede eliminar la cuenta desde la aplicación (también era parte de la primera versión prevista). | Alta | Segura | Programarlo | 0 € | Resuelto (6.4) |
| C3 | Faltan política de privacidad y condiciones de uso publicadas. | Alta | Segura | Completar los borradores y que los revise un profesional | Asesoría | Borradores hechos (6.7) |
| C4 | No hay límite de cuánto puede guardar cada usuario: una sola cuenta podría llenar la base de datos. Hoy solo hay dos cuentas y el registro está cerrado. | Media | Segura si se abre el registro | Cuotas por usuario | 0 € | No necesario ahora |
| C5 | La exportación no incluye rutinas, ejercicios propios, favoritos ni perfil. | Media | Segura si se abre el registro | Exportación completa | 0 € | No necesario ahora |

## Qué se comprobó en la auditoría (6.1)
| Área | Resultado en el proyecto real |
|---|---|
| Tablas | 10 de 10 con RLS. Ningún permiso para anónimos. Cada política limita a las filas propias; la biblioteca común es de solo lectura. |
| Funciones | Las 14 accesibles son `SECURITY INVOKER`, con `search_path` vacío y solo para usuarios con sesión. La única `SECURITY DEFINER` (crea el perfil al dar de alta) está en un esquema privado y no se puede llamar. |
| Vistas, Storage, funciones Edge, Realtime | No se usan: nada expuesto. |
| Aislamiento entre las dos cuentas | **177 de 177 pruebas superadas**: leer, modificar, borrar, crear a nombre de la otra, enlazar datos propios con los suyos, llamar a las funciones con sus identificadores y acceder sin sesión. Con datos temporales en una transacción que se deshace; no quedó nada. |
| Acceso público | Registro cerrado, solo acceso por correo, peticiones sin sesión rechazadas (401). |
| Secretos | Sin claves reales en el historial de Git (las coincidencias son claves falsas de las pruebas). Los 30 archivos que recibe el navegador no contienen ninguna clave. |
| Código del servidor | Las acciones privadas comprueban la sesión. Las cookies de sesión no se pueden leer desde el navegador. Las respuestas privadas se marcan para no guardarse en caché. |
| Dependencias | `npm audit`: 0 vulnerabilidades. Solo hay versiones mayores nuevas de herramientas de desarrollo. |
| Uso actual | Base de datos: 12 MB de 500 MB. |

## Planes y costes
| | Supabase | Vercel |
|---|---|---|
| Plan | **Gratuito** (comprobado) | **Hobby**, gratuito (visto en la cuenta del propietario, 6.8) |
| Incluye al mes | Base de datos 500 MB, 5 GB de transferencia | 1.000.000 de invocaciones, 100 GB de transferencia, 4 h de CPU |
| Si se supera | Aviso y después restricciones (p. ej. solo lectura). No cobra. | Pausa el servicio. No permite comprar uso extra. |
| Alertas | Correo automático | Avisos automáticos |
| Límite de gasto | *Spend Cap*: solo en Pro | *Spend Management*: solo en Pro |
| Protección DDoS | La de la plataforma | Incluida; el tráfico bloqueado no se cobra |

No hace falta contratar nada ahora. Si algún día se pasa a un plan de pago: el *Spend Cap* de Supabase no cubre el cómputo, el dominio propio, la IPv4 ni la recuperación a un punto en el tiempo; el *Spend Management* de Vercel no cubre licencias por usuario, complementos ni almacenamiento.

## Cloudflare: no se recomienda
Vercel ya incluye protección DDoS y CDN, y [recomienda conectar sin otro intermediario delante](https://vercel.com/kb/guide/can-i-use-a-proxy-on-top-of-my-vercel-deployment): pierde visibilidad para bloquear ataques y añade una segunda caché que habría que vigilar para no mezclar datos privados. Comunicación actual: navegador → Vercel → Supabase; el navegador no habla directamente con Supabase. Si más adelante se compra un dominio, Cloudflare puede usarse solo como DNS.

## No comprobado
- Ajustes del panel de Supabase que no puedo leer: longitud mínima de contraseña, «Require current password» y límites configurados.
- La verificación en dos pasos de las tres plataformas.
- No se han hecho pruebas de carga ni de ataques de volumen.
## Fuentes
[Límites de Supabase](https://supabase.com/docs/guides/platform/billing-faq) · [tamaño de la base de datos](https://supabase.com/docs/guides/platform/database-size) · [control de costes](https://supabase.com/docs/guides/platform/cost-control) · [copias de seguridad](https://supabase.com/docs/guides/platform/backups) · [límites de acceso](https://supabase.com/docs/guides/auth/rate-limits) · [pausa de proyectos](https://supabase.com/docs/guides/deployment/going-into-prod) · [plan Hobby](https://vercel.com/docs/plans/hobby) · [condiciones de Vercel](https://vercel.com/legal/terms) · [Spend Management](https://vercel.com/docs/spend-management) · [límite de peticiones](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting) · [DDoS](https://vercel.com/docs/vercel-firewall/ddos-mitigation)

## Siguiente
- Etapa 6.9 (informe final y decisión sobre la publicación definitiva), cuando el propietario la autorice.
- Pendiente del propietario: verificación en dos pasos en Supabase, GitHub y Vercel (M1).
