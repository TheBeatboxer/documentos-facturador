import type { Extractor } from "./extractor";
import {
  aiRawOutputSchema,
  normalizeAiOutput,
  type ExtractionResult,
} from "./schema";

/**
 * Extractor simulado genérico para desarrollo y pruebas sin clave de IA.
 * No contiene respuestas fijas para pedidos específicos.
 */
export class MockExtractor implements Extractor {
  async extract(text: string): Promise<ExtractionResult> {
    const lower = text
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");

    const modoItbis = lower.includes("incluido")
      ? "incluido"
      : lower.includes("itbis")
        ? "mas"
        : null;

    const discountMatch = lower.match(/(\d+(?:\.\d+)?)\s*%/);
    const descuentoPorcentaje = discountMatch ? Number(discountMatch[1]) : 0;

    const amountMatch = text.match(/RD\$\s*([\d,]+(?:\.\d{1,2})?)/i);
    const parsedAmount = amountMatch
      ? Number(amountMatch[1].replace(/,/g, ""))
      : null;

    const esPedido =
      parsedAmount !== null ||
      lower.includes("factura") ||
      lower.includes("cobr") ||
      lower.includes("pedido");

    if (!esPedido) {
      const raw = aiRawOutputSchema.parse({
        esPedido: false,
        cliente: null,
        lineas: [],
        descuentoPorcentaje: null,
        modoItbis: null,
        faltantes: ["No se identificó un pedido facturable en el mensaje."],
        advertencias: [],
      });
      return normalizeAiOutput(raw);
    }

    const faltantes: string[] = [];
    if (!modoItbis) {
      faltantes.push("Falta indicar si el ITBIS es más o incluido.");
    }
    if (parsedAmount === null) {
      faltantes.push("Falta indicar el monto o precio unitario.");
    }

    const raw = aiRawOutputSchema.parse({
      esPedido: true,
      cliente: null,
      lineas: [
        {
          descripcion: null,
          cantidad: 1,
          precioUnitario: parsedAmount,
        },
      ],
      descuentoPorcentaje,
      modoItbis,
      faltantes: [
        "Falta confirmar el nombre del cliente.",
        "Falta describir el producto o servicio.",
        ...faltantes,
      ],
      advertencias: [],
    });

    return normalizeAiOutput(raw);
  }
}
