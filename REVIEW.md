# Informe de la Fase 3

2026-12-09 · rama `fase-3` (base `fase-2`) · código de la app en `2551a62` · **pendiente de aprobación del propietario**.

## Objetivo
Interfaz, biblioteca de ejercicios, perfil y gestión de rutinas con persistencia.

## Cambios
- Interfaz móvil oscura con acento lima, modo claro opcional, navegación inferior, estados vacío, de carga y de error.
- Biblioteca de 89 ejercicios: búsqueda sin tildes, filtros por músculo y equipo, favoritos; ejercicios propios editables y archivables.
- Rutinas: crear, editar, duplicar, archivar, eliminar; días; ordenar; series, rango de repeticiones, peso, descanso, RIR/RPE y notas.
- Perfil: nombre, tema, cambiar contraseña, cerrar sesión.
- Archivos: `src/features/{exercises,routines,profile}`, `src/app/(privado)`, `src/app/(acceso)` (páginas públicas movidas), `src/components`.

## Decisiones
- Migraciones `20261209200740_exercise_library` y `20261209200753_routine_functions` (aplicadas con autorización; contenido remoto idéntico al local).
- Reordenar y duplicar con funciones SQL `SECURITY INVOKER`: atómicas y sujetas a RLS.
- Única dependencia nueva: `lucide-react` (iconos, prevista en la arquitectura).

## Pruebas locales
`npm run check` (lint, tipos, 127/127, build) correcto sobre `2551a62`; `npm test` repetido tras renombrar las migraciones. Incluye RLS de las funciones nuevas (no actúan sobre rutinas ajenas ni sin sesión).

## Pruebas reales (app local contra Supabase, tamaño móvil)
- Crear rutina, añadir dos ejercicios, rechazar un rango de repeticiones inválido, guardar peso «62,5».
- Reordenar, duplicar y eliminar la copia.
- Buscar «biceps barra», marcar y quitar favorito, crear ejercicio propio.
- Modo claro y vuelta al oscuro.
- El propietario creó además una rutina propia. Datos de prueba borrados después.
- Analizador de Supabase: un aviso, protección de contraseñas filtradas desactivada (solo disponible en plan de pago).

## No probado
Archivar rutinas y ejercicios, editar un ejercicio propio, varios días (añadir, renombrar, mover, eliminar), guardar el nombre del perfil, escritorio, dispositivos reales y la segunda cuenta en estas pantallas.

## Riesgos y limitaciones
- Todavía no se puede registrar un entrenamiento (Fase 4).
- Si falla el segundo paso al crear una rutina, queda sin «Día 1»; se puede añadir a mano.
- La unidad lb no se ofrece.

## Aplazado
Antes de publicar: envío de correo y recuperación, «Require current password when updating», 2FA. Fase 6: CSP completa, límites de acceso, revisión de dependencias.

## Siguiente
Fase 4 (entrenamiento en vivo), solo tras la aprobación.
