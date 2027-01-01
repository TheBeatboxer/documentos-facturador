import type { InvoiceStatus } from "@/db/invoices";
import type { ItbisMode } from "@/domain/invoice";
import type { SimMode } from "@/external/simulator";

export interface DraftLineState {
  id: string;
  descripcion: string;
  cantidadText: string;
  precioText: string;
}

export interface DraftState {
  idempotencyKey: string;
  cliente: string;
  lineas: DraftLineState[];
  descuentoText: string;
  modoItbis: ItbisMode | null;
  simMode: SimMode;
}

export const SIM_MODE_OPTIONS: { value: SimMode; label: string }[] = [
  { value: "automatico", label: "Automático" },
  { value: "aceptar", label: "Aceptar" },
  { value: "rechazar", label: "Rechazar" },
  { value: "sin_respuesta_primera", label: "Sin respuesta la primera vez" },
];

export const STATUS_META: Record<
  InvoiceStatus,
  { label: string; className: string }
> = {
  accepted: {
    label: "Aceptada",
    className: "bg-emerald-100 text-emerald-800 border-emerald-200",
  },
  rejected: {
    label: "Rechazada",
    className: "bg-rose-100 text-rose-800 border-rose-200",
  },
  no_response: {
    label: "Sin respuesta",
    className: "bg-amber-100 text-amber-900 border-amber-200",
  },
  sending: {
    label: "Enviando",
    className: "bg-sky-100 text-sky-800 border-sky-200",
  },
};

export function formatInvoiceNumber(num: number): string {
  return String(num).padStart(4, "0");
}

/**
 * Sanea entrada decimal escrita por el usuario (quita comas de miles y caracteres no numéricos).
 */
export function sanitizeDecimalInput(raw: string): string {
  const withoutCommas = raw.replace(/,/g, "");
  let result = "";
  let hasDot = false;
  for (const ch of withoutCommas) {
    if (ch >= "0" && ch <= "9") {
      result += ch;
    } else if (ch === "." && !hasDot) {
      hasDot = true;
      result += ch;
    }
  }
  return result;
}

export function parsePositiveDecimal(text: string): number | null {
  const cleaned = text.trim();
  if (!cleaned) return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num <= 0) return null;
  return num;
}

export function parseDiscountPercent(text: string): number | null {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num < 0 || num > 100) return null;
  return num;
}

export function getDraftValidationErrors(draft: DraftState): string[] {
  const errors: string[] = [];
  if (!draft.cliente.trim()) {
    errors.push("Falta el nombre del cliente.");
  }
  if (draft.lineas.length === 0) {
    errors.push("Agrega al menos una línea.");
  }
  draft.lineas.forEach((line, idx) => {
    const pos = idx + 1;
    if (!line.descripcion.trim()) {
      errors.push(`Línea ${pos}: falta describir el producto o servicio.`);
    }
    if (parsePositiveDecimal(line.cantidadText) === null) {
      errors.push(`Línea ${pos}: la cantidad debe ser mayor que 0.`);
    }
    if (parsePositiveDecimal(line.precioText) === null) {
      errors.push(`Línea ${pos}: el precio unitario debe ser mayor que 0.`);
    }
  });
  if (parseDiscountPercent(draft.descuentoText) === null) {
    errors.push("El descuento debe estar entre 0 y 100 %.");
  }
  if (!draft.modoItbis) {
    errors.push("Falta elegir el modo de ITBIS (más ITBIS o incluido).");
  }
  return errors;
}
