/**
 * Formatea un monto en centavos enteros al formato dominicano RD$1,234.56.
 */
export function formatRD(cents: number): string {
  if (!Number.isInteger(cents) || !Number.isFinite(cents)) {
    throw new Error("El monto en centavos debe ser un número entero.");
  }

  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  const whole = Math.trunc(abs / 100);
  const fraction = String(abs % 100).padStart(2, "0");
  const wholeFormatted = whole
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ",");

  return `${sign}RD$${wholeFormatted}.${fraction}`;
}

/**
 * Convierte un monto numérico o texto (coma = miles, punto = decimales) a centavos enteros.
 */
export function parseAmountToCents(input: number | string): number {
  let numeric: number;
  if (typeof input === "number") {
    numeric = input;
  } else {
    const cleaned = input.trim().replace(/,/g, "");
    if (!cleaned) {
      throw new Error("Monto vacío.");
    }
    numeric = Number(cleaned);
  }

  if (!Number.isFinite(numeric)) {
    throw new Error("Monto inválido.");
  }

  return Math.round(numeric * 100);
}

/**
 * Convierte un porcentaje (0..100) a puntos base enteros (0..10000).
 */
export function percentToBasisPoints(percent: number): number {
  if (!Number.isFinite(percent) || percent < 0 || percent > 100) {
    throw new Error("El porcentaje de descuento debe estar entre 0 y 100.");
  }
  return Math.round(percent * 100);
}
