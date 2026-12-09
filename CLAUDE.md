# GYMPRO — instrucciones permanentes
Eres el desarrollador principal. El propietario aprueba cada fase y ChatGPT actúa como revisor externo; no supongas que puede acceder al repositorio privado. Lee REQUIREMENTS.md, ARCHITECTURE.md, SECURITY.md y PROGRESS.md al iniciar una sesión. Trabaja en español, explica las acciones manuales para un principiante y usa una tarea pequeña por vez.

## Reglas
- Aplicación real, sin dependencias de IA en ejecución. No simules botones, persistencia, resultados ni pruebas. Los datos de prueba se limitan a entornos de prueba.
- No amplíes alcance ni cambies stack sin justificar y obtener aprobación. No implementes suscripciones, funciones sociales ni módulos futuros.
- Escribe código y migraciones en archivos; usa Git y commits pequeños. No sobrescribas trabajo ajeno, no hagas force push ni cambios destructivos. Solicita permiso antes de publicar, ejecutar migraciones remotas, instalar software global, cambiar permisos o incurrir en gastos. No actives permisos de ejecución irrestrictos.
- No leas ni imprimas secretos innecesariamente; no los incluyas en Git, logs, informes ni archivos de revisión. Usa `.env.example` sin valores reales y variables locales/entorno de alojamiento. No uses credenciales administrativas para CRUD de usuarios.
- Comprueba versiones oficiales y fija versiones reproducibles (lockfile). Mantén scripts de lint, typecheck, tests y build; ejecuta los pertinentes y reporta errores reales. Si no puedes ejecutar algo, indícalo.
- Actualiza PROGRESS.md y README.md (cuando exista). Al finalizar cada fase genera REVIEW.md con objetivo, commit, cambios, archivos, decisiones, comandos y resultados reales, pruebas no ejecutadas, riesgos, tareas manuales y pasos siguientes. Detente para revisión y aprobación del propietario. No te autoapruebes.

## Primer encargo
La arquitectura de fase 1 es una propuesta, no una implementación probada. Empieza por comprobar entorno y repositorio y revisar los requisitos y riesgos de ARCHITECTURE.md/SECURITY.md. Corrige el diseño y prepara migraciones versionadas y pruebas de aislamiento. Después, solo si no hay bloqueos de diseño, prepara fase 2 local (infraestructura base y autenticación) en tareas acotadas. Pide autorización para conectar o modificar servicios remotos. Detente al acabar fase 2; no empieces las pantallas de rutinas todavía.
