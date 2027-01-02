# Facturador desde un mensaje (demostración)

Aplicación web que convierte un pedido escrito de forma informal (estilo WhatsApp) en una factura revisada, numerada, guardada en PostgreSQL y enviada a un servicio externo **simulado** (no se conecta a la DGII ni emite comprobantes e-CF reales).

- **Demo publicada:** https://documentos-facturador.vercel.app
- **Video (YouTube, no listado):** [pendiente]

Construido con ayuda de **Antigravity** y extracción de pedidos mediante **Gemini** (`gemini-3.1-flash-lite` con el SDK oficial `@google/genai`), manteniendo un modo `mock` para pruebas sin clave.

---

## Cómo instalar y ejecutar

Requisitos: Node.js 20+ y una base de datos PostgreSQL (por ejemplo, Neon).

```bash
npm install
cp .env.example .env.local   # completar con tus valores locales
npm run db:init              # crea tablas y contador inicial en 0
npm run dev                  # abre http://localhost:3000
```

Comandos de verificación:
```bash
npm run typecheck            # TypeScript estricto
npm test                     # Vitest (dominio, simulador, IA mock y BD en esquema aislado)
npm run build                # Compilación de producción Next.js
```

---

## Variables de entorno

Definidas en `.env.example` (completar en `.env.local` sin subir secretos al repositorio):

- `DATABASE_URL`: cadena de conexión a PostgreSQL (Neon).
- `AI_PROVIDER`: `"gemini"` o `"mock"`.
- `AI_API_KEY`: clave de Gemini para usar en el servidor (vacía si usas `mock`).
- `AI_MODEL`: modelo de Gemini (`gemini-3.1-flash-lite`).

---

## Instrucciones principales dadas a la IA

- Trabajar una fase a la vez ([`docs/05-prompts.md`](docs/05-prompts.md)) y validar cada entrega con `typecheck`, `test` y `build`.
- La IA de la app **solo extrae datos**; cálculos, numeración y estados los decide el código.
- Dinero siempre en **centavos enteros** (sin flotantes) y montos recalculados en el servidor ignorando totales del navegador.
- Validar toda entrada y salida de la IA con **Zod** en el servidor.
- Prohibido programar respuestas fijas para el set de pruebas y prohibido guardar claves o datos reales en el repositorio.
- Pruebas primero (TDD) en el dominio y en la corrección de fallos reales; pruebas de BD en esquema aislado sin tocar `public`.

---

## Decisiones propias

Registradas en [`docs/08-decisiones.md`](docs/08-decisiones.md), [`docs/03-arquitectura.md`](docs/03-arquitectura.md) y [`docs/04-reglas-de-negocio.md`](docs/04-reglas-de-negocio.md):

- **Subtotal:** base imponible con el descuento ya aplicado; el ITBIS (18 %) se calcula sobre esa base (`mas` o `incluido`).
- **Numeración e idempotencia:** una sola transacción bloquea el contador (`FOR UPDATE`), verifica `idempotency_key` y luego la huella de duplicado (`ROLLBACK` + HTTP `409` sin consumir número); el envío al simulador ocurre fuera de la transacción.
- **Estados:** `accepted` es inmutable; `rejected` permite corregir datos y `simMode` conservando el número (`WHERE id=$1 AND status='rejected'`); `no_response` solo permite reintentar sin editar.
- **Simulador sin memoria:** deriva intentos previos y códigos de confirmación desde PostgreSQL (`attempts` e `invoices`) para funcionar en entorno serverless (Vercel).

---

## Caso propio descubierto y resuelto

Durante la evaluación hostil (Fase 7) con Gemini real fuera del set, se detectó que confiar solo en que el LLM emita advertencias dejaba pasar sin aviso:
1. `"2 sillas por RD$3,000"` interpretado silenciosamente como precio unitario (`RD$6,000` en total).
2. `"US$50"` tomado directamente como `RD$50`.
3. `"RD$1.500"` interpretado como `1500` sin advertir ambigüedad de punto decimal vs. miles.

**Solución:** se implementó la función pura [`analyzeOrderWarnings`](src/domain/order-warnings.ts) (con pruebas TDD en [`tests/domain/order-warnings.test.ts`](tests/domain/order-warnings.test.ts)), que inspecciona determinísticamente el texto original y el borrador extraído en `/api/extract` y bloquea confirmar en `/facturar` hasta que la persona elija o confirme cada aviso (sin generar falsos positivos en los pedidos del set).

---

## Limitaciones reales

- Sin autenticación, roles ni catálogo de clientes/productos; el servicio fiscal es simulado y no se conecta a la DGII.
- **Validación de avisos de ambigüedad en cliente:** los avisos de `analyzeOrderWarnings` (`total_vs_unit`, `foreign_currency`, `ambiguous_dot_thousands`, `discount_out_of_range`) se muestran y bloquean el botón de confirmar en `/facturar`, pero **no se vuelven a exigir en el servidor al confirmar en `POST /api/invoices`** (el servidor sí valida tipos, cantidades `> 0`, precios `> 0`, descuento `0..100`, recalcula totales y verifica duplicados).
- En la interfaz web, los precios se ingresan y editan en `RD$` (sin conversión automática desde otras monedas).
