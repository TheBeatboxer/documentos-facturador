export type OrderWarning =
  | {
      id: string;
      type: "total_vs_unit";
      lineIndex: number;
      quantity: number;
      amount: number;
      message: string;
    }
  | {
      id: string;
      type: "foreign_currency";
      currencyLabel: string;
      message: string;
    }
  | {
      id: string;
      type: "ambiguous_dot_thousands";
      rawToken: string;
      thousandsValue: number;
      decimalValue: number;
      lineIndex: number | null;
      message: string;
    }
  | {
      id: string;
      type: "discount_out_of_range";
      rawPercent: number;
      message: string;
    };

export interface OrderDraftSnapshot {
  lineas: {
    descripcion: string;
    cantidad: number | null;
    precioUnitario: number | null;
  }[];
  descuentoPorcentaje: number;
}

const UNIT_HINT_REGEX =
  /\b(?:cada\s+un[ao]|c\/u|la\s+hora|por\s+hora|por\s+unidad|por\s+cada|unitario|la\s+caja|el\s+par)\b/i;

/**
 * Revisa de forma determinista el texto original y el borrador extraído para detectar
 * ambigüedades o condiciones que requieren decisión explícita antes de confirmar.
 */
export function analyzeOrderWarnings(
  rawText: string,
  draft: OrderDraftSnapshot
): OrderWarning[] {
  const warnings: OrderWarning[] = [];

  // 1. Monto total o unitario ambiguo: cantidad > 1, "por <monto>" y sin indicador unitario
  const qtyPorAmountRegex =
    /\b(\d+(?:\.\d+)?)\s+[^,.;\n]{1,50}?\bpor\s+(?:rd\$|us\$|\$)?\s*([\d,.]+)/gi;
  let qtyMatch: RegExpExecArray | null;
  while ((qtyMatch = qtyPorAmountRegex.exec(rawText)) !== null) {
    const qty = Number(qtyMatch[1]);
    const rawAmount = qtyMatch[2].replace(/,/g, "");
    const amount = Number(rawAmount);
    if (!Number.isFinite(qty) || qty <= 1 || !Number.isFinite(amount) || amount <= 0) {
      continue;
    }

    const tailSlice = rawText.slice(
      qtyMatch.index,
      Math.min(rawText.length, qtyMatch.index + qtyMatch[0].length + 25)
    );
    if (UNIT_HINT_REGEX.test(tailSlice)) {
      continue;
    }

    const lineIndex = draft.lineas.findIndex(
      (line) => line.cantidad === qty && line.precioUnitario !== null
    );
    if (lineIndex >= 0) {
      warnings.push({
        id: `total_vs_unit_${lineIndex}`,
        type: "total_vs_unit",
        lineIndex,
        quantity: qty,
        amount,
        message: `En "${qtyMatch[0]}" no queda claro si RD$${amount.toLocaleString("en-US")} es el precio unitario o el total por las ${qty} unidades. Elige qué corresponde.`,
      });
    }
  }

  // 2. Otra moneda distinta de RD$
  const currencyMatch = rawText.match(
    /US\$|€|\b(?:USD|EUR|d[oó]lares?|euros?)\b/i
  );
  if (currencyMatch) {
    warnings.push({
      id: "foreign_currency",
      type: "foreign_currency",
      currencyLabel: currencyMatch[0],
      message: `Se detectó otra moneda (${currencyMatch[0]}). No se realizó conversión automática: escribe todos los precios en RD$ antes de confirmar.`,
    });
  }

  // 3. Punto como posible separador de miles (ej. 1.500; 325.50 tiene 2 decimales y no dispara)
  const dotThousandsRegex = /(?<![\d.])(\d{1,3}\.\d{3})(?!\d)/g;
  let dotMatch: RegExpExecArray | null;
  const seenTokens = new Set<string>();
  while ((dotMatch = dotThousandsRegex.exec(rawText)) !== null) {
    const rawToken = dotMatch[1];
    if (seenTokens.has(rawToken)) continue;
    seenTokens.add(rawToken);

    const thousandsValue = Number(rawToken.replace(/\./g, ""));
    const decimalValue = Number(rawToken);
    const lineIdx = draft.lineas.findIndex(
      (line) =>
        line.precioUnitario === thousandsValue ||
        line.precioUnitario === decimalValue
    );

    warnings.push({
      id: `ambiguous_dot_${rawToken}`,
      type: "ambiguous_dot_thousands",
      rawToken,
      thousandsValue,
      decimalValue,
      lineIndex: lineIdx >= 0 ? lineIdx : null,
      message: `El número "${rawToken}" es ambiguo: puede leerse como ${thousandsValue.toLocaleString("en-US")} (miles) o ${decimalValue.toFixed(2)} (decimal). Elige cuál lectura aplicar.`,
    });
  }

  // 4. Descuento fuera de rango (0..100)
  const percentRegex = /(-?\d+(?:\.\d+)?)\s*%/g;
  let pctMatch: RegExpExecArray | null;
  while ((pctMatch = percentRegex.exec(rawText)) !== null) {
    const rawPercent = Number(pctMatch[1]);
    if (Number.isFinite(rawPercent) && (rawPercent < 0 || rawPercent > 100)) {
      warnings.push({
        id: `discount_out_of_range_${rawPercent}`,
        type: "discount_out_of_range",
        rawPercent,
        message: `El descuento de ${rawPercent} % está fuera del rango permitido (0 a 100 %) y no se aplicó (quedó en 0 %).`,
      });
    }
  }

  return warnings;
}
