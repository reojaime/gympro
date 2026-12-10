# Publicar cambios sin romper nada

Nada de esta página se hace sin tu permiso.

## Ramas
- `main`: la versión estable, la que usáis.
- Cada cambio se prepara en una rama aparte.
- Se revisa y, solo con tu aprobación, pasa a `main`.

**Hoy:** lo publicado sale de la rama `fase-6` (cada `push` a esa rama publica). Este trabajo está en `fase-7`, solo en tu PC. `main` se usará a partir de la aprobación.

## Vistas previas y datos reales
Al subir una rama que no es la publicada, Vercel crearía una **vista previa** conectada a **vuestra base de datos real**.

Para evitarlo, desde el 2026-12-10 Vercel solo construye la versión publicada: `gympro` → **Settings → Build and Deployment → Ignored Build Step → Only build production**. Una rama distinta aparecerá como *Canceled*, y es lo esperado.

No se hizo cambiando las variables porque Vercel no deja editar las que están guardadas como *Secret* y empiezan por `NEXT_PUBLIC_`. Si algún día quieres vistas previas, primero necesitan una base de datos de pruebas aparte.

## Orden para publicar esta versión
1. Hacer una copia: `npm run copia`.
2. ~~Aplicar en Supabase la migración `import_routine`.~~ Hecho el 2026-12-10.
3. ~~En Vercel: que las versiones sin revisar no usen los datos reales.~~ Hecho el 2026-12-10.
4. Subir `fase-7` a GitHub. Esto no publica: en Vercel tiene que aparecer como *Canceled*.
5. Revisión externa y tu aprobación.
6. Unir `fase-7` con `main`. En Vercel → **Settings → Environments → Production**, cambiar la rama a `main` y **solo después** subir `main`: eso publica.
7. En Vercel → **Deployments**, la nueva tiene que poner *Ready*. Si pone *Canceled*, vuelve **Ignored Build Step** a *Automatic* y publica otra vez.
8. Entrar en la aplicación y comprobar que están el historial y las rutinas.

## Volver a la versión anterior
Vercel → `gympro` → **Deployments** → en la publicada, **⋯ → Instant Rollback**. En el plan gratuito solo se puede volver a la inmediatamente anterior.

La base de datos no vuelve atrás. Los cambios de esta versión solo añaden cosas, así que la anterior funciona con ella.
