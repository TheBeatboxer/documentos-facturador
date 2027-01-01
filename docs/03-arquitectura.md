# Arquitectura

```mermaid
flowchart LR
  U[Navegador] --> API[Rutas API de Next.js]
  API --> IA[Extractor IA]
  API --> DOM[Dominio: cálculos y estados]
  DOM --> DB[(PostgreSQL)]
  DOM --> SIM[Simulador externo]
```

## Carpetas
```
src/app/            page.tsx (inicio), facturar/, facturas/, api/
src/domain/         money.ts, invoice.ts, duplicate.ts  (funciones puras)
src/ai/             extractor.ts (interfaz), provider.ts, mock.ts, prompt.ts, schema.ts
src/external/       simulator.ts
src/db/             client.ts, invoices.ts, schema.sql
src/components/
tests/
```

## Datos (`schema.sql`)
- `counters(name text pk, value int)`
- `invoices(id uuid pk, number int unique, idempotency_key uuid unique, client_name text, itbis_mode text, discount_bp int, subtotal_cents bigint, discount_cents bigint, itbis_cents bigint, total_cents bigint, status text, confirmation_code text, rejection_reason text, sim_mode text, fingerprint text, created_at timestamptz, updated_at timestamptz)`
- `invoice_lines(id, invoice_id fk, description text, quantity numeric(12,2), unit_price_cents bigint)`
- `attempts(id, invoice_id fk, result text, detail text, created_at)`

`status`: `sending | accepted | rejected | no_response` (con CHECK). `schema.sql` inserta el contador inicial en `0` (`ON CONFLICT DO NOTHING`) y `db:reset` lo reinicia a `0` junto con las tablas. El borrador vive en el navegador y no consume número.

## API
| Ruta | Uso |
|---|---|
| POST /api/extract | texto → borrador + faltantes + advertencias |
| POST /api/invoices | confirmar (con `idempotencyKey`) y enviar |
| PUT /api/invoices/:id | corregir una rechazada y reenviar |
| POST /api/invoices/:id/retry | reintentar sin respuesta |
| GET /api/invoices, /:id | historial y detalle |

## Confirmar sin duplicar
1. En una sola transacción y en este orden:
   - Bloquear la fila del contador (`SELECT ... FOR UPDATE`).
   - Si ya existe `idempotency_key`, devolver esa factura (`COMMIT`).
   - Si la huella (`fingerprint`) ya existe y no viene `confirmDuplicate: true`, hacer `ROLLBACK` y responder `409`.
   - Incrementar contador, insertar factura y líneas, `COMMIT`.
2. Enviar al simulador FUERA de la transacción (en `try/catch` para pasar a `no_response` ante error o timeout) y guardar el resultado en `invoices` y `attempts`.

Corregir (`PUT /api/invoices/:id`): en una transacción, `UPDATE ... WHERE id=$1 AND status='rejected'` actualizando líneas, totales, huella, `sim_mode` (acepta un nuevo `simMode`) y `status='sending'`. Si no actualiza fila, rechazar (una factura `accepted` es inmutable y una `no_response` solo admite reintento). Luego enviar al simulador fuera de la transacción.

Reintentar: `UPDATE ... SET status='sending' WHERE id=$1 AND (status='no_response' OR (status='sending' AND updated_at < now() - interval '30 seconds')) RETURNING *`. Si no devuelve fila, no se envía.

## Simulador
`send(invoice, mode)` con límite de espera controlado de 3 s. Deriva intentos previos y códigos de confirmación desde PostgreSQL (`attempts` e `invoices`), nunca desde memoria.
- Es idempotente por número: si la factura ya tiene `confirmation_code`, devuelve el mismo código sin reenviar.
- `automatico`: rechaza con «Falta describir el servicio» si una descripción normalizada (sin números, signos ni mayúsculas) está vacía o coincide con frases genéricas (`"servicio"`, `"servicios"`, `"hora de servicio"`, `"horas de servicio"`, `"servicio por hora"`, `"de servicio"`); en otro caso acepta.
- `aceptar`, `rechazar`: fuerzan el resultado.
- `sin_respuesta_primera`: si no existen intentos previos en `attempts` para esa factura, no responde; los siguientes aplican `automatico`.

## Enums y conversión de entrada
- Valores canónicos sin tildes en API y BD: `itbis_mode` (`mas | incluido`) y `sim_mode` (`automatico | aceptar | rechazar | sin_respuesta_primera`).
- La API recibe `discountPercent` (`0..100`) y el servidor lo convierte explícitamente a `discount_bp` (`Math.round(discountPercent * 100)`).

## Stack y variables de entorno
Next.js (App Router), TypeScript estricto, Tailwind CSS, PostgreSQL en Neon con `pg`, Zod, Vitest, desplegado en Vercel.
Variables: `DATABASE_URL` (Neon), `AI_PROVIDER` (`mock` o `gemini`), `AI_API_KEY`, `AI_MODEL` (`gemini-3.1-flash-lite` usando el SDK oficial `@google/genai`).
