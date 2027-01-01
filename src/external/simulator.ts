import { randomBytes } from "node:crypto";
import { query } from "@/db/client";
import { normalizeText } from "@/domain/duplicate";

export type SimMode =
  | "automatico"
  | "aceptar"
  | "rechazar"
  | "sin_respuesta_primera";

export interface SimulatorInvoiceInput {
  id: string;
  number: number;
  lines: { description: string }[];
}

export type SimulatorResult =
  | { status: "accepted"; confirmationCode: string }
  | { status: "rejected"; reason: string }
  | { status: "no_response"; detail: string };

const GENERIC_SERVICE_DESCRIPTIONS = new Set([
  "",
  "servicio",
  "servicios",
  "hora de servicio",
  "horas de servicio",
  "servicio por hora",
  "de servicio",
]);

/**
 * Normaliza una descripción quitando números, signos y espacios extra para detectar textos genéricos.
 */
export function isVagueServiceDescription(description: string): boolean {
  const withoutNumbersOrPunctuation = normalizeText(description)
    .replace(/[0-9]/g, " ")
    .replace(/[^\p{L}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

  return GENERIC_SERVICE_DESCRIPTIONS.has(withoutNumbersOrPunctuation);
}

function generateConfirmationCode(invoiceNumber: number): string {
  const padded = String(invoiceNumber).padStart(4, "0");
  const suffix = randomBytes(3).toString("hex").toUpperCase();
  return `SIM-${padded}-${suffix}`;
}

async function runWithTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error("Tiempo de espera agotado (3 s) en el simulador."));
    }, timeoutMs);
  });

  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Envía una factura al servicio externo simulado con límite de espera de 3 s.
 * Deriva intentos previos y códigos de confirmación desde PostgreSQL, nunca desde memoria.
 */
export async function send(
  invoice: SimulatorInvoiceInput,
  mode: SimMode,
  options?: { timeoutMs?: number; noResponseDelayMs?: number }
): Promise<SimulatorResult> {
  const timeoutMs = Math.min(options?.timeoutMs ?? 3000, 3000);
  const noResponseDelayMs = options?.noResponseDelayMs ?? timeoutMs;

  try {
    return await runWithTimeout(
      (async (): Promise<SimulatorResult> => {
        const stateRes = await query<{
          confirmation_code: string | null;
          attempt_count: number;
        }>(
          `SELECT
             (SELECT confirmation_code
              FROM invoices
              WHERE number = $1 AND confirmation_code IS NOT NULL
              LIMIT 1) AS confirmation_code,
             (SELECT COUNT(*)::int
              FROM attempts
              WHERE invoice_id = $2) AS attempt_count`,
          [invoice.number, invoice.id]
        );

        const existingCode = stateRes.rows[0]?.confirmation_code;
        if (existingCode) {
          return { status: "accepted", confirmationCode: existingCode };
        }

        const previousAttempts = stateRes.rows[0]?.attempt_count ?? 0;

        if (mode === "sin_respuesta_primera" && previousAttempts === 0) {
          await new Promise((resolve) => setTimeout(resolve, noResponseDelayMs));
          return {
            status: "no_response",
            detail: "El servicio externo no respondió en el primer intento.",
          };
        }

        const effectiveMode: Exclude<SimMode, "sin_respuesta_primera"> =
          mode === "sin_respuesta_primera" ? "automatico" : mode;

        if (effectiveMode === "aceptar") {
          return {
            status: "accepted",
            confirmationCode: generateConfirmationCode(invoice.number),
          };
        }

        if (effectiveMode === "rechazar") {
          return {
            status: "rejected",
            reason: "Rechazada manualmente en el simulador.",
          };
        }

        const hasVagueDescription = invoice.lines.some((line) =>
          isVagueServiceDescription(line.description)
        );
        if (hasVagueDescription) {
          return {
            status: "rejected",
            reason: "Falta describir el servicio",
          };
        }

        return {
          status: "accepted",
          confirmationCode: generateConfirmationCode(invoice.number),
        };
      })(),
      timeoutMs
    );
  } catch (error) {
    const detail =
      error instanceof Error
        ? error.message
        : "Error de comunicación con el simulador.";
    return { status: "no_response", detail };
  }
}
