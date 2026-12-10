# Copias de seguridad

El plan gratuito de Supabase no te deja descargar copias. Estas las haces tú, desde tu PC, sin coste.

## Hacer una copia
1. Abre una terminal en la carpeta del proyecto y ejecuta:

   ```powershell
   npm run copia
   ```
2. Abre el enlace que aparece, copia la clave de **Secret keys** y pégala en la terminal. Pulsa Intro. No se ve nada al pegar: es normal.
3. Inventa una contraseña de al menos 12 caracteres para la copia y repítela.
4. Tiene que terminar con **«Copia correcta y restauración comprobada»**.

La copia queda en `Documentos\GYMPRO-copias`, cifrada.

- **Guarda la contraseña de la copia** en tu gestor de contraseñas. Si la pierdes, nadie puede abrir la copia.
- **La clave secreta da acceso a todos los datos.** Pégala solo en esa terminal; no la envíes a nadie ni la guardes en un archivo. El programa tampoco la guarda.

## Cada cuánto y cuántas guardar
- Una vez por semana, y antes de borrar o reorganizar muchas cosas.
- Conserva las 4 últimas y una de cada mes del último año. Borra las demás ([privacidad](privacidad.md)).
- Ten una segunda copia fuera del PC (OneDrive, Google Drive o un USB). Va cifrada.

## Qué incluye
- Sí: ejercicios, rutinas, entrenamientos, series, favoritos, perfiles, y el identificador y correo de cada cuenta.
- No: las contraseñas de las cuentas, los ajustes del panel de Supabase ni el código (el código está en GitHub).

## Comprobar una copia guardada
Cambia el nombre del archivo por el tuyo:

```powershell
npm run copia:restaurar -- "$HOME\Documents\GYMPRO-copias\gympro-FECHA.copia"
```

La restaura en una base de datos temporal de tu PC y compara cada fila. No toca Supabase.

## Si borras algo por error
1. Usa la última copia **anterior** al borrado y genera el archivo de recuperación:

   ```powershell
   npm run copia:restaurar -- "$HOME\Documents\GYMPRO-copias\gympro-FECHA.copia" --sql
   ```
2. En el panel de Supabase abre **SQL Editor**, pega el contenido del archivo `.restaurar.sql` y pulsa **Run**.
3. **Borra el archivo `.sql`**: contiene tus datos sin cifrar.

Solo recupera lo que falta: no cambia nada de lo que sigue existiendo. También vuelve lo que borraras a propósito después de esa copia. Lo creado después de la copia no está en ella.

## Si se pierde el acceso a una cuenta
- **Contraseña olvidada:** los datos siguen ahí. Sigue [Recuperar una contraseña](../README.md#recuperar-una-contraseña-administrador).
- **Cuenta eliminada en Supabase:** sus datos se borran con ella. Hay que volver a crearla **con el mismo identificador** (está en la copia) y después recuperar los datos como arriba.

## Si se pierde el proyecto de Supabase entero
1. Crear un proyecto nuevo y aplicar las migraciones de `supabase/migrations`.
2. Crear las dos cuentas con los mismos identificadores que tenían.
3. Recuperar los datos como en «Si borras algo por error».
4. Volver a cerrar el registro público y poner la dirección y la clave nuevas en `.env.local`.

Los pasos 1 y 2 necesitan ayuda técnica y todavía no hay un comando que los haga.

## Qué está probado y qué no
- Probado en bases de datos de prueba: cifrado, apertura, restauración completa en una base de datos vacía y recuperación de datos borrados.
- Probado con los datos reales (2026-12-10): la primera copia se restauró en una base de datos temporal y las 10 tablas coinciden con las de Supabase.
- No probado: pegar la recuperación en el Supabase real (para no tocar tus datos) ni reconstruir un proyecto nuevo.
