# Costes y cómo apagar la aplicación

Comprobado el 2026-12-10 en la documentación oficial. Los límites cambian: ante la duda, mira los enlaces.

## Coste actual: 0 €
| Servicio | Plan | Cómo se sabe |
|---|---|---|
| Supabase | Free | Consultado en tu cuenta |
| Vercel | Hobby (gratuito) | Pantallas de la publicación |
| GitHub | Repositorio privado | No consultado el plan |

No se ha contratado ningún dominio ni servicio de pago. **Pendiente de que lo mires tú:** que no haya ninguna tarjeta guardada en Vercel, Supabase ni GitHub (apartado *Billing* de cada uno). Sin tarjeta no pueden cobrarte.

## Límites gratuitos y qué pasa al superarlos
### Supabase ([precios](https://supabase.com/pricing))
| Concepto | Incluido | Uso de GYMPRO |
|---|---|---|
| Base de datos | 500 MB | 12 MB |
| Tráfico de salida | 5 GB al mes (y 5 GB de caché) | Muy bajo |
| Archivos | 1 GB | No se usa |
| Usuarios activos | 50.000 al mes | 2 |
| Funciones *Edge* | 500.000 | No se usan |
| Proyectos activos | 2 | 1 es GYMPRO |
| Copias automáticas | Ninguna | Las haces tú ([copias](copias-de-seguridad.md)) |
| Registros | 1 día | — |

Si te pasas, avisan y, tras un margen, **restringen**: pueden pausar el proyecto, dejarlo en solo lectura o rechazar las peticiones hasta el mes siguiente. Si el disco se llena, la base de datos se detiene. [En el plan gratuito no se cobra](https://supabase.com/docs/guides/platform/cost-control). Un proyecto con poca actividad durante 7 días [puede pausarse](https://supabase.com/docs/guides/platform/free-project-pausing); se reactiva desde el panel (hasta un año).

### Vercel ([plan Hobby](https://vercel.com/docs/plans/hobby))
| Concepto | Incluido al mes |
|---|---|
| Transferencia | 100 GB |
| Peticiones | 1.000.000 |
| Ejecuciones de función | 1.000.000 |
| Tiempo de procesador | 4 horas |
| Memoria | 360 GB-hora |
| Duración máxima de una función | 300 segundos |
| Tamaño máximo de envío o descarga | 4,5 MB |

Si te pasas, esa función queda sin usar hasta 30 días, y Vercel [puede pausar la cuenta](https://vercel.com/docs/limits/fair-use-guidelines). El consumo de dos personas queda muy lejos; puedes verlo en *Usage*.

La descarga de tu historial entero podría superar 4,5 MB tras años de uso: en ese caso, expórtalo por fechas.

## ¿Puede llegar una factura?
- Una **alerta** avisa; un **límite de gasto** corta. Ninguno de los dos planes gratuitos tiene límite de gasto configurable (es de los planes de pago): la protección es que el plan gratuito restringe el servicio en lugar de cobrar.
- Supabase lo dice expresamente. Vercel presenta Hobby como gratuito y solo publica precios por exceso para Pro, pero no he encontrado una frase oficial que diga «nunca se cobra».
- Generaría cargos: pasar a un plan de pago, comprar un dominio o activar un complemento de pago. Nada de eso está activo.

## Protección contra ataques
- Vercel incluye [protección contra DDoS](https://vercel.com/docs/vercel-firewall/ddos-mitigation) y no cuenta el tráfico que bloquea; lo que llegue a servirse antes de detectarlo sí consume cuota.
- Regla propia en Vercel: 10 intentos de acceso por minuto.
- Supabase [limita los intentos de acceso por IP](https://supabase.com/docs/guides/auth/rate-limits) y el registro público está cerrado.
- Cloudflare no hace falta.

## Si ves un consumo raro
Mira *Usage* en Vercel y en Supabase. Por orden, de menos a más drástico. **Nada de esto borra datos.**

1. **Modo ataque** (sigue funcionando para vosotros, con una comprobación del navegador): Vercel → proyecto `gympro` → **Firewall** → menú **⋯** → **Enable Attack Mode**. Elige 1, 6 o 24 horas.
2. **Apagar la web:** Vercel → `gympro` → **Settings → General → Pause Project**, escribe `gympro` y confirma. Para volver: **Resume Project**, en el mismo sitio.
3. **Apagar la base de datos** (a Supabase se puede llamar sin pasar por la web): Supabase → proyecto `gympro` → **Project Settings → General → Pause project**. Para volver: **Resume project**.

Lo que un móvil tenga sin enviar se queda guardado en él. Al volver a encender, abre el entrenamiento y pulsa **Reintentar ahora**.

## Condiciones del plan gratuito de Vercel
- Solo para uso personal, no comercial.
- Según sus [condiciones](https://vercel.com/legal/terms), en Hobby **Vercel puede usar lo que subes para entrenar modelos de IA y compartirlo con terceros**, salvo que lo desactives en los ajustes de tu cuenta. Recomendado: desactivarlo. Las condiciones no aclaran si incluye los datos que escribís en la aplicación.
