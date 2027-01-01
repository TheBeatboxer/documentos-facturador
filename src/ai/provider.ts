import { GoogleGenAI } from "@google/genai";
import type { Extractor } from "./extractor";
import { buildUserPrompt, EXTRACTOR_SYSTEM_PROMPT } from "./prompt";
import {
  aiRawOutputSchema,
  createEmptyDraftResult,
  normalizeAiOutput,
  type ExtractionResult,
} from "./schema";

const DEFAULT_MODEL = "gemini-3.1-flash-lite";
const DEFAULT_TIMEOUT_MS = 12000;

/**
 * Extractor real usando el SDK oficial @google/genai en el servidor.
 */
export class GeminiExtractor implements Extractor {
  private readonly apiKey: string | undefined;
  private readonly model: string;
  private readonly timeoutMs: number;

  constructor(options?: {
    apiKey?: string;
    model?: string;
    timeoutMs?: number;
  }) {
    this.apiKey = options?.apiKey ?? process.env.AI_API_KEY;
    this.model = options?.model ?? (process.env.AI_MODEL || DEFAULT_MODEL);
    this.timeoutMs = options?.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  }

  async extract(text: string): Promise<ExtractionResult> {
    if (!this.apiKey || !this.apiKey.trim()) {
      return createEmptyDraftResult(
        "No está configurada la clave de IA en el servidor. Puedes llenar el borrador manualmente."
      );
    }

    const ai = new GoogleGenAI({ apiKey: this.apiKey });
    let timer: ReturnType<typeof setTimeout> | undefined;

    try {
      const timeoutPromise = new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error("Tiempo de espera agotado al consultar la IA."));
        }, this.timeoutMs);
      });

      const response = await Promise.race([
        ai.models.generateContent({
          model: this.model,
          contents: buildUserPrompt(text),
          config: {
            systemInstruction: EXTRACTOR_SYSTEM_PROMPT,
            responseMimeType: "application/json",
            temperature: 0,
          },
        }),
        timeoutPromise,
      ]);

      const rawText = response.text?.trim();
      if (!rawText) {
        return createEmptyDraftResult(
          "La IA no devolvió datos. Puedes completar el borrador manualmente."
        );
      }

      const json = JSON.parse(rawText) as unknown;
      const parsed = aiRawOutputSchema.safeParse(json);
      if (!parsed.success) {
        return createEmptyDraftResult(
          "La respuesta de la IA no tuvo el formato esperado. Puedes completar el borrador manualmente."
        );
      }

      return normalizeAiOutput(parsed.data);
    } catch {
      return createEmptyDraftResult(
        "No pudimos extraer el pedido automáticamente (la IA falló o tardó demasiado). Conservamos tu texto para que llenes el borrador manualmente."
      );
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
}
