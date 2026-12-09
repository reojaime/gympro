# GYMPRO — alcance aprobado
## Objetivo
PWA independiente de ChatGPT/Claude, usable en móvil (Android/iOS) y PC, sincronizada en nube. Inicialmente dos cuentas independientes para el propietario y su pareja. Registro público cerrado de verdad en el proveedor; altas controladas. Sin compartir rutinas, sin funciones sociales, sin administración comercial, sin Stripe. Posibilidad futura de comercialización; evitar sobreingeniería. Coste objetivo inicial 0 para infraestructura dentro de límites y condiciones del proveedor.

## MVP
- Login por correo y contraseña, recuperación y cierre de sesión; cuentas verificadas/controladas, perfil mínimo, eliminación de cuenta y exportación básica CSV/JSON de datos propios. OAuth opcional se pospone salvo necesidad.
- Biblioteca común de ejercicios habituales (nombre, músculos principal/secundarios y equipamiento), búsqueda, filtros, favoritos y ejercicios privados personalizados archivables. No copiar medios ni usar APIs de pago.
- Rutinas por días: crear, editar, duplicar, archivar/eliminar de forma segura, ordenar ejercicios; series, rango de repeticiones, carga objetivo opcional, descanso, RIR/RPE opcional y notas.
- Entrenamiento en vivo: iniciar desde rutina, ver cada serie del último entrenamiento completado por ejercicio (aunque fuese otra rutina), registrar peso, repeticiones, RIR/RPE opcional, completar/editar/añadir/quitar series y ejercicios, pausar, recuperar y finalizar. Cronómetro configurable, basado en timestamps, aviso visual y sonido cuando se permita. No prometer vibración o avisos fiables en segundo plano.
- Guardado automático cloud; sesión activa recuperable desde otro dispositivo. Borrador local temporal persistente (preferiblemente IndexedDB), cola idempotente y reintentos ante pérdida de conexión. Mostrar estados pendiente/sincronizado/error. No afirmar guardado cloud hasta confirmación. Evitar duplicados y conflictos silenciosos. No prometer que el almacenamiento del navegador sea infalible.
- Historial real con fecha, duración, ejercicios, series, pesos y notas; estadísticas básicas (frecuencia, volumen de series completadas con peso, evolución por ejercicio y récords básicos). No mezclar kg y lb ni contar sesiones canceladas. Historial intacto al editar rutinas.
- Interfaz en español, es-ES, kg por defecto, diseño oscuro carbón y acento verde lima, modo claro opcional, responsive, controles grandes de una mano. Inspiración Hevy/Strong sin copiar diseño. Accesibilidad, estados vacíos, carga/error reales. PWA instalable según navegador.

## Importar rutinas (antes de la publicación definitiva)
Requisito añadido por el propietario el 2026-12-09. Extensión de la gestión de rutinas; no forma parte de las correcciones de la fase 3. Formato y prompt: [docs/importar-rutinas.md](docs/importar-rutinas.md).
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

## Futuro, no programar aún
Importar rutinas desde texto libre, 1RM, progresión inteligente, superseries/dropsets avanzados, calculadora de discos, calendario, cardio, medidas y fotografías, nutrición, offline integral, PDF, panel admin comercial, registro público, planes y suscripciones.

## Aceptación final MVP
Dos cuentas reales de prueba sin acceso cruzado; crear rutina en PC, entrenar en móvil, recuperar tras cierre y desconexión, comprobar en PC las mismas series sin duplicados; historial no alterado por cambios de rutina; exportación y borrado controlado; instalación y pruebas en dispositivos reales; backup/restauración documentados.
