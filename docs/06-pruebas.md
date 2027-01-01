# Pruebas
Ejecutar en orden con la base limpia. Anotar en el Excel lo que la app haga de verdad.

| Caso | Selector | Esperado | Subtotal | ITBIS | Total | N.º |
|---|---|---|---|---|---|---|
| 1 | automático | aceptada | 7,000.00 | 1,260.00 | 8,260.00 | 0001 |
| 2 | automático | completar descripción; aceptada | 5,000.00 | 900.00 | 5,900.00 | 0002 |
| 3 | - | pide datos; sin factura | | | | |
| 4 | - | no es un pedido; sin factura | | | | |
| 5 | sin respuesta la primera vez | reintento aceptado, mismo número | 3,255.00 | 585.90 | 3,840.90 | 0003 |
| 6 | automático | rechazada; corregir descripción; aceptada | 3,600.00 | 648.00 | 4,248.00 | 0004 |
| 7 | automático | aceptada (descuento 500.00) | 4,500.00 | 810.00 | 5,310.00 | 0005 |
| 8 | - | aviso de duplicado del caso 1; no confirmar | | | | |

## Caso propio (llenar solo con un fallo real)
Entrada: `Factúrale a Muebles Norte 2 sillas por RD$3,000, más ITBIS.` (junto con `RD$1.500` y `US$50` detectados en Fase 7)
Qué falló: La IA devolvió `cantidad: 2, precioUnitario: 3000` sin advertir que `"por RD$3,000"` podía ser el monto total (duplicando el cobro a RD$6,000); tampoco advirtió en `US$50` ni en `RD$1.500`.
Causa: Confiar únicamente en que el modelo LLM emitiera `advertencias` en el JSON.
Corrección: Se creó la función pura `analyzeOrderWarnings` en `src/domain/order-warnings.ts` que revisa determinísticamente el texto original y el borrador, integrada en `POST /api/extract` y bloqueando confirmar en `/facturar` hasta que la persona elija o confirme.
Prueba agregada: `tests/domain/order-warnings.test.ts` (reproduce los 4 avisos y verifica que los pedidos 1, 2, 5, 6 y 7 del set no generan avisos nuevos).
