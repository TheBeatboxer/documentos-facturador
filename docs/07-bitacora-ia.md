# Bitácora de la IA
Anotar al momento, solo hechos reales. De aquí salen el video y el README.

| Fase | Qué pedí | Qué entregó | Error o duda | Cómo lo noté | Cómo lo corregí |
|---|---|---|---|---|---|
| 0. Revisión del plan | Leer `AGENTS.md` y `docs/`, comparar `09-entrega.md` con `02` y `04`, listar contradicciones y riesgos | Resumen, requisitos omitidos en `09-entrega.md` y 8 riesgos/contradicciones con cambios mínimos | Simulador en memoria incompatible con serverless; orden `idempotency_key` vs `409`; `null` vs `""`; tildes en enums; `discount_bp`; requisitos omitidos en checklist | Revisión cruzada de `docs/02`, `03`, `04`, `05` y `09` antes de escribir código | Se fijó Neon + Vercel, simulador respaldado por PostgreSQL, orden exacto de transacción, normalización en Zod/dominio y se completaron `01`, `03`, `04`, `05`, `08` y `09` | 
| 0. Revisión del plan | Proponer cambios mínimos a los riesgos | Propuso verificar la huella antes de bloquear el contador | Dos confirmaciones simultáneas podrían pasar la verificación | Al revisar la propuesta con ayuda de Claude | Orden: bloqueo, idempotency_key, huella, insertar |
## Mejoras con una semana más
-

