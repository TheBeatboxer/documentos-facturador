import type { ExtractionResult } from "./schema";
import { MockExtractor } from "./mock";
import { GeminiExtractor } from "./provider";

export interface Extractor {
  extract(text: string): Promise<ExtractionResult>;
}

/**
 * Devuelve el extractor configurado mediante AI_PROVIDER ("mock" o "gemini").
 */
export function getExtractor(): Extractor {
  const provider = (process.env.AI_PROVIDER ?? "mock").trim().toLowerCase();
  if (provider === "gemini") {
    return new GeminiExtractor();
  }
  return new MockExtractor();
}
