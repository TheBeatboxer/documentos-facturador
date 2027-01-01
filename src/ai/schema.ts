import { z } from "zod";
import type { OrderWarning } from "@/domain/order-warnings";

export const MAX_ORDER_TEXT_LENGTH = 1000;

export const extractRequestSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, "Escribe el pedido antes de extraer.")
    .max(
      MAX_ORDER_TEXT_LENGTH,
      `El pedido no puede exceder ${MAX_ORDER_TEXT_LENGTH} caracteres.`
    ),
});

const rawItbisModeSchema = z
  .string()
  .nullable()
  .transform((val) => {
    if (val === null) return null;
    const normalized = val
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
    if (normalized === "mas") return "mas";
    if (normalized === "incluido") return "incluido";
    return null;
  })
  .pipe(z.enum(["mas", "incluido"]).nullable());

export const aiRawLineSchema = z.object({
  descripcion: z.string().nullable(),
  cantidad: z.number().finite().nullable(),
  precioUnitario: z.number().finite().nullable(),
});

export const aiRawOutputSchema = z.object({
  esPedido: z.boolean(),
  cliente: z.string().nullable(),
  lineas: z.array(aiRawLineSchema),
  descuentoPorcentaje: z.number().finite().nullable(),
  modoItbis: rawItbisModeSchema,
  faltantes: z.array(z.string()).default([]),
  advertencias: z.array(z.string()).default([]),
});

export type AiRawOutput = z.infer<typeof aiRawOutputSchema>;

export interface DraftLine {
  descripcion: string;
  cantidad: number | null;
  precioUnitario: number | null;
}

export interface ExtractionResult {
  esPedido: boolean;
  cliente: string;
  lineas: DraftLine[];
  descuentoPorcentaje: number;
  modoItbis: "mas" | "incluido" | null;
  faltantes: string[];
  advertencias: string[];
  fallbackManual?: boolean;
  errorMensaje?: string;
  blockingWarnings?: OrderWarning[];
}

/**
 * Normaliza la salida validada de la IA al formato del borrador editable.
 */
export function normalizeAiOutput(raw: AiRawOutput): ExtractionResult {
  return {
    esPedido: raw.esPedido,
    cliente: raw.cliente?.trim() ?? "",
    lineas: raw.lineas.map((line) => ({
      descripcion: line.descripcion?.trim() ?? "",
      cantidad: line.cantidad,
      precioUnitario: line.precioUnitario,
    })),
    descuentoPorcentaje:
      raw.descuentoPorcentaje !== null &&
      raw.descuentoPorcentaje >= 0 &&
      raw.descuentoPorcentaje <= 100
        ? raw.descuentoPorcentaje
        : 0,
    modoItbis: raw.modoItbis,
    faltantes: raw.faltantes,
    advertencias: raw.advertencias,
  };
}

/**
 * Devuelve un borrador vacío editable cuando la IA falla o excede el tiempo máximo.
 */
export function createEmptyDraftResult(errorMensaje: string): ExtractionResult {
  return {
    esPedido: true,
    cliente: "",
    lineas: [{ descripcion: "", cantidad: 1, precioUnitario: null }],
    descuentoPorcentaje: 0,
    modoItbis: null,
    faltantes: [],
    advertencias: [],
    fallbackManual: true,
    errorMensaje,
  };
}
