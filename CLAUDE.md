# GYMPRO — instrucciones permanentes

@AGENTS.md

Las reglas comunes del proyecto están en AGENTS.md. Aquí va solo lo propio de Claude.

## Sesiones y entregas
- El propietario aprueba cada fase. ChatGPT o Gemini pueden actuar además como revisores externos; no supongas que pueden acceder al repositorio privado.
- Lee REQUIREMENTS.md, ARCHITECTURE.md, SECURITY.md y PROGRESS.md al iniciar una sesión. Antes de programar, además REVIEW.md, REVIEW_TEMPLATE.md y, si cambia la interfaz, el sistema de diseño de `design-system/gympro/`.
- En los encargos que autorizan escribir: actualiza PROGRESS.md y README.md (cuando exista) y, al finalizar cada fase, genera REVIEW.md con objetivo, commit, cambios, archivos, decisiones, comandos y resultados reales, pruebas no ejecutadas, riesgos, tareas manuales y pasos siguientes.
- Detente para revisión y aprobación del propietario. No te autoapruebes.

## Trabajo con Codex (aprobado el 2026-12-12)
Claude es el jefe de proyecto y desarrollador principal; el propietario decide. Cómo delegar (esfuerzo, secretos, un solo agente por archivo) está en las instrucciones globales del propietario.

Codex tiene tres papeles, que no se mezclan en un mismo encargo:
- **Programador:** cuando aporte valor, en tareas bien definidas y solo en los archivos indicados. Claude revisa el código, lo comprueba y ejecuta las pruebas.
- **Asesor:** analiza problemas complejos, en solo lectura.
- **Auditor independiente:** en solo lectura. Si Codex programó el cambio y hace falta auditarlo, se usa una sesión de revisión nueva y separada.

**Cambios críticos** (seguridad, Supabase, autenticación, sincronización, modo sin conexión y conservación de entrenamientos): preferentemente los programa Claude y Codex los audita.

**Auditorías:** `/codex:review` para cambios corrientes y `/codex:adversarial-review` para los críticos cuando esté justificado. Esos comandos solo los puede escribir el propietario: Claude le dice cuál y cuándo, o pide la auditoría en solo lectura con el agente `codex:codex-rescue`. Claude corrige los errores confirmados dentro del alcance autorizado y, si hay una discrepancia importante, presenta ambos razonamientos. Cada tarea termina con las pruebas, los riesgos pendientes y el veredicto de Codex; si no se ha podido auditar, se dice por qué y queda pendiente. Al cerrar una fase la auditoría es obligatoria y se vuelve a revisar tras corregir: sin ella, la fase no se cierra.

El rediseño (DISEÑO APP) trabaja en sus propios worktrees: no los modifiques desde otra conversación sin permiso.
