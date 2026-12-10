# Fase 5: historial, estadísticas y exportación

2026-12-10 · rama `fase-5` · código hasta `c5b7e70` · diff desde el cierre de la fase 4 (`2fbf4f0`): `revision-fase-5.diff` · **pendiente de aprobación del propietario**. Sin subir a GitHub.

El informe del cierre de la fase 4 está en Git: `git show 2fbf4f0:REVIEW.md`.

## Objetivo
Consultar lo entrenado: historial completo, calendario, evolución de cada ejercicio, récords, inicio con resumen y exportación de los datos. Sin métricas de volumen.

## Implementado
| Parte | Qué hace | Dónde |
|---|---|---|
| Historial | Todos los entrenamientos completados, 15 por página; filtros por fechas, rutina (o libres) y ejercicio; búsqueda sin distinguir tildes en nombres y notas; series, RIR/RPE, notas y récords; abrir, corregir y eliminar | `/historial` |
| Calendario | Días entrenados, entrenamientos del mes, cuenta por semana, navegación entre meses y años, zona horaria del dispositivo | `/historial/calendario` |
| Ficha de ejercicio | Primera y última vez, número de sesiones, récord de peso, récord de repeticiones con cada peso, progresión de récords y todas las series con notas. Separa tipos de carga. Accesible desde biblioteca, historial, entrenamiento y récords, también si está archivado | `/ejercicios/[id]/evolucion` |
| Gráficos | Peso máximo (o menor ayuda, o lastre), repeticiones, repeticiones con un peso y 1RM estimado con aviso; periodos de 1, 3, 6 meses, 1 año y todo; fechas a escala real; valor al tocar o con el teclado; tabla de datos | ficha de ejercicio |
| Récords | Récords recientes con la marca anterior; marcas por ejercicio con buscador y filtro por músculo | `/historial/records` |
| Inicio | Entrenar o continuar, entrenamientos de la semana y del mes, último entrenamiento, 3 últimos récords, rutinas | `/inicio` |
| Exportación | CSV y JSON: todo, un ejercicio, un periodo o un entrenamiento; opción sin notas. Solo descarga, no envía nada | `/historial/exportar` |
| Navegación | «Historial» en la barra inferior del móvil; «Perfil» pasa a un botón en Inicio (en pantallas grandes sigue en el menú lateral) | |

## Decisiones
- Los récords se calculan al consultar: corregir o borrar un entrenamiento los recalcula sin guardar nada aparte.
- El primer entrenamiento de un ejercicio fija la marca y no cuenta como récord. En asistidos, menos ayuda es mejor. Un peso desconocido no cuenta como 0.
- 1RM (fórmula de Epley) solo con carga externa en barra, mancuernas, máquina o polea, y con 10 repeticiones o menos.
- Gráfico propio en SVG: **no se añadió Recharts**. Sin dependencias nuevas; `package-lock.json` no cambia.
- La zona horaria llega por una cookie (`tz`); por defecto, Europe/Madrid.
- El archivo exportado no lleva correo, identificadores ni datos de la cuenta. En CSV, el texto que Excel leería como fórmula se neutraliza.

## Base de datos
Una migración nueva, `20261210000636_history_stats`, **aplicada con autorización**: solo crea tres funciones de lectura (`workout_records`, `exercise_marks`, `history_sessions`). No cambia tablas ni datos, ni toca migraciones anteriores.

## Resultados locales
- `npm run check` (lint, tipos, pruebas, build): correcto, **255/255** pruebas (8 archivos).
- `npm audit`: 0 vulnerabilidades.

## Resultados en Supabase real
- Contenido de las tres funciones idéntico al local (mismo hash); `security invoker`, `search_path` vacío; sin permiso para anónimos.
- Aislamiento (suplantando cada cuenta en SQL): la dueña de los datos de prueba ve 19 entrenamientos, 24 récords, 8 marcas y 33 series; la otra cuenta ve 0 de todo y sus intentos de modificar o borrar afectan a 0 filas.
- Asesor de seguridad: solo el aviso ya conocido de contraseñas filtradas (función de pago).

## Pruebas en la aplicación
Con 20 entrenamientos ficticios (19 completados y 1 cancelado) y una rutina de prueba.

| Comprobación | Resultado |
|---|---|
| Historial: paginación, filtros por fechas, rutina, libres y ejercicio; búsqueda en notas; sin resultados y página inexistente | OK |
| Calendario: días, cuenta semanal, cambio de mes y año, cambio de zona horaria (un entrenamiento pasa de diciembre a noviembre) | OK |
| El cancelado no aparece en historial, calendario, récords ni exportación | OK |
| Gráficos con 6 registros, con 1 y ejercicio sin ninguno; tocar, teclado, medidas y periodos | OK |
| Récords externos, asistidos, peso corporal con y sin lastre; calentamientos excluidos | OK |
| Corregir una serie de 100 a 90 kg desde la pantalla: el récord desaparece y vuelve el anterior (95 kg) | OK |
| Eliminar un entrenamiento desde la pantalla: récords y marcas se recalculan | OK |
| Borrar la rutina de prueba: el historial conserva el nombre del entrenamiento | OK |
| Exportación CSV y JSON completa, por ejercicio, periodo y entrenamiento; sin notas; filtro inválido (400) | OK |
| Descargar sin sesión | Redirige al acceso |
| El archivo no contiene correos ni identificadores | OK |
| Anchos 320, 390, 768 y 1440 px sin desplazamiento horizontal | OK |
| Modo claro y oscuro | OK |

Errores encontrados al probar y corregidos (`c5b7e70`): pestañas y título del mes apretados a 320 px; la lista de récords recientes escondía el buscador; en peso corporal el gráfico abría en lastre aunque casi nunca se usara; textos que partían en dos líneas.

Los datos de prueba se borraron: quedan 0 entrenamientos y 0 series; la rutina personal (misma huella que antes), el ejercicio propio y los 2 perfiles, intactos. La preferencia de tema se dejó como estaba.

## Archivos para la revisión
- `revision-fase-5.diff` y este informe.
- `capturas/capturas-fase-5.zip`: 14 capturas reales (nombre sustituido, sin correos) y dos exportaciones de ejemplo con datos ficticios.

## No probado
- Móvil físico Android o iOS, y funcionamiento sin Internet.
- La interfaz de esta fase con la segunda cuenta (el aislamiento se probó en la base de datos).
- Abrir el CSV en Excel o dar el archivo a una IA.
- Lector de pantalla.
- Rendimiento con miles de entrenamientos.

## Limitaciones y riesgos
- En la pantalla de entrenamiento, las fechas de «la última vez» siguen usando la hora de España aunque el dispositivo esté en otra zona.
- El desplegable de «Entrenamiento» al exportar muestra los 100 más recientes (por fechas se puede exportar cualquiera).
- La ficha carga todas las sesiones del ejercicio para dibujar el gráfico, y los récords recorren todo el historial. Suficiente para dos personas.
- El archivo exportado contiene datos personales de entrenamiento: quien lo comparta decide con quién.

## Pendiente
- **Obligatorio antes de publicar:** importar rutinas creadas con Gemini u otra IA, en JSON y CSV (`docs/importar-rutinas.md`).
- Fase 6: sin Internet, avisos, móviles físicos, copias de seguridad y restauración, CSP y límites de acceso.
- Antes de publicar: correo propio y recuperación de contraseña, «Require current password when updating» y 2FA.

## Tareas para ti
1. Revisar las capturas y probar la app en `http://localhost:3000`.
2. Decidir si se sube la rama `fase-5` al GitHub privado.
3. Aprobar la fase 5 o pedir cambios. No empiezo la fase 6 sin tu aprobación.
