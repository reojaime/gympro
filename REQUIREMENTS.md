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

## Futuro, no programar aún
1RM, progresión inteligente, superseries/dropsets avanzados, calculadora de discos, calendario, cardio, medidas y fotografías, nutrición, offline integral, PDF, panel admin comercial, registro público, planes y suscripciones.

## Aceptación final MVP
Dos cuentas reales de prueba sin acceso cruzado; crear rutina en PC, entrenar en móvil, recuperar tras cierre y desconexión, comprobar en PC las mismas series sin duplicados; historial no alterado por cambios de rutina; exportación y borrado controlado; instalación y pruebas en dispositivos reales; backup/restauración documentados.
