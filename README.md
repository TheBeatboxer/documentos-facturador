# Facturador desde un mensaje (demostración)
Convierte un pedido escrito como por WhatsApp en una factura. El servicio externo es simulado; no se conecta a la DGII.

Demo: [pendiente]  ·  Video: [pendiente]

## Ejecutar
Requisitos: Node.js LTS y PostgreSQL.
```bash
npm install
cp .env.example .env.local   # completar variables
npm run db:init
npm run dev
```
Pruebas: `npm test`. Sin clave de IA: `AI_PROVIDER=mock`.

## Decisiones
Ver `docs/03-arquitectura.md` y `docs/04-reglas-de-negocio.md`.

## Instrucciones principales a la IA
- La IA de la app solo extrae datos; el código calcula, numera y cambia estados.
- Dinero en centavos enteros y validación en el servidor.
- Reintentar no crea otra factura ni otro número.
- Sin respuestas fijas para el set de pruebas, sin claves en el repositorio.
- Una fase a la vez, con pruebas ejecutadas de verdad.

Detalle en `AGENTS.md` y `docs/05-prompts.md`. Errores detectados: `docs/07-bitacora-ia.md`.

## Limitaciones
Sin usuarios ni login; no usar datos reales. [Completar con lo que faltó]
