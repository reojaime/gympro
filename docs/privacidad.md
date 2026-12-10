# Privacidad y preparación legal

Revisado el 2026-12-10 (etapa 6.7). Resumen informativo, **no es asesoramiento legal**.

Borradores: [política de privacidad](borrador-politica-de-privacidad.md) · [condiciones de uso](borrador-condiciones-de-uso.md).

## Situación hoy
Dos personas, uso privado, gratis. El Reglamento General de Protección de Datos (RGPD) [no se aplica a actividades exclusivamente personales o domésticas](https://www.boe.es/buscar/doc.php?id=DOUE-L-2016-80807) (art. 2.2.c). A mi entender, **no tienes que publicar nada ni hacer ningún trámite**. Cambia en cuanto entre alguien de fuera de tu casa o cobres.

## Qué datos hay y dónde

| Datos | Dónde | Cuánto duran |
| --- | --- | --- |
| Correo, contraseña cifrada y sesiones | Supabase (Fráncfort) | Hasta eliminar la cuenta |
| Nombre, rutinas, ejercicios, favoritos, entrenamientos, series y notas | Supabase (Fráncfort) | Hasta que se borran |
| Copias de seguridad cifradas (incluyen correos, no contraseñas) | Tu PC y donde guardes la segunda copia | Propuesta: 12 meses como máximo |
| Cookie de sesión y entrenamiento abierto | El móvil o PC de cada persona | Hasta cerrar sesión (el entrenamiento, también al terminarlo) |
| Cookies de tema y zona horaria | El móvil o PC de cada persona | 1 año |
| Cambios aún sin enviar | El móvil o PC de cada persona | Hasta que se envían. No se borran al cerrar sesión. Al eliminar la cuenta se borran en el dispositivo usado; en otros se quedan hasta borrar los datos del navegador |
| Registros técnicos | Supabase (1 día en el plan gratuito) y Vercel (1 hora en el plan gratuito) | Plazo visible en el panel; el proveedor puede conservar algo más |

No hay publicidad, analítica ni servicios de terceros dentro de la aplicación. El código en GitHub no contiene datos de usuarios.

## Exportar y borrar
- **Exportar:** el historial de entrenamientos, en CSV o JSON. **No incluye** rutinas, ejercicios propios, favoritos ni perfil.
- **Borrar:** *Perfil → Eliminar cuenta* borra la cuenta y todos sus datos en Supabase, sin tocar la otra. Probado allí con cuentas temporales; con una real no, porque no se puede deshacer.
- El plan gratuito de Vercel permite usar lo que subes para entrenar IA salvo que se desactive ([detalle](costes-y-parada.md#condiciones-del-plan-gratuito-de-vercel)).
- Las copias antiguas conservan lo borrado hasta 12 meses (cuando se borra la última copia que lo contiene, siguiendo la norma de [copias](copias-de-seguridad.md)). Si restauras una, vuelve a borrar lo que se hubiera eliminado a propósito.

## Proveedores y sus responsabilidades
Ellos guardan los datos y protegen sus servidores. Tú respondes de qué se guarda, quién entra y de tener copias.

| | Supabase | Vercel (aún sin usar) |
| --- | --- | --- |
| Región | Fráncfort. La base de datos se queda ahí; datos técnicos y de soporte pueden salir. | Por defecto **Washington (EE. UU.)**: hay que cambiarla a Fráncfort al publicar. |
| Contrato de encargado del tratamiento | [Forma parte de sus condiciones](https://supabase.com/legal/dpa). No aclara si incluye el plan gratuito. | [El contrato menciona solo los planes Pro y Enterprise](https://vercel.com/legal/dpa), aunque sus [condiciones generales](https://vercel.com/legal/terms) lo citan sin distinguir. **Aclararlo antes de abrir al público.** |
| Salida de datos de la UE | Cláusulas contractuales tipo | [Marco de Privacidad UE-EE. UU.](https://vercel.com/legal/privacy-policy) y cláusulas tipo |
| Al borrar el proyecto | Borra los datos en 30 días (registros, hasta un año) | — |
| Uso comercial en plan gratuito | — | [No permitido](https://vercel.com/legal/terms) |
| Subcontratistas | [Lista](https://supabase.com/legal/customer-resources/subprocessor-list) | [Lista](https://security.vercel.com) |

## Si abres el registro o cobras

**Antes de la primera persona de fuera:**
1. Completar y publicar la política de privacidad y las condiciones, enlazadas desde la pantalla de acceso.
2. Mostrar tu nombre, domicilio y correo ([Ley 34/2002](https://www.boe.es/buscar/act.php?id=BOE-A-2002-13758), art. 10).
3. Decidir qué pasa con los datos de salud. Las notas pueden contenerlos y el RGPD exige consentimiento explícito (art. 9).
4. Fijar la edad mínima (en España, [14 años para consentir](https://www.boe.es/buscar/act.php?id=BOE-A-2018-16673), art. 7).
5. Escribir el registro de actividades de tratamiento (art. 30; borrador abajo).
6. Tener un plan para fallos de seguridad: avisar a la AEPD en 72 horas (art. 33).
7. Revisar con un profesional si hace falta evaluación de impacto (art. 35) o delegado de protección de datos (art. 37), y cómo cumplir el bloqueo de datos borrados (art. 32 de la ley española): hoy el borrado es inmediato.

**En la aplicación habría que programar** (nada de esto está hecho):
- Registro con aceptación de las condiciones y enlaces a los textos.
- Exportación completa (rutinas, ejercicios propios, favoritos y perfil).
- Recuperación de contraseña por correo.

**Además, si cobras:**
- Plan Pro de Vercel (de pago).
- Derecho a desistir en [14 días naturales](https://www.boe.es/buscar/act.php?id=BOE-A-2007-20555) (arts. 102 y 104), precio con impuestos y forma de cancelar.
- Alta de la actividad e impuestos: consultarlo con un gestor.
- Accesibilidad: ver [accesibilidad.md](accesibilidad.md).

A mi entender, las cookies actuales no necesitan aviso de consentimiento: son necesarias para el servicio o preferencias que elige la persona (art. 22.2 de la Ley 34/2002). Si algún día se añade analítica o publicidad, sí.

## Borrador del registro de actividades de tratamiento

| Campo | Contenido |
| --- | --- |
| Responsable | [NOMBRE, CONTACTO] |
| Finalidad | Prestar un servicio de registro de entrenamientos |
| Personas | Usuarios de la aplicación |
| Datos | Identificación (correo, nombre), entrenamientos y notas (pueden revelar salud), datos técnicos |
| Destinatarios | Supabase y Vercel, como encargados |
| Fuera del EEE | Posible, con cláusulas contractuales tipo o Marco de Privacidad |
| Plazo | Mientras exista la cuenta; copias, 12 meses como máximo |
| Seguridad | Acceso con contraseña, cada cuenta solo ve lo suyo (RLS), conexión cifrada, copias cifradas |
