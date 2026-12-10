# Fase 5: última corrección, verificada en Supabase real

2026-12-10 · rama `fase-5` · corrección en `bcaa732` · diff de la corrección desde `c016216`: `revision-fase-5-correccion.diff` · **pendiente de revisión independiente y aprobación del propietario**. Sin subir a GitHub.

El informe completo de la fase 5 está en Git: `git show c016216:REVIEW.md`.

## Qué se corrigió
1. **Récords del mismo peso en un entrenamiento.** Con 70 kg × 8 antes y después 75 × 8 y 75 × 10, `per_weight` agrupaba sin `kind` y se perdía el récord de peso. Ahora `kind` entra en el `distinct on`: como mucho un récord de cada tipo por peso y entrenamiento.
2. **El mismo fallo en TypeScript** (`achievedRecords`, resumen del entrenamiento). Corregido.
3. Sin «·» suelto cuando un récord no tiene marca anterior; con el mismo peso se lista primero el de peso.
4. **Exportación:** `desde` o `hasta` no válidas devuelven 400 en vez de exportarlo todo.

`previous`: en el récord de peso es el peso anterior; en el de repeticiones, las repeticiones anteriores con ese peso, o `NULL` (sin comparación) si ese peso no se había usado.

## Migración en Supabase (autorizada)
| Paso | Resultado |
|---|---|
| Proyecto | `gympro` (`pdxrlickzbayqmjyxjia`), activo; la aplicación local apunta a él |
| Historial antes | 8 migraciones, hasta `history_stats` |
| Aplicada | Solo `records_per_kind`; historial después: 9 |
| Nombre | Supabase le asignó `20261210090754` (antes `20261210090000`); se renombró el archivo local, sin cambiar su contenido |
| Función remota frente a local | Idéntica (mismo hash de la definición completa). `exercise_marks` e `history_sessions`, sin cambios |
| `SECURITY INVOKER` y `search_path` | Sí; `search_path` vacío |
| Permisos de ejecución | `authenticated`: sí. `anon` y `PUBLIC`: no |
| Asesor de seguridad | Solo el aviso ya conocido de contraseñas filtradas (función de pago) |

## Aislamiento entre las dos cuentas (base de datos real)
Datos temporales en ambas cuentas dentro de una transacción que se deshace, actuando como cada una con su rol y RLS.

| Comprobación | Cuenta 1 | Cuenta 2 |
|---|---|---|
| Sus récords de sentadilla | 75 × 8 (peso, antes 70) y 75 × 10 (repeticiones, sin anterior) | 210 × 5 (peso, antes 200) y 210 × 7 (repeticiones, sin anterior) |
| Récords, historial, entrenamientos, series y rutinas de la otra | 0 | 0 |
| Intentar modificar series o borrar entrenamientos de la otra | 0 filas | 0 filas |

Sin sesión (`anon`): permiso denegado.

## Pantallas
Con dos entrenamientos temporales (70 × 8; una semana después 75 × 8 y 75 × 10), a 390 px.

| Pantalla | Resultado |
|---|---|
| Inicio | Los dos récords |
| Historial | Los dos en el entrenamiento, primero el de peso |
| Récords | Los dos; «antes 70 kg» solo en el de peso |
| Ficha del ejercicio | Los dos en «Cómo has ido mejorando»; marca 75 × 10 |
| Resumen del entrenamiento | Los dos, etiquetados «más peso» y «más repeticiones con ese peso» |

Capturas: `capturas/capturas-fase-5-correccion.zip` (nombre sustituido y datos personales desenfocados).

## Datos
Los registros temporales se borraron. Las 10 tablas tienen el mismo número de filas y la misma huella que antes de empezar, incluidos el entrenamiento y las rutinas personales creados por el propietario. No queda ninguna fila temporal.

## Resultados locales
- `npm run check` (lint, tipos, pruebas, build): correcto, **263/263**.
- Pruebas SQL (`supabase/tests`): **145/145**.
- `npm audit`: 0 vulnerabilidades. Sin dependencias nuevas.
- Migraciones anteriores sin modificar.
- 8 pruebas nuevas: 4 de base de datos (los dos récords sin duplicados, `previous`, aislamiento, recálculo al corregir y borrar), 1 del resumen y 3 de la exportación.
- Exportación en la aplicación: 400 con fecha, ejercicio o entrenamiento no válidos; 200 con fechas vacías, válidas e invertidas.

## No probado
Móvil físico, uso sin Internet y la interfaz iniciando sesión con la segunda cuenta (su aislamiento sí se probó en la base de datos).

## Siguiente
Revisión independiente y aprobación del propietario. Después, subir `fase-5` solo con autorización. La fase 6 no se ha empezado.

Obligatorio antes de publicar: importar rutinas de Gemini u otra IA.
