# Requerimientos

## Funcionales
| ID | Requerimiento | Criterio de aceptación |
|---|---|---|
| RF1 | Página de inicio | Título, beneficios y botón "Entrar"; correcta en teléfono y computadora |
| RF2 | Ingresar pedido | Caja de texto; el texto se envía sin correcciones |
| RF3 | Extracción con IA | Cliente, líneas, precios, descuento y modo de ITBIS; lista lo que falta |
| RF4 | Borrador editable | Agregar, quitar y corregir líneas; montos se actualizan |
| RF5 | Bloqueo si faltan datos | No se puede confirmar sin cliente, descripción, cantidad, precio y modo de ITBIS |
| RF6 | Confirmar | Calcula, numera (0001, 0002...), guarda y envía |
| RF7 | Aceptada | Guarda y muestra el código de confirmación |
| RF8 | Rechazada | Muestra el motivo; permite corregir y reenviar con el mismo número |
| RF9 | Sin respuesta | Botón "Reintentar" con la misma factura |
| RF10 | Posible duplicado | Avisa y exige confirmación explícita |
| RF11 | Historial | Lista con número, cliente, total y estado; abrir una factura |
| RF12 | Simulador visible | Selector: automático, aceptar, rechazar, sin respuesta la primera vez |

## No funcionales
- Usable desde 360 px de ancho, sin desplazamiento horizontal.
- Estados de carga y errores comprensibles; botones deshabilitados mientras se procesa.
- Si la IA falla o tarda, se conserva el texto y se puede llenar el borrador a mano.
- Accesibilidad básica: etiquetas, foco visible, contraste.

## Fuera de alcance
Login, PDF, varios usuarios, catálogo, clientes guardados, conexión real con la DGII.
