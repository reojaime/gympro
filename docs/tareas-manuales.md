# Lo que tienes que hacer tú

Por orden de importancia. **No envíes contraseñas, códigos ni claves a nadie, tampoco a un chat.**

## 1. Verificación en dos pasos (10 minutos)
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

## 2. Que no puedan cobrarte (5 minutos)
- [ ] En el apartado **Billing** de Vercel, Supabase y GitHub, comprueba que no hay ninguna tarjeta guardada.
- [ ] En los ajustes de tu cuenta de Vercel, busca la opción sobre usar tus datos para entrenar modelos de IA y **desactívala**.

## 3. Copia de seguridad (cada semana)
- [ ] `npm run copia` ([instrucciones](copias-de-seguridad.md)).
- [ ] Sube el archivo `.copia` a Google Drive o cópialo a un USB.

## 4. Probar la importación con Gemini
La función ya está activada, pero la pantalla aún no está publicada: se prueba en tu PC. Abre una terminal en la carpeta del proyecto, ejecuta esto y entra en http://localhost:3000

```powershell
npm run dev
```

La rutina que guardes se queda en tu cuenta de verdad.

**Hecho el 2026-12-10** (pasos 2 a 5). Falta el paso 6, la próxima vez que entrenes.

1. [ ] En GYMPRO: **Historial → Exportar → JSON**. Se descarga tu historial (este paso es opcional).
2. [x] **Rutinas → Importar rutina desde IA → Copiar prompt para Gemini**.
3. [x] En Gemini, pega el prompt, cambia lo que está entre [corchetes], adjunta el historial y envíalo. Recuerda que esos datos los recibe Google.
4. [x] Copia la respuesta entera, pégala en GYMPRO y pulsa **Revisar rutina**.
5. [x] Resuelve los ejercicios marcados «Por confirmar» y pulsa **Guardar rutina**.
6. [ ] Abre la rutina, empieza a entrenar y comprueba que en un ejercicio que ya habías hecho aparece tu peso anterior.

## 5. Prueba en el móvil sin Internet
Repítela en los dos móviles. Usa una rutina de prueba.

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
