import { createHash } from "node:crypto";
import type { InvoiceLineInput, ItbisMode } from "./invoice";

/**
 * Normaliza texto para comparación: trim, minúsculas, sin tildes y espacios colapsados.
 */
export function normalizeText(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ");
}

/**
 * Construye una huella SHA-256 determinista para detectar facturas duplicadas.
 */
export function buildInvoiceFingerprint(input: {
  clientName: string;
  lines: InvoiceLineInput[];
  discountBp: number;
  itbisMode: ItbisMode;
}): string {
  const normalizedLines = input.lines
    .map((line) => ({
      description: normalizeText(line.description),
      quantity: line.quantity.toFixed(2),
      unitPriceCents: line.unitPriceCents,
    }))
    .sort((a, b) => {
      if (a.description !== b.description) {
        return a.description.localeCompare(b.description);
      }
      if (a.quantity !== b.quantity) {
        return a.quantity.localeCompare(b.quantity);
      }
      return a.unitPriceCents - b.unitPriceCents;
    });

  const payload = JSON.stringify({
    clientName: normalizeText(input.clientName),
    lines: normalizedLines,
    discountBp: input.discountBp,
    itbisMode: input.itbisMode,
  });

  return createHash("sha256").update(payload).digest("hex");
}
