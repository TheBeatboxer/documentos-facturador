# Lista de entrega
Sábado 2 de enero de 2027, antes de las 12:00 del mediodía. Meta: enviar el viernes por la noche.

## La app
- [ ] Página de inicio con título, beneficios y botón; bien en teléfono y computadora
- [ ] Pedido → borrador con IA → revisar y corregir → confirmar
- [ ] Bloqueo si faltan datos obligatorios (cliente, descripción, cantidad, precio, modo de ITBIS) y validaciones `> 0` / descuento `0..100`
- [ ] ITBIS 18 % (`más` e `incluido`), descuento sobre bruto, cálculo en centavos enteros, número consecutivo, guardado en base de datos y envío al simulador
- [ ] Aceptada guarda el código y queda inmutable; rechazada muestra motivo, permite corregir y reenviar con mismo número; sin respuesta permite solo reintentar sin duplicar
- [ ] Aviso de posible duplicado con confirmación explícita
- [ ] Historial `/facturas` con lista (número, cliente, total, estado) y detalle de factura
- [ ] Selector visible del simulador (`automático`, `aceptar`, `rechazar`, `sin respuesta la primera vez`)
- [ ] Resiliencia si la IA falla o tarda (conserva texto y permite llenar a mano), botones deshabilitados mientras procesa y accesibilidad básica
- [ ] Un caso propio que hacía fallar la app, resuelto

## Entregables
- [ ] Excel: casos en orden, pedidos copiados tal cual, celdas amarillas (7 y 8 opcionales)
- [ ] GitHub público, sin claves ni datos reales
- [ ] Programa publicado (o explicación de por qué no)
- [ ] README con pasos e instrucciones principales a la IA
- [ ] Video de 5 a 8 min en YouTube, «No listado», con pantalla y voz

## Guion del video
| Tiempo | Contenido |
|---|---|
| 0:00 | Presentación breve |
| 0:20 | Página de inicio en teléfono y computadora |
| 1:15 | Casos 2, 3, 5 y 6 |
| 3:30 | Caso propio: el fallo y la solución |
| 4:30 | Una parte del código, con mis palabras |
| 5:45 | Un error de la IA: cómo lo noté y corregí |
| 6:45 | Qué mejoraría con una semana más (terminar antes de 8:00) |

## Correo
- Para: las dos direcciones indicadas en el PDF de la prueba
- Asunto: Prueba técnica Full Stack - Efer Tello
- Contenido: los tres enlaces y el Excel adjunto
