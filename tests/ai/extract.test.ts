import { describe, expect, it } from "vitest";
import { MockExtractor } from "@/ai/mock";
import { GeminiExtractor } from "@/ai/provider";
import {
  aiRawOutputSchema,
  MAX_ORDER_TEXT_LENGTH,
  normalizeAiOutput,
} from "@/ai/schema";
import { POST as postExtract } from "@/app/api/extract/route";

describe("ai/extract (mock y validación)", () => {
  it("normaliza tildes en modoItbis y null a cadena vacía en el borrador", () => {
    const raw = aiRawOutputSchema.parse({
      esPedido: true,
      cliente: null,
      lineas: [{ descripcion: null, cantidad: 1, precioUnitario: 5900 }],
      descuentoPorcentaje: null,
      modoItbis: "más",
      faltantes: ["Falta cliente"],
      advertencias: [],
    });

    const normalized = normalizeAiOutput(raw);
    expect(normalized.cliente).toBe("");
    expect(normalized.lineas[0].descripcion).toBe("");
    expect(normalized.descuentoPorcentaje).toBe(0);
    expect(normalized.modoItbis).toBe("mas");
  });

  it("rechaza texto vacío o mayor a 1000 caracteres en POST /api/extract", async () => {
    const emptyRes = await postExtract(
      new Request("http://localhost/api/extract", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text: "   " }),
      })
    );
    expect(emptyRes.status).toBe(400);

    const tooLongRes = await postExtract(
      new Request("http://localhost/api/extract", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text: "a".repeat(MAX_ORDER_TEXT_LENGTH + 1) }),
      })
    );
    expect(tooLongRes.status).toBe(400);
  });

  it("devuelve borrador vacío editable cuando GeminiExtractor no tiene clave configurada", async () => {
    const extractor = new GeminiExtractor({ apiKey: "" });
    const result = await extractor.extract("Factúrale a Pedro 1 mesa a RD$2,000");

    expect(result.fallbackManual).toBe(true);
    expect(result.errorMensaje).toBeTruthy();
    expect(result.cliente).toBe("");
    expect(result.lineas).toHaveLength(1);
    expect(result.lineas[0].descripcion).toBe("");
  });

  it("MockExtractor y POST /api/extract devuelven estructura válida sin llamar a Gemini", async () => {
    const prevProvider = process.env.AI_PROVIDER;
    process.env.AI_PROVIDER = "mock";
    try {
      const mock = new MockExtractor();
      const nonOrder = await mock.extract("hola buenas tardes");
      expect(nonOrder.esPedido).toBe(false);
      expect(nonOrder.lineas).toEqual([]);

      const res = await postExtract(
        new Request("http://localhost/api/extract", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            text: "Hazle una factura por RD$5,000 más ITBIS con 10% de descuento",
          }),
        })
      );
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.esPedido).toBe(true);
      expect(data.modoItbis).toBe("mas");
      expect(data.descuentoPorcentaje).toBe(10);
    } finally {
      if (prevProvider === undefined) {
        delete process.env.AI_PROVIDER;
      } else {
        process.env.AI_PROVIDER = prevProvider;
      }
    }
  });
});
