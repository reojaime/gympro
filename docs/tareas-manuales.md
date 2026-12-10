# Lo que tienes que hacer tú

Hazlo en orden, de una cosa en una cosa. **No envíes contraseñas, códigos ni claves a nadie, tampoco a un chat.** Si algo no sale como pone aquí, apunta qué ves y para.

| Parte | Qué | Cuándo | Tiempo |
|---|---|---|---|
| 1 | Asegurar tus cuentas y servicios | **Hecha** | — |
| 2 | Pruebas con una cuenta temporal | **Hecha** | — |
| 3 | Pruebas en un Supabase temporal | Antes de publicar | 30 min |
| 4 | Prueba sin Internet en los dos móviles | Después de publicar | 20 min |

## Parte 1. Asegurar cuentas y servicios (hecha el 2026-12-10)
- [x] Verificación en dos pasos en GitHub, Supabase y Vercel, con los códigos de recuperación guardados.
- [x] Vercel ya no crea versiones de prueba, así que ninguna versión sin revisar toca vuestros datos ([cómo está puesto](publicar.md#vistas-previas-y-datos-reales)).
- [x] Vercel no puede usar tus datos para entrenar IA (*Improve models with my data* desactivado).
- [x] Sin tarjeta ni forma de pago en Vercel (plan *Hobby*), Supabase (plan *Free*) y GitHub.

## Parte 2. Pruebas con una cuenta temporal (hechas el 2026-12-10)
- [x] Cambiar la contraseña.
- [x] Importar una rutina desde un archivo JSON y desde un CSV.
- [x] Ver los pesos anteriores al entrenar.
- [x] Eliminar la cuenta y comprobar que el navegador queda limpio.

## Parte 3. Pruebas en un Supabase temporal
Sirve para comprobar que, si pierdes el proyecto, se puede reconstruir. Es gratis: tienes sitio para un proyecto activo más. **En cada paso comprueba arriba que estás en `gympro-pruebas` y no en `gympro`.**

### 3.1 Reconstruir desde una copia
1. [ ] Haz una copia nueva: `npm run copia` ([instrucciones](copias-de-seguridad.md)).
2. [ ] Supabase → **New project**: nombre `gympro-pruebas`, región **Central EU (Frankfurt)**, plan **Free**.
3. [ ] En `gympro-pruebas`: **Authentication → Users → Add user → Create new user**. Crea dos usuarios con **vuestros mismos correos** y contraseñas nuevas, solo para la prueba. Marca **Auto Confirm User**.
4. [ ] En la terminal (cambia `FECHA` por la de tu archivo):

   ```powershell
   npm run copia:restaurar -- "$HOME\Documents\GYMPRO-copias\gympro-FECHA.copia" --proyecto-nuevo
   ```
5. [ ] Abre el archivo `.proyecto-nuevo.sql`, copia todo, pégalo en **SQL Editor** de `gympro-pruebas` y pulsa **Run**. Tiene que decir *Success*.
6. [ ] **Borra el archivo `.sql`**: contiene vuestros datos sin cifrar.
7. [ ] Ejecuta esto en el **SQL Editor** de los dos proyectos. Los números tienen que coincidir (salvo lo que hayas cambiado desde la copia):

   ```sql
   select (select count(*) from public.routines) as rutinas,
          (select count(*) from public.workout_sessions) as entrenamientos,
          (select count(*) from public.workout_sets) as series;
   ```

### 3.2 Entrar en la copia reconstruida
1. [ ] Cierra la aplicación si está abierta (`Ctrl` + `C` en su terminal).
2. [ ] En `gympro-pruebas` → **Project Settings**, copia la dirección del proyecto y la clave **publishable** (nunca la *secret*). En una terminal nueva, ejecuta las tres líneas, una a una, poniendo tus valores:

   ```powershell
   $env:NEXT_PUBLIC_SUPABASE_URL = "PEGA_LA_DIRECCION"
   ```
   ```powershell
   $env:NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "PEGA_LA_CLAVE_PUBLISHABLE"
   ```
   ```powershell
   npm run dev
   ```
3. [ ] En una ventana de incógnito entra en `localhost:3000` con tu correo y la contraseña de prueba. Tienen que estar tus rutinas y tu historial.

### 3.3 El aviso de «He dejado de reintentarlo»
Sigue en la aplicación conectada a `gympro-pruebas`.

1. [ ] Empieza un entrenamiento y apunta una serie. Tiene que poner **Guardado**.
2. [ ] En el **SQL Editor de `gympro-pruebas`** (provoca un error a propósito):

   ```sql
   revoke execute on function public.apply_workout_change(uuid, jsonb) from authenticated;
   ```
3. [ ] Apunta otra serie. Tiene que salir **Error de sincronización** y debajo **«He dejado de reintentarlo solo…»**.
4. [ ] Arregla el error:

   ```sql
   grant execute on function public.apply_workout_change(uuid, jsonb) to authenticated;
   ```
5. [ ] Pulsa **Reintentar ahora**. Tiene que poner **Guardado**.

### 3.4 Limpiar
- [ ] Cierra esa terminal (así la aplicación vuelve a usar tu Supabase de siempre).
- [ ] En Supabase → `gympro-pruebas` → **Project Settings → General → Delete project**. **Lee el nombre antes de confirmar: tiene que ser `gympro-pruebas`.**

## Parte 4. Sin Internet, en los dos móviles
Se hace **después de publicar** la versión nueva. Usa una rutina de prueba y bórrala al terminar.

| # | Haz esto | Tiene que pasar | OK |
|---|---|---|---|
| 1 | En el PC, crea una rutina de prueba | Se guarda | [ ] |
| 2 | Ábrela en el móvil | Es la misma | [ ] |
| 3 | Empieza el entrenamiento | Se abre | [ ] |
| 4 | Apunta 2 series y anota pesos y repeticiones en un papel | Pone «Guardado» | [ ] |
| 5 | Activa el modo avión | — | [ ] |
| 6 | Apunta 2 series más (y en el papel) | Pone que está sin conexión o pendiente | [ ] |
| 7 | Cierra la aplicación del todo | — | [ ] |
| 8 | Ábrela otra vez, aún en modo avión | Aparece el entrenamiento con las 4 series | [ ] |
| 9 | Quita el modo avión y pulsa **Volver a la aplicación** | Se envía lo pendiente | [ ] |
| 10 | Finaliza el entrenamiento | Sale el resumen | [ ] |
| 11 | Míralo en el PC | Series, pesos y repeticiones iguales que en el papel | [ ] |
| 12 | Cuéntalas | 4 series, ninguna repetida | [ ] |

Con la pantalla apagada, el aviso del descanso **puede no sonar**: es un límite de las aplicaciones web.

## Cada semana
- [ ] `npm run copia` y sube el archivo `.copia` a Google Drive o cópialo a un USB.

## Ya hecho
- [x] Importar una rutina de Gemini (2026-12-10).
