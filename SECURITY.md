# Seguridad — criterios de revisión

## Datos guardados en el dispositivo (fase 4)
- Solo los cambios de entrenamiento **aún sin confirmar** (pesos, repeticiones, notas) se guardan en `localStorage`, con clave por usuario y sesión. Se borran al confirmarlos el servidor. No se guardan credenciales ni tokens.
- No se borran al cerrar sesión (para no perder datos); se avisa antes. Quien use el mismo navegador podría leerlos con herramientas de desarrollo: no usar dispositivos compartidos con desconocidos.
- Antes de enviar, el servidor comprueba que la sesión es del dueño de la cola; RLS lo impide además en la base de datos.
- Cada operación tiene que llevar completos los datos de su tipo; se comprueba al leer la cola y en el servidor de la app. Así una entrada dañada no vacía lo guardado (la función de la base de datos, por sí sola, no lo comprueba).
- Si una cola o alguna de sus entradas no se puede leer, se copia aparte (`gympro:danada:`, misma separación por usuario) y se queda hasta que la persona la descarta; las entradas válidas siguen su curso.
- Si el navegador no deja guardar, la cola vive solo en memoria y se avisa.
- Solo una pestaña edita cada entrenamiento. Es una protección contra pérdida de datos, no un control de acceso.
- Las reglas de datos no dependen de la interfaz: el peso obligatorio se comprueba con un trigger y los conflictos en `apply_workout_change` (migración `workout_reliability`).

## Aislamiento entre las dos cuentas en el dispositivo (entrega 1a, sin publicar)
- Toda acción que escribe en el servidor exige el dueño de la pantalla (campo `owner` o argumento) y lo compara con la sesión. Si falta o no coincide, no hace nada. El cierre de sesión hace lo mismo.
- La parte privada de una pantalla antigua se oculta sin borrar lo que tenga en memoria. Lo que el navegador no dejó guardar pide confirmación antes de recargar o salir (iOS puede no preguntar).
- Cookie `gympro-cuenta`: legible por el navegador, lleva el identificador de la cuenta y un valor distinto por cada entrada. Solo sirve para descartar pantallas y respuestas antiguas; **no es un control de acceso** (lo son la sesión verificada y RLS).
- Límite: una pestaña que aún ejecute el código anterior puede tocar lo guardado en el dispositivo hasta recargarse. Al publicar, cerrar todas las pestañas y la aplicación.
- Hay una sola copia sin conexión: un entrenamiento anterior no quita ni pisa la de uno empezado después.
- Límites conocidos, sin reproducir en un navegador real: si el dispositivo deja leer pero no escribir **ni borrar**, la cuenta que entra puede quedar bloqueada; con el almacenamiento así, otra ventana visible puede tardar en ocultarse (las acciones siguen rechazándose en el servidor); y si al cerrar sesión no se puede comprobar de quién es, se decide solo con la marca.

## Guardado de entrenamientos (entrega 1b, sin publicar)
- Sin poder leer lo guardado en el dispositivo no se escribe, no se envía y no se apunta nada nuevo, y se dice.
- Lo que pudo llegar al servidor no se cambia ni se descarta; no existe «forzar». El servidor de la app no reenvía esa marca de las colas antiguas.
- Un descarte lee antes el servidor y solo se da por hecho si queda escrito en el dispositivo.
- Si dos pestañas tocan lo mismo sin verse, no se encadenan: decide el servidor por versión y pregunta.
- Límites de las entregas 2 a 4 en [REVIEW.md](REVIEW.md).

## Historial y exportación (fase 5)
- Las consultas usan la sesión de la persona y funciones `security invoker`: RLS decide qué filas ven. Sin permiso para anónimos y sin claves administrativas.
- La descarga exige sesión, no se guarda en cachés (`private, no-store`) y no incluye correo, contraseñas, tokens ni identificadores. Las notas se pueden excluir.
- En CSV se neutraliza el texto que una hoja de cálculo interpretaría como fórmula.
- La aplicación no envía datos a ningún servicio de IA: la persona descarga el archivo y decide qué hacer con él.

## Revisión de cierre (2026-12-10)
Comprobado en el Supabase real, solo leyendo:
- Registro público cerrado; el único acceso es por correo y contraseña.
- Sin iniciar sesión, las tablas responden `401`.
- Ninguna tabla sin RLS; no hay vistas ni almacenes de archivos.
- Las 14 funciones publicadas se ejecutan con los permisos de quien llama (`security invoker`) y un anónimo no puede ejecutarlas.
- Security Advisor: un único aviso, la protección contra contraseñas filtradas, que es del plan de pago.

### Claves
- **Publishable** (`sb_publishable_…`): pública por diseño; solo permite lo que dejan las reglas a quien inicia sesión. Es la única que usa la aplicación.
- **Secret** (`sb_secret_…`): acceso total. Solo se pega en la terminal al hacer una copia; no se guarda.

### Política de contenido (CSP), comprobada en la web publicada
| Directiva | Efecto |
|---|---|
| `script-src 'self' 'nonce-…' 'strict-dynamic'` | Solo corre el código marcado en cada visita; sin `unsafe-inline` ni `unsafe-eval` |
| `connect-src 'self'` | El navegador solo envía datos a la propia aplicación |
| `default-src 'self'`, `img-src 'self' data: blob:`, `worker-src 'self'` | No se carga nada de otros sitios |
| `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'` | Sin complementos, sin formularios hacia fuera, sin incrustar la app |
| `style-src 'self' 'unsafe-inline'` | **Punto más débil:** admite estilos en línea (los usan los gráficos). No permite ejecutar código |

También: HSTS, `nosniff`, `X-Frame-Options: DENY` y `Cache-Control: private, no-store`.

### Sesiones y contraseñas
- Cambiar la contraseña pide la actual y cierra las demás sesiones. La reposición por el administrador está en el [README](README.md#recuperar-una-contraseña-administrador).
- Al revocar una sesión, un acceso ya emitido puede seguir valiendo contra la base de datos hasta que caduca (por defecto, una hora).

### Datos en el dispositivo al eliminar la cuenta (corregido tras la revisión)
- Nada se borra hasta que el servidor confirma la eliminación; un intento fallido conserva el entrenamiento y lo pendiente (con pruebas).
- Si el navegador no deja borrar algo, se avisa en pantalla en vez de callarlo.

### Configuración de cuentas y servicios (hecha por el propietario el 2026-12-10)
Comprobada por él en sus paneles; desde el proyecto no se puede verificar.
- Verificación en dos pasos en GitHub, Supabase y Vercel, con los códigos de recuperación guardados.
- Vercel solo construye la versión publicada, para que ninguna vista previa use la base de datos real ([publicar](docs/publicar.md#vistas-previas-y-datos-reales)). Falta verlo actuar al subir la siguiente rama.
- Uso de datos para entrenar IA desactivado en Vercel.
- Sin forma de pago en Vercel (Hobby), Supabase (Free) ni GitHub.

### Probado a mano con una cuenta temporal (2026-12-10)
- Cambiar la contraseña con «Require current password» activado: rechaza la actual si está mal y funciona si está bien. La aplicación comprueba además la contraseña actual por su cuenta.
- Eliminar la cuenta: con la contraseña mal da error; con la buena se borran la cuenta, sus datos y lo guardado en el navegador.

### Reconstrucción desde una copia (probada en un Supabase temporal el 2026-12-10)
- El proyecto reconstruido coincide con el real en datos, dueños, RLS, políticas y funciones. El archivo sin cifrar y el proyecto temporal se borraron después.

## Pendiente
- Antes de publicar: la última revisión independiente.
- Después de publicar: la prueba sin Internet en los dos móviles ([guía, parte 4](docs/tareas-manuales.md)).

## Auditoría antes de publicar (fase 6; terminada, informe en REVIEW.md)
Pedida por el propietario el 2026-12-10; detalle en REQUIREMENTS.md. Nada de pago ni remoto sin su autorización, y no se publica hasta revisar juntos los resultados.

- [x] **Costes y ataques:** plan, cuotas y costes extra reales de Vercel y Supabase; alertas; límites de gasto disponibles en cada plan y lo que no cubren. Ambos en plan gratuito (REVIEW.md).
- [x] **Cloudflare:** evaluado, no se recomienda. Antes de instalarlo habría que justificarlo. Si se usa, solo se cachean archivos estáticos; ninguna respuesta de un usuario autenticado entra en una caché compartida.
- [x] **Supabase:** RLS y políticas CRUD en todas las tablas expuestas; permisos de funciones, vistas y procedimientos; `SECURITY DEFINER`/`INVOKER`; Storage; aislamiento entre las dos cuentas; Security Advisor (separar avisos informativos de vulnerabilidades).
- [x] **Secretos:** ninguna clave secreta en el frontend, GitHub (incluido su historial), registros o capturas.
- [x] **Consumo:** límite de frecuencia (sobre todo inicio de sesión y recuperación de contraseña), peticiones repetidas, tamaño de solicitudes y archivos, paginación, tiempo de ejecución, reintentos limitados, bucles, concurrencia e idempotencia. Solo mecanismos de Vercel y Supabase. Revisado en 6.3 (reintentos con espera creciente y CSP con código por visita); En 6.8, regla en Vercel de 10 envíos por minuto a `/login`, comprobada.
- [x] **Privacidad:** política de privacidad, condiciones de uso, exportación, eliminación de cuenta y datos, retención, región, responsabilidades de los proveedores y documentación de protección de datos; obligaciones nuevas con registro público o monetización. Revisado en 6.7 ([resultado](docs/privacidad.md)); los textos son borradores sin revisión profesional.
- [x] **Copias de seguridad:** frecuencia, retención, dependencias del plan, borrado accidental, recuperación de cuentas y **una restauración probada**; alternativa económica si no basta. Resuelto con una copia propia cifrada ([instrucciones](docs/copias-de-seguridad.md)). La clave secreta se pega en cada copia y no se guarda en ningún archivo.
- [x] **Informe:** riesgo, gravedad, probabilidad, medida, coste y estado, separando problemas reales, mejoras preventivas y requisitos de comercialización.

## Criterios
- RLS en cada tabla privada expuesta; revocar grants innecesarios de PUBLIC/anon/authenticated y otorgar mínimo requerido. Políticas USING y WITH CHECK por propietario. Biblioteca global lectura autenticada. Comprobar privilegios de funciones, vistas y esquemas privados; evitar bypass por SECURITY DEFINER, fijar search_path y limitar EXECUTE cuando sea imprescindible. No confiar en claims/metadata editables para roles.
- Autorización en servidor y BD; proxy/middleware no sustituye controles por recurso. Usar cliente con sesión del usuario para CRUD; service_role/secret solo servidor y funciones administrativas mínimas. Evitar caché pública de información privada; sesión segura, HTTPS, validación cliente/servidor y restricciones BD; controles XSS/CSRF según arquitectura, redirecciones seguras, límites de auth y dependencias revisadas.
- Alta controlada de dos cuentas; impedir alta pública directa en Supabase Auth. Verificar recuperación, entrega de correo y límites del proveedor. No habilitar OAuth sin verificar que no permita altas no autorizadas.
- Pruebas SQL con pgTAP/Supabase CLI si el entorno lo permite y pruebas de integración con usuarios A/B/anon: SELECT, INSERT, UPDATE, DELETE, padres de B con user_id A, cambio de propietario, acceso a esquemas privados, lectura/escritura biblioteca, escalada de privilegios. Ejecutar contra entorno de prueba, no datos reales. Probar también cierre de sesión, caché y almacenamiento local entre cuentas.
- Git privado y 2FA en cuentas. .env*, credenciales, backups, logs privados y configuración local excluidos salvo .env.example sin valores. Revisar git diff antes de commit/push. No compartir contraseñas, tokens, cookies, claves, URLs con tokens ni datos de usuarios con revisores.
- Backups cifrados fuera de GitHub, periodicidad y restauración probada; verificar límites de planes gratuitos. Exportación personal y borrado de cuenta controlados. Minimización, privacidad y tratamiento de datos: revisar normativa y proveedores antes del lanzamiento comercial. No declarar cumplimiento/seguridad total sin evidencia.
