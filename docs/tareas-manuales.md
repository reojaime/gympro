# Lo que tienes que hacer tú

Hazlo en orden, de una cosa en una cosa. **No envíes contraseñas, códigos ni claves a nadie, tampoco a un chat.** Si algo no sale como pone aquí, apunta qué ves y para.

| Parte | Qué | Cuándo | Tiempo |
|---|---|---|---|
| 1 | Asegurar tus cuentas y servicios | **Hecha** | — |
| 2 | Pruebas con una cuenta temporal | **Hecha** | — |
| 3 | Pruebas en un Supabase temporal | **Hecha** | — |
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

## Parte 3. Pruebas en un Supabase temporal (hechas el 2026-12-10)
- [x] Reconstruir todo desde una copia y entrar en la aplicación.
- [x] Ver el aviso «He dejado de reintentarlo» y guardar al reintentar.
- [x] Borrar el archivo sin cifrar y el proyecto temporal.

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
