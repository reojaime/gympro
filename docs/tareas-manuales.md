# Lo que tienes que hacer tú

Hazlo en orden, de una cosa en una cosa. **No envíes contraseñas, códigos ni claves a nadie, tampoco a un chat.** Si algo no sale como pone aquí, apunta qué ves y para.

| Parte | Qué | Cuándo | Tiempo |
|---|---|---|---|
| 1 | Asegurar tus cuentas y servicios | Antes de publicar | 20 min |
| 2 | Pruebas con una cuenta temporal | Antes de publicar | 30 min |
| 3 | Pruebas en un Supabase temporal | Antes de publicar | 30 min |
| 4 | Prueba sin Internet en los dos móviles | Después de publicar | 20 min |

## Parte 1. Asegurar cuentas y servicios

### 1.1 Verificación en dos pasos
Necesitas una aplicación de códigos en el móvil (Google Authenticator, Microsoft Authenticator o la de tu gestor de contraseñas). En las tres, al terminar, **guarda los códigos de recuperación** en tu gestor de contraseñas o en papel en casa: sirven si pierdes el móvil.

**GitHub** ([guía](https://docs.github.com/en/authentication/securing-your-account-with-two-factor-authentication-2fa/configuring-two-factor-authentication))
- [ ] Tu foto (arriba a la derecha) → **Settings** → **Password and authentication** → **Enable two-factor authentication**.
- [ ] Escanea el código QR, escribe las 6 cifras y descarga los códigos de recuperación.

**Supabase** ([guía](https://supabase.com/docs/guides/platform/multi-factor-authentication))
- [ ] Abre https://supabase.com/dashboard/account/security y activa **Multi-factor authentication**.
- [ ] Escanea, escribe las cifras y guarda los 10 códigos: solo se muestran una vez.

**Vercel** ([guía](https://vercel.com/docs/two-factor-authentication))
- [ ] Abre https://vercel.com/account/settings/authentication y activa la aplicación de códigos.
- [ ] Escanea, escribe las cifras y guarda los códigos.

Si entras en Supabase o Vercel con el botón de GitHub, activa primero GitHub y mira después si cada una te ofrece su propio ajuste.

### 1.2 Que las versiones de prueba no toquen tus datos
- [ ] En Vercel abre el proyecto `gympro` → **Settings** → **Environment Variables**.
- [ ] En cada variable: menú **⋯** → **Edit** → deja marcado solo **Production** (desmarca *Preview* y *Development*) → **Save**. No cambies el valor.
- [ ] Comprueba que al lado de las tres pone solo *Production*.

### 1.3 Que Vercel no entrene IA con lo tuyo
En el plan gratuito viene **activado**.
- [ ] En Vercel, **Team Settings** (arriba a la izquierda; no *Account Settings*) → **Data Preferences**.
- [ ] Cambia de *Opt-In* a **Opt-Out** ([aviso oficial](https://vercel.com/changelog/updates-to-terms-of-service-march-2026)).

### 1.4 Que no puedan cobrarte
En cada sitio tiene que salir el plan gratuito y **ninguna tarjeta ni forma de pago**. No pulses ningún botón de mejorar el plan.
- [ ] Vercel: **Team Settings → Billing** (plan *Hobby*).
- [ ] Supabase: tu organización → **Billing** (plan *Free*).
- [ ] GitHub: tu foto → **Settings → Billing and licensing → Payment information**.

## Parte 2. Pruebas con una cuenta temporal
Todo esto se hace con una cuenta inventada. **Tus dos cuentas no se tocan.**

Prepara:
1. [ ] Supabase → proyecto `gympro` → **Authentication → Users → Add user → Create new user**. Correo `prueba@example.com`, una contraseña de 12 caracteres o más y marca **Auto Confirm User**.
2. [ ] En el PC, abre la aplicación (`npm run dev` en la carpeta del proyecto).
3. [ ] Abre una **ventana de incógnito** (`Ctrl` + `Shift` + `N`), entra en `localhost:3000` con la cuenta de prueba y no la cierres hasta terminar.

### 2.1 Cambiar la contraseña
Primero mira en Supabase → **Authentication → Sign In / Providers → Email** que **Require current password when updating** esté activado.

| Haz esto | Tiene que pasar | OK |
|---|---|---|
| **Perfil → Cambiar contraseña** con la contraseña actual mal | «La contraseña actual no es correcta.» | [ ] |
| Repite con la actual bien y una nueva | «Contraseña actualizada.» | [ ] |
| Cierra sesión y entra con la nueva | Entra | [ ] |

### 2.2 Importar desde archivo
Los dos archivos están en `Documentos\APP\GYMPRO\docs\ejemplos`.

| Haz esto | Tiene que pasar | OK |
|---|---|---|
| **Rutinas → Importar rutina desde IA → O elige un archivo JSON o CSV** → `rutina-ejemplo.json` | 2 días, 6 ejercicios, 5 reconocidos, 1 por confirmar | [ ] |
| En «Press en landmine» pulsa **Crear ejercicio propio** y **Guardar rutina** | «Rutina guardada» | [ ] |
| Repite con `rutina-ejemplo.csv`. Marca que quieres otra rutina con el mismo nombre | «Rutina guardada», sin pedirte otra vez crear el ejercicio | [ ] |

### 2.3 Pesos anteriores
| Haz esto | Tiene que pasar | OK |
|---|---|---|
| **Entrenar** → una rutina importada → Día 1. En press de banca apunta 40 kg × 8, marca la serie y **Finalizar entrenamiento** | Sale el resumen | [ ] |
| Empieza el Día 1 de la **otra** rutina importada | En press de banca, columna «Anterior»: 40 × 8 | [ ] |

### 2.4 Eliminar la cuenta (déjalo para el final)
Con el entrenamiento del paso anterior todavía abierto y una serie apuntada:

| Haz esto | Tiene que pasar | OK |
|---|---|---|
| **Perfil → Eliminar cuenta** con la contraseña **mal** | Da error y la cuenta sigue | [ ] |
| Abre `localhost:3000/sin-conexion` | El entrenamiento sigue ahí | [ ] |
| Repite con la contraseña bien | «Tu cuenta y tus datos se han eliminado.», sin avisos en rojo | [ ] |
| Abre `localhost:3000/sin-conexion` | «No hay ningún entrenamiento abierto guardado en este dispositivo» | [ ] |
| Mira en Supabase → **Authentication → Users** | Solo quedan vuestras dos cuentas | [ ] |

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
