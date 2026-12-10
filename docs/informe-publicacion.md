# GYMPRO: informe de publicación

2026-12-10. Publicada con el visto bueno de la revisión independiente y la autorización del propietario.

## Despliegue
| | |
|---|---|
| Dirección | https://gympro-livid.vercel.app |
| Versión | `cf90e7b`, rama `main`, estado *Ready*, región Fráncfort |
| Desde ahora | Cada `push` a `main` publica. Las demás ramas se cancelan |
| Volver atrás | Vercel → **Deployments** → en la publicada, **⋯ → Instant Rollback** (vuelve a `9989595`) |
| Coste | Planes gratuitos (Vercel Hobby, Supabase Free), sin forma de pago guardada |

## Comprobado
| Comprobación | Resultado |
|---|---|
| Copia de seguridad antes de publicar | Correcta y con la restauración verificada |
| Git | Sin secretos ni archivos sensibles |
| Pruebas | 458 de 458, compilación correcta, `npm audit` 0 |
| `fase-7` subida a GitHub | Vercel la canceló (*Canceled by Ignored Build Step*) |
| Sin iniciar sesión | Las páginas privadas llevan al acceso; `.env.local` y `package.json` no se sirven; cabeceras de seguridad presentes |
| Datos antes y después de publicar | Iguales: 2 cuentas, 3 rutinas, 2 entrenamientos, 15 series; todas las tablas con RLS |
| Cuenta del propietario | Historial, rutinas, rutina de Gemini y vista previa de importación correctos (confirmado por él) |
| Guardar una rutina importada en la web publicada | Funciona: verificado en la base de datos |

## No comprobado
- **Prueba sin Internet de 12 pasos en los móviles: no se ha hecho.** El propietario decidió confiar en que funciona. Algunos pasos se contestaron como superados en la conversación, pero no se ejecutaron: la base de datos no recibió ningún entrenamiento. Antes de esta versión sí se había probado sin conexión en un iPhone (etapa 6.8).
- **Acceso de la segunda cuenta:** se dio por bueno en la conversación, pero la base de datos no registra ninguna sesión suya después de publicar.
- Opcionales: lector de pantalla, Lighthouse y navegador sin Web Locks.

## Limitaciones conocidas
- Con la pantalla apagada, el aviso del descanso puede no sonar.
- Las copias de seguridad son manuales ([cómo se hacen](copias-de-seguridad.md)).
- Las contraseñas olvidadas se reponen a mano ([README](../README.md#recuperar-una-contraseña-administrador)).
- Los planes gratuitos tienen límites ([costes y parada](costes-y-parada.md)).

## Pendiente del propietario
- Borrar la rutina `PRUEBA`.
- La primera vez que entre la segunda cuenta, comprobar que solo ve lo suyo.
- La primera vez que entrenéis sin cobertura, comprobar que al volver Internet está todo.
- `npm run copia` una vez por semana.
