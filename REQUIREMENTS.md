# GYMPRO — alcance aprobado
## Objetivo
PWA independiente de ChatGPT/Claude, usable en móvil (Android/iOS) y PC, sincronizada en nube. Inicialmente dos cuentas independientes para el propietario y su pareja. Registro público cerrado de verdad en el proveedor; altas controladas. Sin compartir rutinas, sin funciones sociales, sin administración comercial, sin Stripe. Posibilidad futura de comercialización; evitar sobreingeniería. Coste objetivo inicial 0 para infraestructura dentro de límites y condiciones del proveedor.

## MVP
- Login por correo y contraseña, recuperación y cierre de sesión; cuentas verificadas/controladas, perfil mínimo, eliminación de cuenta y exportación básica CSV/JSON de datos propios. OAuth opcional se pospone salvo necesidad.
- Biblioteca común de ejercicios habituales (nombre, músculos principal/secundarios y equipamiento), búsqueda, filtros, favoritos y ejercicios privados personalizados archivables. No copiar medios ni usar APIs de pago.
- Rutinas por días: crear, editar, duplicar, archivar/eliminar de forma segura, ordenar ejercicios; series, rango de repeticiones, carga objetivo opcional, descanso, RIR/RPE opcional y notas.
- Entrenamiento en vivo: iniciar desde rutina, ver cada serie del último entrenamiento completado por ejercicio (aunque fuese otra rutina), registrar peso, repeticiones, RIR/RPE opcional, completar/editar/añadir/quitar series y ejercicios, pausar, recuperar y finalizar. Cronómetro configurable, basado en timestamps, aviso visual y sonido cuando se permita. No prometer vibración o avisos fiables en segundo plano.
- Guardado automático cloud; sesión activa recuperable desde otro dispositivo. Borrador local temporal persistente (preferiblemente IndexedDB), cola idempotente y reintentos ante pérdida de conexión. Mostrar estados pendiente/sincronizado/error. No afirmar guardado cloud hasta confirmación. Evitar duplicados y conflictos silenciosos. No prometer que el almacenamiento del navegador sea infalible.
- Historial real con fecha, duración, ejercicios, series, pesos y notas; estadísticas básicas (frecuencia, evolución por ejercicio y récords personales). No mezclar kg y lb ni contar sesiones canceladas. Historial intacto al editar rutinas.
- Interfaz en español, es-ES, kg por defecto, diseño oscuro carbón y acento verde lima, modo claro opcional, responsive, controles grandes de una mano. Inspiración Hevy/Strong sin copiar diseño. Accesibilidad, estados vacíos, carga/error reales. PWA instalable según navegador.

## Preferencia del propietario sobre estadísticas (todas las fases)
**Sin volumen de entrenamiento.** No calcular ni mostrar kilogramos × repeticiones (por ejercicio, por sesión ni acumulado), ni gráficos, estadísticas o récords basados en él. Se conservan los pesos y repeticiones originales. Lo que importa: peso y repeticiones de cada serie, resultado anterior, récord de peso, récord de repeticiones con un mismo peso, evolución de cada ejercicio, RIR/RPE, sensaciones (notas) e historial.

## Entrenamiento en directo (fase 4)
Requisitos del propietario del 2026-12-09. Completan los puntos del MVP.
- Entrar por «Entrenar»: elegir rutina y día viendo antes sus ejercicios, o entrenamiento libre. Una sola sesión abierta, siempre visible; no se puede empezar un día vacío. Pausar, reanudar, finalizar y cancelar.
- Series: objetivos, peso y repeticiones reales (coma o punto, teclado numérico, kg), RIR/RPE opcional, calentamiento o efectiva (persistente). Nada se marca como hecho automáticamente.
- **Memoria por ejercicio (prioridad alta):** ligada al ejercicio y al usuario, no a la rutina ni al nombre. En el entrenamiento: fecha de la última vez, columna «Anterior» por serie (copiable con un toque, sin inventar equivalencias), comparación, récord con repeticiones y fecha, aviso discreto de récord (provisional hasta finalizar), historial básico con notas sin salir de la pantalla. Sin datos, estado vacío.
- Récords: solo series completadas, no calentamiento, de sesiones completadas; se recalculan al editar o borrar. Carga externa: más peso; repeticiones con un mismo peso. Peso corporal: sin lastre cuentan las repeticiones; con lastre, el lastre. Asistido: **menos** ayuda es mejor.
- Descanso: arranca al completar una serie, cuenta atrás con hora absoluta (sobrevive a recargar), sumar/restar y saltar, aviso con sonido/vibración si el dispositivo lo permite. Sin promesas en segundo plano.
- Guardado automático con estado real (guardando, guardado, sin conexión, pendiente, error). Cola local por usuario cuando se pierde la conexión; reintentos con el mismo identificador; conflictos por versión sin sobrescribir en silencio; los pendientes de una cuenta nunca se envían con otra ni se descartan al cerrar sesión.
- Durante el entrenamiento: añadir, quitar y ordenar ejercicios y series, cambiar objetivos y descansos, notas. No modifica la rutina original.
- Al terminar: resumen con duración, ejercicios, series, repeticiones, récords y notas, solo tras confirmar el guardado; avisar de series sin completar o cambios pendientes.
- Fuera de la fase 4: gráficos avanzados (fase 5), importación de rutinas, funciones comerciales.

### Fiabilidad (revisión del 2026-12-10)
- Una serie hecha necesita repeticiones y peso; con peso corporal el lastre es opcional. Se valida también en la base de datos. Un peso desconocido nunca cuenta como 0 kg.
- Mientras se finaliza o cancela no se puede editar. Cancelar avisa de los cambios sin enviar que se descartarán.
- Un entrenamiento se edita en una sola pestaña a la vez.
- Los datos locales ilegibles no se descartan en silencio.
- Ante un conflicto se muestran, cuando se puede, el valor local y el guardado. La primera sesión de un ejercicio fija la marca sin celebrar récord.

## Historial, estadísticas y exportación (fase 5)
Requisitos del propietario del 2026-12-10. Sin métricas de volumen (ver la preferencia de arriba).
- Historial de todos los entrenamientos completados, con filtros por fechas, rutina, entrenamientos libres y ejercicio, y búsqueda. Se conserva aunque la rutina cambie o se borre.
- Calendario mensual con días entrenados y frecuencia semanal, en la zona horaria de la persona. Los cancelados no cuentan.
- Ficha por ejercicio (prioridad alta): primera y última vez, número de entrenamientos, récords, todas las series, notas y RIR/RPE. Ligada al ejercicio y al usuario; sigue disponible si se archiva.
- Gráficos: peso máximo, repeticiones, repeticiones con un peso y 1RM estimado (solo donde tenga sentido y señalado como estimación). Periodos de 1, 3, 6 meses, 1 año y todo, con fechas reales y sin puntos inventados.
- Récords por ejercicio y recientes, sin mezclar tipos de carga y con las reglas de la fase 4.
- Inicio: entrenamiento en curso o botón de entrenar, último entrenamiento, rutinas, cuenta semanal y mensual, últimos récords.
- Exportar en CSV y JSON solo los datos propios (un ejercicio, un periodo, un entrenamiento o todo), con opción de excluir notas. Sin correos, contraseñas ni identificadores. No se envía nada a servicios externos.

## Aplazado a la fase 6
- Abrir y recargar la aplicación sin Internet, y recuperar el entrenamiento offline mediante la PWA.
- Sonido, vibración y notificaciones con la pantalla apagada: limitados por el navegador.
- Pruebas en dispositivos físicos Android e iOS.
- Copias de seguridad y restauración.
- Seguridad pendiente de fases anteriores (ver SECURITY.md).

## Auditoría antes de publicar: seguridad, costes, accesibilidad y privacidad (fase 6)
Requisitos del propietario del 2026-12-10. Se mantiene la arquitectura (Next.js, Supabase, Vercel), para dos usuarios, sin contratar servicios innecesarios.

**Límites:** sin compras, cambios de plan, contratación de servicios, migraciones de infraestructura ni modificaciones remotas sin autorización. No se publica GYMPRO hasta revisar conjuntamente los resultados. No se desarrollan funcionalidades comerciales: tampoco listas de espera, campañas publicitarias ni formularios de consentimiento comercial.

### 1. Ataques y control de costes
- Con la configuración real de Vercel y Supabase: plan de cada plataforma, cuotas incluidas y posibles costes adicionales.
- Configurar alertas de consumo.
- Si el plan lo incluye: estudiar en Vercel (Spend Management) un presupuesto mensual y la pausa automática de producción; comprobar en Supabase el Spend Cap y sus limitaciones.
- Identificar lo que esos límites no cubren.
- Evaluar Cloudflare (DDoS y CDN) y decidir si aporta una mejora real antes de instalar nada. Si se incorpora: proteger el dominio público, cachear archivos estáticos, **nunca** cachear respuestas privadas ni exponer entrenamientos por caché compartida, y comprobar cómo se comunican navegador, Vercel y Supabase.

### 2. Seguridad de Supabase
- RLS en todas las tablas expuestas, políticas CRUD, permisos de funciones SQL, vistas y procedimientos, `SECURITY DEFINER` y `SECURITY INVOKER`.
- Storage y permisos de archivos.
- Ninguna cuenta accede a los datos de la otra.
- Las claves secretas nunca están en el frontend, GitHub, registros ni capturas.
- Security Advisor, separando avisos informativos de vulnerabilidades reales.

### 3. Consumo descontrolado
Revisar todo el código que consuma recursos e implementar cuando corresponda, con mecanismos de Vercel y Supabase (no configuraciones de AWS, Firebase o Google Cloud):
- Límite de frecuencia en operaciones sensibles y protección de inicio de sesión y recuperación de contraseña.
- Protección contra peticiones repetidas, idempotencia y control de concurrencia cuando haga falta.
- Límites de tamaño de solicitudes y archivos, paginación y tiempo máximo de ejecución.
- Reintentos limitados y protección contra recursividad y bucles infinitos.

### 4. Accesibilidad
- Revisar con Lighthouse y axe cuando sea posible: teclado, foco visible, etiquetas de formularios, HTML semántico, textos alternativos, contraste, tamaño de botones, lectores de pantalla y legibilidad de gráficos.
- Corregir lo relevante sin rediseñar.
- Documentar las obligaciones de accesibilidad aplicables si se comercializa en España y la Unión Europea.

### 5. Privacidad y preparación legal
La aplicación empieza siendo privada; la arquitectura queda preparada para comercializarla.
- Revisar: política de privacidad, condiciones de uso, exportación de datos, eliminación de cuenta y de datos personales, retención, región de alojamiento, responsabilidades de los proveedores y documentación de protección de datos.
- Documentar las obligaciones nuevas si se abre el registro al público o se monetiza.

### 6. Copias de seguridad y recuperación
- Documentar frecuencia, retención, restauración, qué depende del plan, recuperación ante un borrado accidental y recuperación de cuentas.
- Si lo disponible no basta, proponer una alternativa económica.
- Una copia no es válida hasta comprobar que se puede restaurar.

### 7. Informe final
Tabla con: riesgo, gravedad, probabilidad, medida correctora, coste adicional y estado. Separando **problemas reales**, **mejoras preventivas** y **requisitos para una futura comercialización**.

## Importar rutinas (obligatorio antes de la publicación definitiva)
Requisito añadido por el propietario el 2026-12-09 y programado el 2026-12-10. Extensión de la gestión de rutinas. Formato y prompt: [docs/importar-rutinas.md](docs/importar-rutinas.md).
- Objetivo: crear una rutina con una IA externa (Gemini, ChatGPT, Claude) e importarla sin escribir cada ejercicio. La importación básica no usa APIs de IA ni servicios de pago.
- Entradas: JSON con esquema documentado y versionado, y CSV. Texto libre queda para más adelante.
- Datos: días, ejercicios, series, rango de repeticiones, peso, descanso, RIR/RPE y notas.
- Correspondencia por nombre y alias con la biblioteca y los ejercicios propios. Lo no reconocido se resuelve a mano (elegir uno existente, crear uno propio u omitirlo); nunca se asigna por aproximación sin confirmarlo.
- Vista previa obligatoria antes de guardar, con errores señalados por día y ejercicio.
- Validación en el servidor con los mismos límites que la edición manual; límite de tamaño del archivo. El contenido importado se trata como texto, nunca como instrucciones ni HTML.
- Guardado en una sola transacción: la rutina entra completa o no entra.
- Sin duplicados accidentales: repetir la misma importación no crea otra rutina; si ya existe una con el mismo nombre, se avisa.
- Siempre crea una rutina nueva. No sobrescribe rutinas ni modifica el historial sin autorización expresa.
- Se ejecuta con los permisos del usuario (RLS); nada importado es visible para otra cuenta.

## Cierre antes de la publicación definitiva
Pedido tras la revisión del 2026-12-10. Prioridades: seguridad, conservar los entrenamientos, coste cero, facilidad de uso y fiabilidad.
- Verificación en dos pasos en las cuentas de administración.
- Costes documentados y un procedimiento para apagar la aplicación. Sin planes de pago.
- Recuperación completa desde una copia, probada en un entorno aislado.
- Reintentos con límite que no borren datos. Al eliminar la cuenta, limpiar el dispositivo.
- Ramas separadas y vistas previas sin datos reales. Publicar solo con autorización.

## Futuro, no programar aún
Importar rutinas desde texto libre, progresión inteligente, superseries/dropsets avanzados, calculadora de discos, cardio, medidas y fotografías, nutrición, offline integral, PDF, panel admin comercial, registro público, planes y suscripciones.

## Aceptación final MVP
Dos cuentas reales de prueba sin acceso cruzado; crear rutina en PC, entrenar en móvil, recuperar tras cierre y desconexión, comprobar en PC las mismas series sin duplicados; historial no alterado por cambios de rutina; exportación y borrado controlado; instalación y pruebas en dispositivos reales; backup/restauración documentados.
