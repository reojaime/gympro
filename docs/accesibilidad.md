# Accesibilidad

Revisado el 2026-12-10 (etapa 6.6), tomando como referencia WCAG 2.2 nivel AA.

## Cómo se revisó
- **axe-core 4.14.1** en el navegador, en tema oscuro y claro (en el claro, solo contraste), a 375 px y, en las pantallas principales, a 320 px.
- Pantallas: inicio, entrenar, entrenamiento en curso (con datos inventados, desde la pantalla sin conexión), resumen, historial, calendario, récords, evolución de un ejercicio, exportar, rutinas (lista, detalle, añadir y editar ejercicio), ejercicios, nuevo ejercicio, perfil, cambiar contraseña, eliminar cuenta, entrar y recuperar contraseña. No se modificó ningún dato.
- **Teclado:** se dio el foco a cada control y se comprobó que ninguna barra fija lo tapa.
- Lectura del código: avisos para lector de pantalla, gráficos y animaciones.

## Encontrado y corregido

| Problema | Quién lo sufría | Arreglo |
| --- | --- | --- |
| Todas las pantallas se titulaban «GYMPRO». | Lector de pantalla, pestañas del navegador. | Título propio en cada una. |
| Con teclado, la barra inferior tapaba el elemento con el foco (30 de 186 en Ejercicios, 11 de 62 entrenando). | Teclado. | Margen de desplazamiento; ahora ninguno. |
| El botón «Anterior» se anunciaba con un texto distinto del que se ve. | Control por voz. | El nombre empieza por lo que se ve. |
| Los días de otros meses del calendario casi no se leían (contraste 1,9 a 2,2). | Poca vista. | Mismo gris que el resto, en letra más pequeña. |
| El final del descanso podía no anunciarse. | Lector de pantalla. | Aviso «Descanso terminado». |
| Al pulsar «Finalizar» o «Cancelar», el foco se perdía. | Teclado y lector. | El foco va a «Seguir entrenando». |
| Algunos enlaces medían menos de 24 px de alto. | Pantalla táctil. | Más altos. |
| El foco de los campos no se veía en el alto contraste de Windows. | Poca vista. | Contorno visible en ese modo. |
| Los parpadeos y giros ignoraban «reducir movimiento». | Sensibilidad al movimiento. | Se desactivan. |

Además, el resumen del entrenamiento, la ficha del ejercicio y la pantalla de récords explican ahora cada récord con las mismas palabras.

Lo que ya estaba bien: contraste del resto, etiquetas de los formularios, enlace «Saltar al contenido», gráficos recorribles con las flechas y con tabla de datos, sin desbordes a 320 px y se puede ampliar con los dedos.

## Pantalla de importar rutinas (2026-12-10)
axe-core 4.14.1 sin fallos a 375 y 1280 px, en tema oscuro y claro, incluida la vista previa con el formulario de ejercicio nuevo abierto. Con teclado, ninguno de los 55 controles queda tapado, sin nombre o con menos de 24 px de alto.

## No comprobado
- Con un lector de pantalla real (NVDA, TalkBack o VoiceOver).
- En un móvil de verdad (etapa 6.8).
- Lighthouse: no está instalado; su apartado de accesibilidad usa las reglas de axe.
- Editar un ejercicio propio (usa el mismo formulario que «Nuevo ejercicio»), el enlace de recuperación por correo (desactivado) y los avisos de conflicto de sincronización.

Un analizador automático solo detecta una parte de los problemas: pasar axe no certifica el cumplimiento.

## Obligaciones en España y la Unión Europea
Resumen informativo, **no es asesoramiento legal**. Fuente: [Ley 11/2023](https://www.boe.es/buscar/act.php?id=BOE-A-2023-11022), que traspone la Directiva (UE) 2019/882 (Ley Europea de Accesibilidad).

- **Hoy** (uso privado de dos personas, gratis, sin contratos): a mi entender, la ley no se aplica.
- **Si se vende** (por ejemplo, una suscripción contratada desde la web o la aplicación), contaría previsiblemente como «servicio de comercio electrónico» (art. 2.2). Esa parte de la ley se aplica desde el 28 de junio de 2025.
- **Exención de microempresas** (art. 3.3): las que prestan servicios no están obligadas a cumplir los requisitos. Microempresa: menos de 10 personas y hasta 2 millones de euros de facturación anual o de balance.
- **Si no se es microempresa:** hay que cumplir los requisitos del anexo I y explicar en las condiciones del servicio cómo se cumplen (art. 13). La referencia técnica habitual es la norma EN 301 549, basada en WCAG nivel AA; conviene confirmar qué versión está vigente en ese momento.

Antes de cobrar por GYMPRO, que lo confirme un profesional.
