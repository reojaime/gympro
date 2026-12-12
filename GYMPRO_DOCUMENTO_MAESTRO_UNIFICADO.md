# GYMPRO --- DOCUMENTO MAESTRO UNIFICADO

## Producto, arquitectura, seguridad, diseño Marcador y organización

**Fecha:** 12 de diciembre de 2026\
**Usuarios actuales:** dos personas, cada una con su propia cuenta.\
**Plataforma:** PWA. **Stack:** Next.js, TypeScript, Tailwind, Supabase
y Vercel.\
**Objetivo:** reunir las decisiones de producto, desarrollo, diseño y
auditoría en una única referencia.

> Este documento consolida la información compartida en las
> conversaciones. No sustituye al repositorio ni demuestra por sí solo
> que el código o la producción cumplan todos los requisitos. Antes de
> programar, Claude debe contrastarlo con los archivos, migraciones,
> base de datos y despliegue reales.

**Actualización del 12/12/2026:** estado de publicación, ramas,
worktrees, etapas de Marcador y organización Claude-Codex. Las normas de
trabajo completas están en `AGENTS.md` y `CLAUDE.md`; aquí se resumen.

## 1. Reglas para interpretar el documento

-   **Aprobado:** decisión aceptada expresamente por el propietario.
-   **Implementado según informe:** Claude comunicó que está hecho y
    aportó resultados; no equivale a una auditoría actual del
    repositorio.
-   **Pendiente:** no consta su finalización o aprobación.
-   **Por verificar:** información incompleta, antigua o contradictoria.

Si hay contradicciones, prevalecen las decisiones más recientes del
propietario y el estado real del repositorio. No inventar resultados ni
presentar una afirmación de Claude como verificación independiente de
Codex.

## 2. Visión y alcance

GYMPRO es una aplicación privada para organizar rutinas y registrar
entrenamientos. Su prioridad es permitir apuntar rápidamente lo que se
hace en el gimnasio, consultar el entrenamiento anterior de cada
ejercicio y conservar un historial fiable.

Debe funcionar en móvil y ordenador, estar alojada en la nube y poder
instalarse como PWA. Una vez desplegada, no debe depender de ChatGPT ni
de Claude para funcionar.

### Usuarios y datos

-   La utilizan el propietario y su pareja.
-   Cada persona tiene su propia cuenta.
-   Cada persona ve y modifica únicamente sus datos.
-   No se comparten automáticamente rutinas, entrenamientos, récords ni
    ajustes entre cuentas.
-   El aislamiento debe existir en la base de datos, API, almacenamiento
    local y sincronización.
-   Una pestaña antigua nunca debe poder enviar datos de una cuenta
    usando la sesión de la otra.
-   El registro público está cerrado en el proveedor y las altas son
    controladas (`REQUIREMENTS.md` y `SECURITY.md`). La app no tiene
    pantalla de registro.
-   **Por verificar:** una versión anterior de este documento decía que
    la configuración elegida era `both` (registro y acceso). Contradice
    el punto anterior; mientras el propietario no decida otra cosa, el
    registro sigue cerrado.

### Coste y límites

-   Plataforma elegida: PWA.
-   Monetización: `future`; no implementar pagos ahora.
-   Objetivo de coste: 0 €, con los planes gratuitos disponibles de
    Vercel y Supabase.
-   No contratar servicios ni activar costes sin autorización.
-   No añadir aplicación nativa, suscripciones, funciones sociales, IA
    de pago dentro de la app ni cambiar de tecnología.
-   **No se quieren métricas de volumen total (kg × repeticiones).**
    Esta decisión expresa prevalece sobre propuestas antiguas que
    incluyeran volumen en resúmenes o estadísticas.

## 3. Organización: propietario, Claude y Codex

### Propietario

Toma las decisiones finales y autoriza fases, cambios remotos, commits,
merges, push y despliegues. No es programador: las acciones manuales
deben explicarse paso a paso. El silencio no equivale a aprobación.

### Claude Code --- jefe de proyecto y desarrollador

Lee el repositorio y la documentación, planifica, programa, ejecuta
pruebas, gestiona ramas/worktrees, actualiza documentos y prepara diffs,
capturas e informes. No aprueba su propio trabajo ni publica sin
autorización.

### Codex --- programador, asesor o auditor

**Aprobado el 12/12/2026.** Sustituye a la norma anterior, por la que
Codex solo auditaba. Cada encargo tiene una sola función:

-   **Programador:** cuando aporte valor, en tareas bien definidas y solo
    en los archivos indicados. Claude revisa su código y ejecuta las
    pruebas.
-   **Asesor:** analiza problemas o decisiones, en solo lectura.
-   **Auditor independiente:** revisa en solo lectura. Si Codex programó
    el cambio, la auditoría va en una sesión nueva y separada.

Los cambios críticos (seguridad, Supabase, autenticación,
sincronización, modo sin conexión y conservación de entrenamientos) los
programa preferentemente Claude y los audita Codex. Cada tarea termina
con pruebas, riesgos y veredicto de Codex; si no se ha podido auditar,
se dice por qué y queda pendiente. Al cerrar una fase la auditoría es
obligatoria.

Como auditor revisa diffs, código relacionado y pruebas; busca
regresiones, fallos de seguridad, pérdida de datos, problemas offline,
aislamiento entre cuentas, accesibilidad y coherencia con Marcador.

Cada informe de auditoría separa: 1. Defectos confirmados. 2. Riesgos o sospechas
pendientes de prueba. 3. Afirmaciones no demostradas. 4. Mejoras
opcionales.

Veredictos: **aprobado**, **aprobado con correcciones** o **no
aprobado**. Cada hallazgo debe incluir gravedad, archivo/componente,
consecuencia para el usuario y forma de comprobarlo.

### Plugin de Codex en Claude Code

`/codex:setup` devolvió `ready: true`; Codex CLI estaba disponible y la
autenticación de ChatGPT figuraba activa y verificada. El runtime
compartido se inicia bajo demanda. Review Gate estaba desactivado. Se
comunicó un `DeprecationWarning` que no impidió la comprobación.

Comandos utilizados: - `/codex:setup` - `/codex:review` -
`/codex:adversarial-review`

`/codex:review` es para cambios corrientes y `/codex:adversarial-review`
para los críticos cuando esté justificado. Solo el propietario puede
escribirlos; Claude le indica cuál o pide la auditoría en solo lectura
con el agente `codex:codex-rescue`. No activar revisiones automáticas
permanentes sin autorización.

### Git y worktrees

-   No permitir que Claude y Codex modifiquen simultáneamente el mismo
    worktree.
-   Comprobar `git status`, rama, worktree y base del diff antes de
    actuar.
-   Ningún agente modifica un archivo que otro esté modificando.
-   Cuando audita, Codex revisa el diff sin modificarlo.
-   No hacer commits, merges, push ni despliegues sin autorización.
-   Cada `push` a `main` publica en producción.
-   No sobrescribir cambios del propietario ni modificar archivos
    protegidos.
-   No modificar el worktree de otra conversación sin permiso.

#### Worktrees a 12/12/2026

Comprobar siempre con `git worktree list`; esta tabla caduca.

  Carpeta                                          Rama                                        Qué contiene
  ------------------------------------------------ ------------------------------------------- -------------------------------------------------------------------------------------------------------------------
  `GYMPRO` (principal)                             `correcciones-auditoria-3`                  Correcciones de la tercera auditoría, guardadas y sin publicar. `AGENTS.md`, `CLAUDE.md` y este documento, a la espera del commit documental.
  `.claude/worktrees/verify-session-location-…`    `claude/verify-session-location-d87c31`     Rediseño Marcador (DISEÑO APP): fase 1 y etapas A--D, **sin commit**.
  `.claude/worktrees/reload-plugins-…`             `claude/reload-plugins-b02703`              Propuesta antigua de instrucciones, superada. No incorporar. Tiene `propuesta-config/` sin guardar.
  `.claude/worktrees/codex-setup-…`                Sin rama                                    Sin cambios.

En la carpeta principal hay además `graphify-out/` y `skills-lock.json`,
sin seguimiento: quedan fuera del commit documental.

#### Relación entre ramas

-   `origin/main`: lo publicado.
-   `main`: dos commits de documentación por delante de `origin/main`,
    sin subir.
-   `correcciones-auditoria-3` y la rama del rediseño: parten del mismo
    commit, dos por delante de `main`.
-   `fase-2` a `fase-7`: su contenido ya está en `main`.

## 4. Arquitectura y criterios técnicos

Stack elegido, que no debe sustituirse sin autorización: - Next.js con
App Router. - TypeScript. - Tailwind CSS. - Supabase: PostgreSQL,
autenticación y API. - Vercel: despliegue. - PWA responsive e
instalable.

Criterios: - Código sencillo y mantenible. - Evitar dependencias
innecesarias. - Validación en cliente y servidor. - Secretos fuera del
navegador y del repositorio. - Migraciones versionadas. - Errores
visibles y recuperables. - No mostrar éxito de guardado antes de recibir
confirmación real del servidor. - No sobredimensionar la arquitectura
para dos usuarios.

En el diseño inicial se pidió priorizar una región de la UE para
Supabase. `PROGRESS.md` indica `eu-central-1` (Fráncfort); no se ha
vuelto a comprobar en el panel en esta actualización. El proyecto que
ese documento llama «de pruebas» es el que usa la app publicada: sus
datos son reales. No contratar ni subir de plan sin autorización.

## 5. Funcionalidades acordadas

### Cuentas

Altas controladas (sin registro público), inicio y cierre de sesión,
recuperación de contraseña (hoy manual, por el administrador) y
protección de rutas privadas. Cada cuenta debe quedar aislada de la
otra.

### Rutinas e importación

GYMPRO permite organizar rutinas, días y ejercicios. Se pidió importar
rutinas preparadas con Gemini para evitar introducirlas manualmente.

Formatos contemplados: JSON y CSV, además de contenido de Gemini
transformado a una estructura validable. La importación debe: - Mostrar
vista previa. - Validar campos y tipos. - Relacionar ejercicios con
identificadores estables. - Reconocer la biblioteca ampliada, que llegó
a 158 ejercicios según el informe. - Identificar ejercicios no
reconocidos sin asignaciones silenciosas. - Evitar duplicados y no
sobrescribir rutinas sin confirmación. - Informar de importados y
rechazados.

**Implementado según informe** y publicado el 10/12/2026. El propietario
la probó con una rutina real de Gemini. Detalle en
`docs/importar-rutinas.md`.

### Biblioteca de ejercicios

Se comunicó que llegó a 158 ejercicios tras incorporar 69 más. La
identidad debe basarse en un ID estable, no solo en el nombre visible.

### Entrenamiento en directo

Permitir iniciar rutina/día, recuperar sesión activa o pausada, pausar,
reanudar, finalizar o cancelar, evitar duplicados, registrar series,
editar ejercicios y añadir notas. Los cambios durante la sesión no deben
modificar automáticamente la rutina original.

### Registro de series

Cada serie puede registrar peso, repeticiones, RIR/RPE opcional, nota,
estado y si es calentamiento o efectiva. Las series programadas no se
marcan automáticamente como realizadas. Aceptar coma o punto decimal y
utilizar teclado numérico en móvil.

### Historial por ejercicio

Mostrar la fecha de la última sesión completada, peso y repeticiones de
cada serie anterior, valores copiables, récord histórico y fecha, y
comparación con la sesión previa. Vincular el historial al ID estable
del ejercicio y al usuario, nunca a la rutina o solo al nombre.

Distinguir carga externa, peso corporal, lastre y asistencia. En
ejercicios asistidos, una reducción de asistencia puede ser mejora; no
tratar el mayor valor de asistencia como récord de fuerza. En peso
corporal sin lastre, priorizar repeticiones. Excluir sesiones
canceladas, series incompletas y calentamientos de los récords.
Recalcular récords tras editar o eliminar registros. Nunca inventar
datos históricos.

### Ajustes de máquina

Permitir guardar ajustes como «Polea 8, asiento 4» y mostrarlos junto al
nombre del ejercicio. Son datos privados por usuario. Si falla la carga,
el entrenamiento debe poder continuar. No mostrar éxito hasta confirmar
el guardado. No prometer funcionamiento offline de estos ajustes si no
está probado.

En una auditoría posterior se comunicó que la base de datos real aislaba
los ajustes entre cuentas y que el propietario guardó uno desde su
móvil. La copia de seguridad con la tabla nueva figuraba como prueba
pendiente.

### Descanso

Cuenta atrás, +15/-15 segundos, saltar descanso y aviso cuando termine
según capacidades del dispositivo. Usar tiempos absolutos y recuperar el
tiempo restante tras recarga o cierre. No prometer notificaciones en
segundo plano si el navegador no las permite.

### Historial, estadísticas y exportación

Conservar historial y récords. Se contempló exportación CSV/JSON. No
añadir métricas de volumen total kg × repeticiones.

## 6. Seguridad y privacidad

### RLS y aislamiento

-   RLS habilitado en todas las tablas con datos privados.
-   Políticas explícitas para lectura, inserción, modificación y borrado
    por propietario.
-   Comprobar relaciones, vistas, funciones, claves compuestas y
    operaciones indirectas.
-   Probar con cuenta A y cuenta B.
-   No basta con ocultar información en la interfaz.

### Funciones y permisos SQL

Revisar las funciones expuestas y migraciones: - `SECURITY INVOKER`
cuando corresponda. - `search_path` vacío en funciones sensibles,
cualificando objetos. - Permisos mínimos; evitar exposición a `anon` o
`public` cuando no corresponda. - Comprobar permisos efectivos en la
base de datos. - Nunca usar claves administrativas en el navegador.

### Sesiones y pestañas

Una pestaña antigua no debe recuperar ni enviar datos de otra cuenta. Al
cerrar sesión o cambiar de usuario, la pantalla antigua debe bloquearse
o invalidarse. Las colas pendientes y el almacenamiento local deben
separarse por usuario. Una operación de la cuenta A nunca se sincroniza
con la sesión de B.

### Guardado y concurrencia

-   Guardado automático.
-   Estados veraces: guardando, guardado en la nube, sin conexión,
    cambios pendientes y error.
-   «Guardado en la nube» solo después de respuesta satisfactoria del
    servidor.
-   IDs de operación estables en reintentos.
-   Control de versiones para evitar sobrescrituras silenciosas.
-   Operaciones idempotentes cuando corresponda.
-   No descartar cambios pendientes silenciosamente.
-   Validar transiciones de estado en servidor.
-   Usar transacciones cuando una operación afecte a varias tablas.

### Copias y borrado

Comprobar exportación, copias de seguridad con el esquema actual y
eliminación de cuenta. Una pestaña antigua no debe poder volver a
sincronizar datos de una cuenta eliminada.

Las pruebas destructivas van en un entorno aislado. Única excepción:
probar la eliminación en el proyecto real con una cuenta temporal, con
autorización previa.

## 7. PWA y funcionamiento sin conexión

La aplicación debe poder continuar un entrenamiento iniciado cuando se
pierde Internet, dentro de las capacidades del navegador. Los cambios
pendientes se guardan localmente y se sincronizan al recuperar conexión.

-   Separar datos locales por usuario.
-   Evitar pérdida y duplicación de series.
-   No descartar cambios al cerrar sesión.
-   Mostrar claramente qué está en la nube y qué sigue pendiente.
-   No implantar una arquitectura offline integral si no es necesaria.

En una auditoría posterior se comunicó que el móvil del propietario
superó una prueba en modo avión: registró series, cerró y reabrió la app
y sincronizó sin pérdidas ni duplicados. No demuestra el mismo
comportamiento en todos los dispositivos.

Pruebas pendientes a 12/12/2026: - Confirmar que la segunda cuenta
entra en la app publicada y solo ve lo suyo (no consta). - Repetir el
flujo offline en el móvil de la pareja. - Copia de seguridad con la tabla nueva. - Pantalla de
actualización de navegador incompatible. - Volver a iniciar sesión tras
cerrar sesión en la misma pestaña. - Caso de pestañas antiguas con las
dos cuentas reales. - De las correcciones sin publicar: volver «Atrás» y
«Descartar» con otra pestaña abierta solo tienen pruebas automáticas, y
el aviso al cerrar sesión sin conexión no se ha probado.

No dar por cerradas estas pruebas sin un resultado posterior.

## 8. Estado técnico a 12/12/2026

**Todo este apartado procede de informes de Claude y de las referencias
locales de Git.** Para este documento no se ha consultado la producción,
Supabase ni el repositorio remoto, ni se han vuelto a ejecutar pruebas.

### Publicado (`origin/main`)

-   Publicada el 10/12/2026 en <https://gympro-livid.vercel.app> y
    actualizada el 11/12/2026 (ajustes de máquina y dos rondas de
    correcciones de auditoría), con 505 pruebas superadas.
-   Biblioteca: 158 ejercicios.
-   Migraciones aplicadas hasta `20261211151355_exercise_setups`.
-   Aislamiento real de ajustes de máquina y prueba sin conexión correcta
    en el móvil del propietario.

### Hecho y sin publicar

-   **Tercera auditoría** (rama `correcciones-auditoria-3`): 509 pruebas,
    compilación y `npm audit` sin vulnerabilidades. Sin auditoría de
    Codex.
-   **Rediseño Marcador** (worktree del rediseño): 526 pruebas. Sin
    commit y sin auditoría de Codex registrada.

## 9. Sistema visual Marcador

Dirección visual aprobada: **Marcador**. Debe transmitir rendimiento,
claridad, precisión, rapidez y control. Las cifras del entrenamiento son
protagonistas. Evitar aspecto de plantilla administrativa genérica.

Los archivos del sistema (`design-system/gympro/`) y el código del
rediseño solo existen, sin commit, en el worktree del rediseño.

### Paleta principal

  Función             Color        Código
  ------------------- ------------ -----------
  Fondo oscuro        Carbón       `#0E1011`
  Texto principal     Tiza         `#F3F5F2`
  Acción/progreso     Verde lima   `#B6F23A`
  Récord              Oro          `#FFC847`
  Error/destructivo   Rojo suave   `#FF8A80`

El lima se usa para acciones, series completadas, progreso y elementos
activos. El oro se reserva para récords. El rojo se reserva para errores
y acciones destructivas. Los códigos de superficies y variantes claras
deben consultarse en los tokens reales, no inventarse.

### Tipografía y medidas

-   Barlow Condensed: títulos y cifras.
-   Barlow: texto general.
-   Cifras principales: 32--56 px.
-   Peso y repeticiones: 24 px; 20 px por debajo de 360 px.
-   Espaciado: `4 / 8 / 12 / 16 / 24 / 32 px`.
-   Iconos: Lucide.
-   Objetivo táctil mínimo: 44 × 44 px; alturas habituales en
    entrenamiento de 48--56 px.

### Temas y animaciones

Debe funcionar en oscuro y claro. La cabecera Board del entrenamiento
conserva fondo oscuro incluso en tema claro.

Animaciones acordadas: - Pulsación: escala 0,97 durante 120 ms. - Marcar
serie: lima y avance de barra en 160 ms. - Récord: entrada en oro
durante 400 ms. - Abrir descanso: desde abajo en 250 ms. - Abrir hoja
inferior: 300 ms; cerrar: 200 ms. - Plegar ejercicio: fundido de 180
ms. - Cambiar pestaña e introducir cifras: sin animación.

Evitar `transition: all` y `ease-in`. Priorizar `transform`, `opacity` y
color. No animar altura. Respetar `prefers-reduced-motion`.

## 10. Pantallas y navegación

Navegación visual propuesta: 1. Inicio. 2. Rutinas. 3. Entrenar. 4.
Progreso. 5. Ejercicios.

Entrenar ocupa el centro y destaca. El perfil está arriba. Esta
navegación no consta como implementada ni aprobada para producción; no
cambiarla sin autorización.

### Inicio

Maqueta: `design-system/gympro/maquetas/inicio.html`. Incluye saludo,
perfil, «Hoy toca», rutina sugerida, Empezar/Elegir otro, resumen
semanal/mensual, días entrenados, récords, último entrenamiento y
rutinas. «Hoy toca» aparece en maqueta, pero su programación no está
autorizada.

### Entrenamiento

Maqueta: `design-system/gympro/maquetas/entreno.html`. Es la pantalla
más trabajada. Cabecera con nombre, tiempo, pausa, progreso y
sincronización; tarjetas plegables; filas con número, anterior, peso,
repeticiones y completado.

### Progreso

Se propuso integrar Historial sin perder funciones, con pestañas
Entrenamientos, Calendario y Récords. Mantener rutas `/historial` para
no romper enlaces ni offline. No consta implementado.

Rutinas, biblioteca, perfil e importación no tienen un rediseño completo
aprobado.

## 11. Experiencia de entrenamiento y etapas Marcador

### Estado a 12/12/2026

  Parte                          Estado
  ------------------------------ ------------------------------------------------------------
  Fase 1, cimientos visuales     Hecha; no consta una aprobación expresa propia.
  Etapa A, cabecera              **Aprobada** el 11/12/2026.
  Etapa B, tarjetas plegables    **Aprobada** el 11/12/2026.
  Etapa C, filas de serie        **Aprobada** el 12/12/2026.
  Etapa D, descanso              **Implementada según informe**, pendiente de aprobación.
  Etapa E, paneles y cierre      **Pendiente**. No empezar sin aprobar D.
  Etapa F, revisión integral     **Pendiente**.

Todo está sin commit ni publicar. Ninguna parte consta auditada por
Codex.

### Cabecera --- etapa A

Según el informe: cabecera con cronómetro, barra de series y
reorganización visual del estado de guardado, sin tocar guardado,
sincronización, Supabase ni navegación.

### Tarjetas plegables --- etapa B

Según el informe, implementadas y aprobadas: - Un ejercicio abierto a la
vez. - Las demás tarjetas muestran progreso. - Al entrar se abre el
primer ejercicio con series pendientes. - Al añadir ejercicio, se abre
automáticamente. - Al abrir otro, se pliega el anterior. - El contenido
no se desmonta y conserva valores y borradores. - El estado abierto es
visual, no se sincroniza.

### Filas de series --- etapa C

La documentación de diseño antigua decía que el botón de número de serie
medía 36 px y que C estaba pendiente. **Esa información fue superada por
una corrección posterior en esta conversación.**

Mediciones comunicadas en servidor local:

  Control                 320 px    375 px
  -------------------- --------- ---------
  Número de serie        44 × 56   44 × 56
  Anterior               48 × 56   56 × 56
  Peso                   52 × 56   68 × 56
  Repeticiones           44 × 56   56 × 56
  Hecha                  44 × 56   56 × 56
  −15 / +15 descanso     44 × 48   48 × 48

También se comunicó que Historial, Opciones, + Serie y + Calentamiento
tienen al menos 48 px.

En esa corrección: - Se corrigió un espacio ausente entre clases del
botón «Anterior». - `npm run lint`: correcto. - `npm run typecheck`:
correcto. - `npm run test`: 526/526. - `next build --webpack`:
correcto. - Diff de archivos protegidos: vacío. - `REVIEW.md`
actualizado. - Sin commits. - Las pruebas fueron en navegador local con
datos ficticios; no equivalen a pruebas en móviles reales.

**Estado vigente:** etapa C aprobada el 12/12/2026. Queda para la etapa F
comprobar que valores anteriores largos, como `102,5×10`, se leen a
320 px sin reducir las zonas táctiles.

### Etapa D --- descanso

**Implementada según informe el 12/12/2026, pendiente de aprobación.**
Debe presentar un temporizador compacto y legible, barra de progreso
discreta, −15, +15 y Saltar, sin tapar series ni controles, conservando
la lógica existente, los tiempos absolutos y la recuperación tras
recargar, sin tocar guardado ni sincronización.

Según el informe: cambios solo de presentación (`rest-timer.tsx` y una
línea en `logger.tsx`); lint, tipos, 526 pruebas y compilación con
webpack correctos. **Sin probar:** recuperación tras recargar con un
servidor que conserve los datos o en un móvil, teclado real, reducción de
movimiento, sonido y vibración reales y lector de pantalla.

### Etapa E --- paneles y cierre

Pendiente. Incluye hojas inferiores previstas para Historial, Opciones y
Añadir ejercicio.

### Etapa F --- revisión integral

Pendiente. Debe revisar accesibilidad, contraste, teclado real, lector
de pantalla cuando sea posible, responsive, temas, reducción de
movimiento, estados excepcionales y conservación de funciones.

## 12. Trabajo futuro contemplado

No iniciar hasta cerrar las etapas actuales y obtener autorización: -
Rediseño de Inicio. - Rediseño de Rutinas. - Rediseño de Biblioteca. -
Navegación principal. - Historial integrado en Progreso. - Calendario y
récords. - Estadísticas por ejercicio. - Filtros y exportación. - Perfil
y configuración.

«Hoy toca» requiere autorización específica.

## 13. Archivos que Claude debe leer

Antes de programar, localizar y leer las versiones actuales de: -
`CLAUDE.md` - `AGENTS.md` - `REQUIREMENTS.md` - `ARCHITECTURE.md` -
`SECURITY.md` - `PROGRESS.md` - `REVIEW.md` - `REVIEW_TEMPLATE.md`

Si la tarea cambia la interfaz, además:
`design-system/gympro/MASTER.md`, `tokens.json` y `tokens.css`.

También revisar migraciones SQL, RLS, funciones y permisos, componentes
de entrenamiento, guardado/sincronización, almacenamiento offline,
importador, pruebas, PWA y despliegue.

Componentes conocidos: `logger.tsx`, `exercise-card.tsx`,
`number-input.tsx`, `sync-status.tsx`, `progress.ts`, `series-bar.tsx`,
`progress.test.ts`. Localizar sus rutas reales; no asumirlas. A
12/12/2026, `design-system/`, `progress.ts`, `series-bar.tsx` y
`progress.test.ts` solo están en el worktree del rediseño.

## 14. Proceso obligatorio por fase

1.  Claude explica objetivo y alcance.
2.  Identifica archivos que modificará y archivos protegidos.
3.  Comprueba Git y worktree.
4.  Implementa solo lo autorizado.
5.  Ejecuta pruebas.
6.  Comprueba responsive al menos a 320, 375, 768 y 1280 px cuando
    corresponda.
7.  Revisa temas claro y oscuro.
8.  Comprueba que las funciones existentes siguen funcionando.
9.  Genera capturas reales con datos ficticios.
10. Actualiza `REVIEW.md`, `PROGRESS.md` y documentos afectados.
11. Entrega diff, pruebas, limitaciones y errores.
12. Solicita revisión de solo lectura a Codex (obligatoria: sin ella la
    fase no se cierra).
13. Corrige los defectos confirmados y vuelve a revisar.
14. Se detiene y espera la aprobación del propietario.

No inventar pruebas, no ocultar errores, no presentar maquetas como
capturas reales, no exponer secretos ni datos personales, no modificar
lógica durante fases visuales sin autorización y no publicar ni tocar
servicios remotos sin permiso.

## 15. Prompt de arranque para Claude Code

> Estamos trabajando en GYMPRO. Lee este documento maestro y contrástalo
> con el repositorio real.
>
> Eres jefe de proyecto y desarrollador principal. Codex puede programar,
> asesorar o auditar según `AGENTS.md`; cuando audita, en solo lectura.
> Yo soy el propietario y apruebo los cambios.
>
> Antes de modificar nada: 1. Comprueba carpeta, rama, Git,
> `git worktree list` y la base del diff.
> 2. Lee CLAUDE.md, AGENTS.md, REQUIREMENTS.md, ARCHITECTURE.md,
> SECURITY.md, PROGRESS.md y REVIEW.md. 3. Si la tarea cambia la
> interfaz, lee el sistema de diseño Marcador y sus tokens. 4. Comprueba qué decisiones siguen vigentes y
> cuáles han quedado superadas. 5. Presenta un informe de estado,
> contradicciones, riesgos y próximos pasos.
>
> No hagas cambios todavía. No hagas commits, merges, push, despliegues
> ni cambios remotos. Espera mi autorización.
>
> Cuando autorice una fase, trabaja solo dentro de su alcance, ejecuta
> las pruebas, actualiza la documentación y solicita revisión
> independiente a Codex. No avances sin mi aprobación.

## 16. Instrucción para Codex cuando audita

Las tres funciones y sus límites están en `AGENTS.md`.

> Actúa como auditor independiente de GYMPRO. Claude Code es el jefe de
> proyecto; el propietario decide.
>
> No modifiques archivos ni programes correcciones. Inspecciona el diff,
> los archivos relacionados y las pruebas.
>
> Busca regresiones, pérdida o duplicación de entrenamientos, problemas
> de sincronización, conflictos entre pestañas, aislamiento incorrecto
> de cuentas, fallos offline, errores RLS, secretos, problemas de
> accesibilidad y desviaciones del sistema Marcador.
>
> Separa defectos confirmados, riesgos no demostrados y afirmaciones sin
> evidencia. Para cada hallazgo indica gravedad, archivo/componente,
> consecuencia y prueba reproducible.
>
> Emite un veredicto: aprobado, aprobado con correcciones o no aprobado.
> No amplíes el alcance con funciones nuevas. No apruebes en nombre del
> propietario.

## 17. Decisiones pendientes del propietario

La etapa D, que era el siguiente trabajo autorizado, ya está
implementada. No hay otro trabajo autorizado hasta que el propietario
decida:

1.  El commit documental (`AGENTS.md`, `CLAUDE.md` y este documento).
2.  Aprobar o no la etapa D. Después vendrán E y F, cada una con su
    auditoría y aprobación.
3.  Publicar o no las correcciones de la tercera auditoría, previa
    auditoría de Codex, todavía pendiente.
4.  Guardar en Git el rediseño, que hoy solo está en el disco.
5.  Confirmar que el registro de usuarios sigue cerrado (apartado 2).

**Prioridad de GYMPRO:** una aplicación fiable, clara y cómoda para
entrenar. Marcador debe mejorar la experiencia sin poner en riesgo los
datos, el historial ni las funciones que ya utiliza la pareja.
