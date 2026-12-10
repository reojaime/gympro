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
- **Una vez por semana**, y antes de borrar o reorganizar muchas cosas.
- Conserva las 4 últimas y una de cada mes del último año. Borra las demás ([privacidad](privacidad.md)).

## Dónde guardarlas
1. En el PC: `Documentos\GYMPRO-copias` (se crea sola).
2. **Una segunda copia fuera del PC**: arrastra el archivo `.copia` a Google Drive, OneDrive o un USB. Va cifrado, así que allí nadie puede leerlo.
3. La contraseña de la copia, en tu gestor de contraseñas. **No** la guardes en un archivo junto a la copia.

## Qué puedes perder
Todo lo creado o cambiado **después de la última copia**. Con una copia semanal, como mucho una semana de entrenamientos. Lo apuntado sin conexión y aún no enviado tampoco está en la copia: solo está en ese móvil.

## Qué se recupera y qué se rehace a mano
| | Cómo vuelve |
|---|---|
| Entrenamientos, series, repeticiones, pesos y notas | De la copia |
| Rutinas, días, ejercicios propios y favoritos | De la copia |
| Perfiles y relación entre cada dato y su dueño | De la copia |
| Cuentas de acceso | Las creas tú con **el mismo correo**; sus datos se enlazan solos |
| Contraseñas de las cuentas | No se pueden copiar: se ponen nuevas |
| Tablas, funciones, reglas de acceso (RLS) y permisos | Del código del proyecto (van dentro del archivo que se genera) |
| Programa de la aplicación | De GitHub |
| Ajustes de Supabase y Vercel | A mano, con la lista de abajo |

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

Solo recupera lo que falta: no cambia nada de lo que sigue existiendo. También vuelve lo que borraras a propósito después de esa copia.

## Si se pierde el acceso a una cuenta
- **Contraseña olvidada:** los datos siguen ahí. Sigue [Recuperar una contraseña](../README.md#recuperar-una-contraseña-administrador).
- **Cuenta borrada:** sus datos se borran con ella. En Supabase, **Authentication → Users → Add user**, con el mismo correo. Después recupera los datos como en «Si borras algo por error»: se enlazan a la cuenta nueva por el correo.

## Si se pierde el proyecto de Supabase entero
No lo hagas sobre un proyecto que ya tenga GYMPRO.

1. En Supabase, **New project**: región **Central EU (Frankfurt)**, plan **Free**.
2. **Authentication → Users → Add user → Create new user**: crea las dos cuentas con **los mismos correos** de antes y marca **Auto Confirm User**.
3. En tu PC, genera el archivo de reconstrucción:

   ```powershell
   npm run copia:restaurar -- "$HOME\Documents\GYMPRO-copias\gympro-FECHA.copia" --proyecto-nuevo
   ```
4. Abre el archivo `.proyecto-nuevo.sql`, copia todo, pégalo en **SQL Editor** y pulsa **Run**. Crea las tablas y carga los datos de una vez; si falta una cuenta lo dice y no cambia nada.
5. **Borra el archivo `.sql`**.
6. Repon los ajustes:
   - **Authentication → Sign In / Providers**: desactiva **Allow new users to sign up** y el acceso anónimo; en **Email**, longitud mínima **12**.
   - **Authentication → URL Configuration**: *Site URL* `https://gympro-livid.vercel.app` y *Redirect URL* `https://gympro-livid.vercel.app/auth/confirm`.
7. Pon la dirección y la clave **publishable** nuevas en `.env.local` (PC) y en Vercel → **Settings → Environment Variables** (si no deja editarlas, bórralas y créalas otra vez como *Config*, solo en *Production*); después, **Redeploy**.
8. Entra con las dos cuentas y comprueba que está el historial.

**Si también se pierde Vercel:** importa el repositorio de GitHub en un proyecto nuevo (plan Hobby), añade las tres variables de `.env.example` y crea en **Firewall** la regla de límite de intentos: método POST, ruta `/login`, 10 por minuto.

## Qué está probado y qué no
- Probado en bases de datos de prueba: cifrado, apertura, restauración completa, recuperación de datos borrados y **reconstrucción desde cero** con cuentas nuevas (cada dato vuelve a su dueño y cada cuenta solo ve lo suyo).
- Comprobado el 2026-12-10, sin cambiar nada: las tablas, reglas, permisos y funciones que crea el código coinciden con las de Supabase.
- Probado con los datos reales (2026-12-10): la primera copia se restauró en una base de datos temporal y las 10 tablas coinciden con las de Supabase.
- Probado en un Supabase real temporal (2026-12-10): los pasos 1 a 5 de «Si se pierde el proyecto» reconstruyen datos, dueños, tablas, reglas de acceso y funciones.
- **No probado:** los pasos 6 y 7 (ajustes de acceso y cambiar la dirección en Vercel).
