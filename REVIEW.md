# GYMPRO: informe final de la fase 6

2026-12-10 · rama `fase-6` (parte de `fase-5`), sin merge con `main` · **pendiente de revisión y aprobación del propietario.**

## Resumen
- GYMPRO está publicada de prueba en https://gympro-livid.vercel.app, para dos personas y **sin ningún coste**.
- No se ha encontrado ninguna forma de que una cuenta, o alguien sin cuenta, lea o cambie datos ajenos.
- Hay copias de seguridad y se ha comprobado que se restauran.
- **Recomendación:** sirve ya para el uso privado. Antes de darla por definitiva faltan dos cosas: activar la verificación en dos pasos y programar la importación de rutinas, que el propietario marcó como obligatoria.

## Objetivo
Dejar GYMPRO lista para publicar: seguridad, costes, copias, cuentas, uso sin Internet, accesibilidad, privacidad y una prueba en móviles reales. Sin gastos, sin funciones comerciales y sin cambios remotos no autorizados.

## Qué se hizo
| Etapa | Resultado | Commits |
|---|---|---|
| 6.1 Auditoría | RLS, permisos, secretos, dependencias, planes y costes. Cloudflare evaluado: no se recomienda. | `7f5eac4` |
| 6.2 Copias | Copia cifrada propia (`npm run copia`); la primera copia real se restauró y las 10 tablas coincidieron. | `b9bef64`, `c2ad0a1` |
| 6.3 Protecciones | Reintentos con espera creciente y política de contenido (CSP) completa. | `96020c5` |
| 6.4 Cuentas | Eliminar la propia cuenta (migración `delete_account`, aplicada con autorización). Recuperación de contraseña manual, por decisión del propietario. | `960839b`, `c7a13fc`, `0edcce6`, `19cdbde` |
| 6.5 Sin Internet | Aplicación instalable; el entrenamiento se puede seguir y recuperar sin conexión. | `e205dfb`, `4fb00f9` |
| 6.6 Accesibilidad | Revisión con axe y teclado, problemas corregidos y obligaciones documentadas. | `3d28d6e` |
| 6.7 Privacidad | Datos, retención, región y proveedores; borradores de política y condiciones sin publicar. | `d6d6e66` |
| 6.8 Publicación de prueba | Vercel (plan Hobby, Fráncfort), límite de intentos de acceso y pruebas en dos móviles. | `779510a` a `bf94bb4` |
| 6.9 Informe | Este documento. | |

En total, 80 archivos cambiados respecto a `fase-5` y una migración nueva (`20261210124143_delete_account`). Detalle: [copias](docs/copias-de-seguridad.md), [sin conexión](docs/sin-conexion.md), [accesibilidad](docs/accesibilidad.md), [privacidad](docs/privacidad.md). El informe largo etapa por etapa está en `git show bf94bb4:REVIEW.md`.

## Tabla de riesgos
### Problemas reales
| # | Riesgo | Gravedad | Probabilidad | Medida correctora | Coste adicional | Estado |
|---|---|---|---|---|---|---|
| P1 | No había copias de seguridad: un borrado accidental no se podía deshacer. | Alta | Baja | Copia propia cifrada y restauración probada | 0 € | **Resuelto.** Hay que repetirla cada semana |
| P2 | Un guardado que fallaba se reintentaba cada 5 s sin límite. | Media | Baja | Esperas crecientes, hasta 5 minutos | 0 € | **Resuelto** |
| P3 | Quien olvide su contraseña no puede recuperarla solo. | Media | Media | Envío de correo propio | 0 € o un dominio | Aceptado: la repone el administrador |
| P4 | El aviso «Sin conexión» tarda en aparecer al quitar el wifi. No se pierde nada: primero se guarda en el móvil. | Baja | Media | Avisar si el envío no responde en unos segundos | 0 € | Sin hacer |

### Mejoras preventivas
| # | Riesgo | Gravedad | Probabilidad | Medida correctora | Coste adicional | Estado |
|---|---|---|---|---|---|---|
| M1 | Quien entre en la cuenta de Supabase, GitHub o Vercel lo controla todo. | Alta | Baja | Verificación en dos pasos en las tres | 0 € | **Pendiente: lo hace el propietario** |
| M2 | Alguien insistiendo en el acceso podría bloquear a los usuarios un rato. | Media | Baja | Límite en Vercel: 10 envíos por minuto a `/login` | 0 € | **Resuelto y comprobado.** Solo cubre esa ruta |
| M3 | La política de contenido no limitaba qué scripts se ejecutaban. | Media | Baja | CSP completa | 0 € | **Resuelto** |
| M4 | Con una sesión robada se podría cambiar la contraseña. | Media | Baja | Exigir la contraseña actual en Supabase | 0 € | Activado por el propietario; sin probar |
| M5 | La rama `fase-6` es la de producción: cualquier `push` publica. | Media | Baja | Tras aprobar, pasar a `main` y publicar desde ahí | 0 € | Pendiente de decisión |
| M6 | Supabase puede pausar un proyecto gratuito tras 7 días con poca actividad. | Baja | Baja si se entrena cada semana | Reactivarlo desde el panel | 0 € | Se propone aceptarlo |
| M7 | Sin comprobación de contraseñas filtradas (único aviso del Security Advisor). | Baja | Baja | Contraseñas largas y no repetidas | Activarla exige plan Pro (25 US$/mes) | Se propone aceptarlo |
| M8 | Los cambios sin enviar siguen en el dispositivo aunque se cierre sesión o se elimine la cuenta. Es a propósito, para no perderlos. | Baja | Baja | Borrar los datos del navegador si el móvil cambia de manos | 0 € | Se propone aceptarlo |
| M9 | `NEXT_PUBLIC_SITE_URL` en Vercel conserva el valor local. Solo lo usa la recuperación por correo, desactivada. | Baja | Muy baja | Poner la dirección publicada | 0 € | Pendiente |
| M10 | 9 claves foráneas sin índice y 4 índices sin usar (avisos de rendimiento de la auditoría). | Baja | Muy baja con 2 usuarios | Revisar si crecen los datos | 0 € | Sin acción |

### Requisitos para una futura comercialización
| # | Riesgo o requisito | Gravedad si se vende | Probabilidad de que haga falta | Medida correctora | Coste adicional | Estado |
|---|---|---|---|---|---|---|
| C1 | El plan gratuito de Vercel no permite uso comercial. | Alta | Segura | Plan de pago | De pago | No necesario ahora |
| C2 | No se podía eliminar la cuenta. | Alta | Segura | Programarlo | 0 € | **Resuelto** |
| C3 | Faltan política de privacidad y condiciones publicadas. | Alta | Segura | Completar los borradores y que los revise un profesional | Asesoría | Borradores hechos |
| C4 | Las notas pueden contener datos de salud. | Alta | Alta | Consentimiento explícito (RGPD, art. 9) | Asesoría | No necesario ahora |
| C5 | No hay registro de usuarios ni recuperación por correo. | Alta | Segura | Programarlos, con un servicio de correo | 0 € o un dominio | No necesario ahora |
| C6 | La exportación solo incluye el historial. | Media | Segura | Añadir rutinas, ejercicios propios, favoritos y perfil | 0 € | No necesario ahora |
| C7 | No hay límite de cuánto guarda cada usuario. | Media | Segura | Cuotas por usuario | 0 € | No necesario ahora |
| C8 | Obligaciones de accesibilidad (Ley 11/2023). | Media | Baja siendo microempresa | Ver [accesibilidad](docs/accesibilidad.md) | Según el caso | No necesario ahora |

## Condiciones de aceptación de la primera versión
| Condición | Estado |
|---|---|
| Dos cuentas sin acceso cruzado | Cumplida: 177 de 177 pruebas (6.1) y comprobado en los dos móviles |
| Crear la rutina en el PC y entrenar en el móvil | En parte: se entrenó en el móvil desde una rutina ya guardada; no se creó una nueva en el PC para la prueba |
| Recuperar tras cerrar y perder la conexión | Cumplida en un iPhone |
| Las mismas series, sin duplicados | Cumplida en la base de datos (7 series, ninguna repetida); no se revisó en la pantalla del PC |
| Cambiar una rutina no altera el historial | Cumplida (prueba automática) |
| Exportación y borrado controlado | Cumplida; borrar una cuenta real no se ha probado, porque no se puede deshacer |
| Instalación y pruebas en dispositivos reales | En parte: dos móviles; sin conexión solo en uno |
| Copia y restauración documentadas | Cumplida |
| Importar rutinas (obligatoria antes de la publicación definitiva) | **Sin programar** |

## Decisiones
- Seguir en los planes gratuitos de Supabase y Vercel; no usar Cloudflare.
- Copia de seguridad propia en el PC, en lugar de pagar por las de Supabase.
- Recuperación de contraseña manual (decisión del propietario).
- Servidor en Fráncfort, junto a la base de datos.
- Publicar desde `fase-6` sin merge con `main`.

## Comprobaciones repetidas para este informe (2026-12-10)
| Comprobación | Resultado |
|---|---|
| `npm run check` (lint, tipos, pruebas y compilación) | Sin errores; 347 de 347 pruebas |
| `npm audit` | 0 vulnerabilidades |
| Supabase | 10 de 10 tablas con RLS, 2 cuentas, 12 MB de 500 MB |
| Security Advisor | Solo el aviso conocido (M7) |
| Publicada: 11 rutas privadas sin sesión | Las 11 llevan al acceso |
| Publicada: conexión | HTTPS obligatorio, CSP activa, ejecución en Fráncfort |

En la 6.8 se comprobó además que no se sirven documentos internos, que los archivos del navegador no contienen claves y que el undécimo intento de acceso en un minuto se rechaza.

## No probado
- Con un lector de pantalla real ni con Lighthouse.
- El modo sin conexión en el segundo móvil y los avisos del descanso con la pantalla apagada.
- Recuperar una copia sobre el Supabase real ni reconstruir un proyecto desde cero.
- Pruebas de carga o de ataques de volumen.
- Ningún profesional ha revisado los textos legales.

## Tareas manuales del propietario
1. Activar la verificación en dos pasos en GitHub, Vercel y Supabase.
2. Hacer `npm run copia` una vez por semana.
3. Antes de abrir la aplicación a otras personas o cobrar, repasar [privacidad](docs/privacidad.md) con un profesional.

## Pasos siguientes
1. Revisar este informe y decidir si se aprueba la fase 6.
2. Programar la importación de rutinas, con su propia revisión de seguridad.
3. Con autorización: pasar `fase-6` a `main` y publicar desde `main`.
