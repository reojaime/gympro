# Fase 5: última corrección

2026-12-10 · rama `fase-5` · corrección en `bcaa732` · diff solo de esta corrección (desde `c016216`): `revision-fase-5-correccion.diff` · **pendiente de revisión independiente y aprobación del propietario**. Sin subir a GitHub.

El informe completo de la fase 5 está en Git: `git show c016216:REVIEW.md`.

## Estado
| | |
|---|---|
| Corrección en código y pruebas locales | Hecho |
| Migración `20261210090000_records_per_kind` en Supabase | **Sin aplicar: falta autorización** |
| Comprobación de la función en Supabase real y de las pantallas | Pendiente de lo anterior |

Hasta aplicar la migración, inicio, récords, historial y ficha de ejercicio siguen usando la función antigua.

## 1. Récords del mismo peso en un entrenamiento
**Fallo confirmado.** Con 70 kg × 8 antes y hoy 75 × 8 y 75 × 10, `per_weight` agrupaba sin `kind` y dejaba solo el de repeticiones: el récord de peso se perdía.

- Migración nueva con `create or replace function`. Único cambio en la consulta: `kind` entra en el `distinct on` y en su `order by`. Sigue habiendo como mucho un récord de cada tipo por peso y entrenamiento. Conserva `security invoker`, `search_path = ''`, RLS y ejecución solo para `authenticated`.
- **El mismo fallo estaba en TypeScript** (`achievedRecords`, resumen de cada entrenamiento). Corregido igual.
- `previous`: en el récord de peso es el peso anterior (70). En el de repeticiones son las repeticiones anteriores **con ese peso** en entrenamientos previos; si ese peso no se había usado nunca, es `NULL` y no se muestra comparación. Las pantallas dejaban un «·» suelto en ese caso; corregido.
- Con el mismo peso, las listas muestran primero el de peso y después el de repeticiones.

## 2. Fechas no válidas al exportar
`desde` o `hasta` mal escritas se ignoraban y se exportaba todo. Ahora devuelven **400**, como ya hacían ejercicio y entrenamiento. Vacías, válidas e invertidas funcionan como antes.

## Pruebas nuevas (8)
Las de récords se ejecutaron antes de corregir y fallaban solo con el récord de repeticiones.

- Base de datos (4): aparecen los dos, uno de cada tipo y sin duplicados con cuatro series; `previous` correcto y `NULL` sin referencia; la segunda cuenta no los ve ni los altera; se recalculan al corregir y al borrar.
- Resumen del entrenamiento (1): enseña los dos.
- Exportación (3): fechas no válidas, otros filtros no válidos, y vacías, válidas e invertidas.

## Resultados locales
- `npm run check` (lint, tipos, pruebas, build): correcto, **263/263**.
- Pruebas SQL (`supabase/tests`): **145/145**.
- `npm audit`: 0 vulnerabilidades. Sin dependencias nuevas.
- Migraciones anteriores sin modificar.
- Exportación en la app: 400 con fecha, ejercicio o entrenamiento no válidos; 200 con fechas vacías, válidas e invertidas.

## No probado
- La función corregida en Supabase real.
- Inicio, récords, historial y ficha con dos récords del mismo peso (se ha revisado el código; falta verlo en pantalla).
- Lo ya indicado en el informe anterior: móvil físico, sin Internet, interfaz con la segunda cuenta.

## Siguiente
1. Con autorización: aplicar la migración, renombrar el archivo al número que asigne Supabase, comparar la función y sus permisos con la local, probar el aislamiento y ver las pantallas con datos de prueba que se borran después.
2. Revisión independiente y aprobación. La fase 6 no se empieza antes.

Sigue pendiente y es obligatorio antes de publicar: importar rutinas de Gemini u otra IA.
