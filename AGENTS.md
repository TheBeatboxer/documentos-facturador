# Reglas para la IA (leer antes de cada tarea)

## Proyecto
App web que convierte un pedido escrito como por WhatsApp en una factura revisada, numerada, guardada y enviada a un servicio externo SIMULADO. Es una prueba técnica de 4 a 5 horas: algo pequeño, que funcione y que se pueda explicar.

## Antes de escribir código
1. Lee `docs/01` a `docs/04`, `docs/08-decisiones.md` y la fase actual en `docs/05-prompts.md`.
2. Di en 3 a 6 líneas qué vas a hacer y qué archivos tocarás.
3. Si algo es ambiguo o contradice los documentos, pregunta. No inventes.

## Stack (no cambiar sin permiso)
Next.js (App Router), TypeScript estricto, Tailwind CSS, PostgreSQL con `pg` y SQL parametrizado, Zod, Vitest.

## Reglas obligatorias
- Dinero SIEMPRE en centavos enteros. Nunca sumar decimales flotantes.
- La IA de la app solo EXTRAE datos. Cálculos, numeración y estados los decide el código.
- Toda entrada (usuario y respuesta de la IA) se valida con Zod en el servidor.
- El servidor recalcula los montos; ignora totales que lleguen del navegador.
- Reintentar nunca crea otra factura ni otro número.
- Prohibido programar respuestas específicas para los pedidos del set (nombres o textos fijos).
- Sin claves ni datos reales en el repositorio. Secretos en `.env.local`; mantener `.env.example`.
- No agregar librerías, autenticación ni funciones no pedidas.
- Interfaz y mensajes en español; moneda con formato `RD$1,234.56`.

## Forma de trabajar
- Una fase a la vez. Al terminar: ejecuta `npm run typecheck`, `npm test` y `npm run build`, muestra el resultado real y detente.
- No digas que algo funciona si no lo ejecutaste.
- No cambies ni borres pruebas para que pasen.
- Propón el mensaje de commit; commits pequeños.
