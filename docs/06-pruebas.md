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
Entrada:
Qué falló:
Causa:
Corrección:
Prueba agregada:
