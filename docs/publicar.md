# Publicar cambios sin romper nada

Nada de esta página se hace sin tu permiso.

## Ramas
- `main`: la versión estable, la que usáis.
- Cada cambio se prepara en una rama aparte.
- Se revisa y, solo con tu aprobación, pasa a `main`.

**Hoy:** lo publicado sale de la rama `fase-6` (cada `push` a esa rama publica). Este trabajo está en `fase-7`, solo en tu PC. `main` se usará a partir de la aprobación.

## Vistas previas y datos reales
Al subir una rama que no es la publicada, Vercel crea una **vista previa**. Si las variables de Supabase están marcadas para *Preview*, esa versión sin revisar usa **vuestra base de datos real**.

Para evitarlo: Vercel → `gympro` → **Settings → Environment Variables** → edita cada variable y deja marcado solo **Production**. Las vistas previas mostrarán «Falta conectar Supabase» y no podrán tocar nada.

## Orden para publicar esta versión
1. Hacer una copia: `npm run copia`.
2. Aplicar en Supabase la migración `import_routine`. Solo añade una función: la versión publicada sigue funcionando igual.
3. En Vercel: las variables solo en **Production**, y `NEXT_PUBLIC_SITE_URL` = `https://gympro-livid.vercel.app`.
4. Subir `fase-7` a GitHub. Esto no publica.
5. Revisión externa y tu aprobación.
6. Unir `fase-7` con `main`, subirla y, en Vercel → **Settings → Environments → Production**, cambiar la rama a `main`.
7. Entrar en la aplicación y comprobar que están el historial y las rutinas.

## Volver a la versión anterior
Vercel → `gympro` → **Deployments** → en la publicada, **⋯ → Instant Rollback**. En el plan gratuito solo se puede volver a la inmediatamente anterior.

La base de datos no vuelve atrás. Los cambios de esta versión solo añaden cosas, así que la anterior funciona con ella.
