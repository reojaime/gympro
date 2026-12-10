# Plan de la fase 6: dejar GYMPRO lista para publicar

2026-12-10 · **Etapas 6.1, 6.2 y 6.3 hechas**; 6.5 hecha y probada en PC; en la 6.4 falta un ajuste de Supabase ([resultados](../REVIEW.md)); el resto, sin empezar. Requisitos en [REQUIREMENTS.md](../REQUIREMENTS.md).

Se hace por etapas pequeñas; al final de cada una te enseño el resultado y espero tu visto bueno. Sin gastos, cambios en tus servicios ni publicación sin tu autorización. Sin funciones comerciales.

| Etapa | Qué se hace | ¿Cambia algo fuera de tu PC? | Qué tendrás que hacer tú |
|---|---|---|---|
| **6.1 Auditoría** | Seguridad de Supabase (RLS, permisos, funciones, Storage, aislamiento entre las dos cuentas, Security Advisor), secretos, dependencias, planes y costes de Supabase y Vercel, y si Cloudflare aporta algo. Primera versión de la tabla de riesgos. | No. Solo se lee; las pruebas de aislamiento se deshacen solas. | Mirar conmigo la facturación en Supabase y Vercel. |
| **6.2 Copias de seguridad** | Comprobar qué incluye tu plan, preparar una copia económica y **restaurarla** en un entorno de pruebas, nunca sobre tus datos. Procedimiento ante borrado accidental y cuenta perdida. | Puede requerir un entorno de pruebas aparte (te pregunto antes). | Escribir tú la contraseña de la base de datos si hace falta. |
| **6.3 Protecciones** | Corregir lo que salga en 6.1. Política de seguridad del navegador (CSP) completa, límites de intentos y de tamaño, paginación, reintentos limitados y peticiones repetidas. | Posibles migraciones y ajustes de Supabase, cada uno con tu permiso. | Autorizarlos. |
| **6.4 Cuentas** | Correo propio y recuperación de contraseña, pedir la contraseña actual al cambiarla, y **eliminar cuenta** (aún no programado). | Sí: ajustes de Supabase y un servicio de correo. | Activar la verificación en dos pasos en Supabase, GitHub y Vercel. Es posible que haga falta un dominio (de pago); te daré opciones antes. |
| **6.5 Sin Internet** | Abrir y recargar la aplicación sin conexión y recuperar el entrenamiento. Comprobar qué avisos funcionan con la pantalla apagada y documentar sus límites. | No. | Nada. |
| **6.6 Accesibilidad** | Lighthouse y axe, teclado, foco, contraste, tamaño de botones, lector de pantalla y gráficos. Corregir sin rediseñar, incluido el detalle de presentación de los récords señalado en la revisión. Obligaciones en España y la UE. | No. | Nada. |
| **6.7 Privacidad** | Borradores de política de privacidad y condiciones, retención de datos, región, proveedores y obligaciones si se abre al público o se cobra. | No. | Leerlos. Antes de comercializar, que los revise un profesional. |
| **6.8 Prueba en el móvil** | Despliegue de prueba en Vercel, alertas de consumo y pruebas en Android e iPhone: crear rutina en el PC, entrenar en el móvil, cortar la conexión y recuperar. | **Sí: primer despliegue.** No empieza sin tu autorización expresa. | Probar en tu móvil y el de tu pareja. |
| **6.9 Informe final** | Tabla de riesgos (gravedad, probabilidad, medida, coste y estado), separando problemas reales, mejoras preventivas y requisitos para comercializar. | No. | Revisarlo juntos y decidir si se publica. |

## Fuera de esta fase
**Importar rutinas de Gemini u otra IA** es una función nueva y no está incluida. Sigue siendo obligatoria antes de la publicación definitiva: propongo hacerla después de esta fase, con su propia revisión de seguridad.
