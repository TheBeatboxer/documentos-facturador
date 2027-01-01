import { z } from "zod";

const itbisModeSchema = z
  .string()
  .trim()
  .transform((val) => (val.toLowerCase() === "más" ? "mas" : val.toLowerCase()))
  .pipe(z.enum(["mas", "incluido"]));

const simModeSchema = z.enum([
  "automatico",
  "aceptar",
  "rechazar",
  "sin_respuesta_primera",
]);

const lineSchema = z.object({
  description: z.string().trim().min(1, "La descripción es obligatoria."),
  quantity: z
    .number()
    .finite("La cantidad debe ser un número válido.")
    .positive("La cantidad debe ser mayor que 0."),
  unitPriceCents: z
    .number()
    .int("El precio unitario debe enviarse en centavos enteros.")
    .positive("El precio unitario debe ser mayor que 0."),
});

export const createInvoiceSchema = z.object({
  idempotencyKey: z.string().uuid("idempotencyKey debe ser un UUID válido."),
  clientName: z.string().trim().min(1, "El nombre del cliente es obligatorio."),
  lines: z.array(lineSchema).min(1, "Debe incluir al menos una línea."),
  discountPercent: z
    .number()
    .finite("El descuento debe ser un número válido.")
    .min(0, "El descuento no puede ser menor que 0.")
    .max(100, "El descuento no puede ser mayor que 100.")
    .default(0),
  itbisMode: itbisModeSchema,
  simMode: simModeSchema.default("automatico"),
  confirmDuplicate: z.boolean().optional().default(false),
});

export const updateRejectedInvoiceSchema = z.object({
  clientName: z.string().trim().min(1, "El nombre del cliente es obligatorio."),
  lines: z.array(lineSchema).min(1, "Debe incluir al menos una línea."),
  discountPercent: z
    .number()
    .finite("El descuento debe ser un número válido.")
    .min(0, "El descuento no puede ser menor que 0.")
    .max(100, "El descuento no puede ser mayor que 100.")
    .default(0),
  itbisMode: itbisModeSchema,
  simMode: simModeSchema.default("automatico"),
});

export const uuidParamSchema = z.string().uuid("Identificador de factura inválido.");
