# Decisiones propias
La prueba no define estos puntos. Son criterio nuestro; si se cambia uno, actualizar también docs/04 y docs/06.

| # | Decisión | Motivo |
|---|---|---|
| D1 | El subtotal es la base con el descuento ya aplicado | El ITBIS se calcula sobre esa base y subtotal + ITBIS = total |
| D2 | Ante un posible duplicado (caso 8) se avisa y en el set no se confirma | Evita cobrar dos veces; la persona puede confirmar si es un pedido nuevo |
| D3 | El número se asigna al confirmar y se conserva al corregir o reintentar | Evita duplicados y saltos |
| D4 | Sin respuesta: solo reintentar, sin editar | El servicio pudo haber recibido la factura |
| D5 | El simulador tiene un selector visible | Permite demostrar los tres resultados |
| D6 | Stack Vercel + PostgreSQL en Neon (`pg`); fuera NestJS, Go, Docker y n8n | Cubre exactamente lo pedido en el puesto y acelera despliegue desde Fase 1 |
| D7 | IA con `AI_PROVIDER=gemini`, `AI_MODEL=gemini-3.1-flash-lite` (`@google/genai`) y modo `mock` | Modelo ligero vigente con SDK oficial, manteniendo pruebas locales deterministas |
| D8 | El simulador deriva intentos y códigos desde PostgreSQL (`attempts`/`invoices`) | Evita pérdida de estado en memoria en entornos serverless como Vercel |
| D9 | Transacción de confirmación: `FOR UPDATE` → `idempotency_key` → `fingerprint` (`ROLLBACK` + `409`) → insertar; corrección con `WHERE id=$1 AND status='rejected'` | Garantiza idempotencia sin consumir números en duplicados y protege facturas aceptadas |
| D10 | Enums canónicos sin tildes (`mas`/`incluido`, `sim_mode`), `null` → `""` en borrador y conversión `discountPercent` → `discount_bp` en servidor | Evita desajustes entre salida de IA, Zod, UI y dominio en centavos |
| D11 | Huella normalizada en `duplicate.ts` y lista cerrada de frases genéricas (incluyendo `"servicio por hora"`) en `simulator.ts` | Hace predecibles la detección de duplicados y el rechazo automático |
