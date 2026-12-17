# Vista previa aislada para los dos iPhone · propuesta

Estado: **solo propuesta**. No se ha creado ningún servicio, despliegue ni push. Necesita autorización del propietario paso a paso.

## Principio
La aplicación publicada (`gympro`, Vercel + Supabase real) no se toca. La prueba usa **otro proyecto de Vercel y otro de Supabase**, los dos gratuitos, con cuentas ficticias. Así los datos reales no pueden aparecer: el proyecto de pruebas solo conoce las claves del Supabase de pruebas.

## Piezas (0 €)
1. **Supabase de pruebas** (`gympro-pruebas`): segundo proyecto del plan gratuito (el plan permite dos activos; se comprueba en solo lectura antes de crearlo). Se le aplican las migraciones de `supabase/migrations/` y se crean a mano dos usuarios ficticios (el registro público sigue cerrado). Al terminar se pausa o se borra.
2. **Vercel de pruebas** (`gympro-pruebas`): segundo proyecto Hobby conectado al mismo repositorio, con `codex/cierre-f` como rama de producción y solo las tres variables del Supabase de pruebas (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SITE_URL`). Sin la clave secreta. El proyecto real sigue en «Only build production» y cancela esa rama.
3. Hace falta subir **solo la rama** `codex/cierre-f` a GitHub (no `main`). No publica nada del proyecto real.

## Cómo evitar datos reales (comprobable)
- Las variables del proyecto de pruebas apuntan a otro `*.supabase.co`; se comprueba la URL antes de abrir.
- Las cuentas ficticias no existen en el proyecto real y viceversa.
- En el iPhone se usa una dirección y un icono distintos de los reales. Si se ve un entrenamiento real, parar.
- El almacenamiento local depende del origen: la app de pruebas y la real no comparten cola ni copia sin conexión.

## Pasos manuales de Jaime
1. Autorizar el push de la rama (o hacerlo él).
2. Crear el proyecto Supabase `gympro-pruebas` (región cercana, contraseña propia, sin compartirla). Pasarme solo la URL y la clave *publishable*.
3. Vercel → Add New Project → mismo repositorio → rama `codex/cierre-f`; pegar las tres variables.
4. Autorizarme a aplicar migraciones **en ese proyecto de pruebas** y crear dos usuarios ficticios (correo y contraseña de prueba, que elige él).
5. En cada iPhone: abrir la dirección en Safari, añadir al inicio, seguir `docs/prueba-iphone-2026-12-16.md`.

## Compatibilidad de la cola al volver atrás
La cola guarda en `localStorage` (`gympro:pendiente:…`). La versión nueva añade campos opcionales `known_ops`, `known_versions` y `known_sets` y aparta entradas ilegibles en `gympro:danada:…`. Riesgo: que la versión anterior no lea esas entradas o que el servidor rechace los campos extra. Comprobaciones:
1. **Local, sin red:** una prueba que genera entradas con el código nuevo y las lee con `queue.ts` de `main` (`ce97d72`), en una copia temporal fuera del repositorio. Debe conservarlas todas o apartarlas, nunca borrarlas en silencio.
2. **Servidor de pruebas:** enviar al RPC `apply_workout_change` una operación con campos extra y comprobar que se acepta o se rechaza sin perder datos.
3. **Navegador:** con cambios pendientes sin conexión, cargar la versión anterior con el mismo origen (despliegue antiguo en el proyecto de pruebas) y ver que sigue ahí.
Si alguna falla, el vuelta atrás exige vaciar primero la cola desde la versión nueva (esperar «Guardado en la nube»).

## Vuelta atrás
Vercel → Deployments → Instant Rollback (solo a la inmediatamente anterior en el plan gratuito). Etiqueta de respaldo en `ce97d72`. La base de datos no cambia: esta candidata no trae migraciones.

## Vuelta atrás segura (hallazgo de la auditoría del 17-12-2026)
**Reproducido.** La cola nueva puede guardar dos entradas de una misma fila (una ya enviada sin respuesta y otra posterior). Si la versión anterior (`3a20c9b`) edita una tercera vez esa fila antes de vaciar la cola, la deja en el orden «tercera → segunda»: el servidor termina con el valor más antiguo. Leer y enviar sin editar sí es seguro (pruebas A–F).

**Solución elegida: procedimiento, sin tocar código.** La versión anterior vacía la cola sola al abrirse con conexión, en el orden guardado. El riesgo solo existe si alguien **edita** antes de que acabe de vaciarse.
1. **Antes de publicar y antes de volver atrás:** en los dos móviles, «Guardado en la nube» y ningún «cambio pendiente». Si alguno tiene pendientes, abrir la app con conexión en la versión actual y esperar a que se vacíe.
2. **Volver atrás con pendientes (urgencia):** hacer el Instant Rollback, y en cada móvil abrir la app **con conexión sin tocar ningún campo** hasta ver «Guardado en la nube». Solo entonces apuntar.
3. Si un móvil estuvo sin conexión con varias ediciones de una misma fila, no editar esa fila en la versión anterior hasta que se vacíe.
4. Preferir **corregir hacia delante** (nuevo commit) antes que volver a `3a20c9b` si hay pendientes que no se han podido vaciar.
