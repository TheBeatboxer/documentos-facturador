export type ItbisMode = "mas" | "incluido";

export interface InvoiceLineInput {
  description: string;
  quantity: number;
  unitPriceCents: number;
}

export interface InvoiceCalculationInput {
  lines: InvoiceLineInput[];
  discountBp: number;
  itbisMode: ItbisMode;
}

export interface InvoiceTotals {
  grossCents: number;
  discountCents: number;
  netCents: number;
  subtotalCents: number;
  itbisCents: number;
  totalCents: number;
}

/**
 * Calcula el total de una línea en centavos enteros redondeado al más cercano.
 */
export function calculateLineCents(
  quantity: number,
  unitPriceCents: number
): number {
  if (!Number.isFinite(quantity) || quantity <= 0) {
    throw new Error("La cantidad debe ser mayor que 0.");
  }
  if (!Number.isInteger(unitPriceCents) || unitPriceCents <= 0) {
    throw new Error("El precio unitario en centavos debe ser un entero mayor que 0.");
  }
  return Math.round(quantity * unitPriceCents);
}

/**
 * Calcula bruto, descuento, base imponible (subtotal), ITBIS (18 %) y total en centavos enteros.
 */
export function calculateInvoiceTotals(
  input: InvoiceCalculationInput
): InvoiceTotals {
  if (input.lines.length === 0) {
    throw new Error("La factura debe tener al menos una línea.");
  }
  if (
    !Number.isInteger(input.discountBp) ||
    input.discountBp < 0 ||
    input.discountBp > 10000
  ) {
    throw new Error("El descuento en puntos base debe estar entre 0 y 10000.");
  }
  if (input.itbisMode !== "mas" && input.itbisMode !== "incluido") {
    throw new Error("Modo de ITBIS inválido.");
  }

  let grossCents = 0;
  for (const line of input.lines) {
    grossCents += calculateLineCents(line.quantity, line.unitPriceCents);
  }

  const discountCents = Math.round((grossCents * input.discountBp) / 10000);
  const netCents = grossCents - discountCents;

  if (input.itbisMode === "mas") {
    const subtotalCents = netCents;
    const itbisCents = Math.round((subtotalCents * 18) / 100);
    const totalCents = subtotalCents + itbisCents;
    return {
      grossCents,
      discountCents,
      netCents,
      subtotalCents,
      itbisCents,
      totalCents,
    };
  }

  const totalCents = netCents;
  const subtotalCents = Math.round((totalCents * 100) / 118);
  const itbisCents = totalCents - subtotalCents;
  return {
    grossCents,
    discountCents,
    netCents,
    subtotalCents,
    itbisCents,
    totalCents,
  };
}
