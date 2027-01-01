import { describe, expect, it } from "vitest";
import {
  getDraftValidationErrors,
  sanitizeDecimalInput,
  type DraftState,
} from "@/lib/invoice-ui";

describe("lib/invoice-ui", () => {
  it("sanea entradas decimales quitando comas de miles y caracteres inválidos", () => {
    expect(sanitizeDecimalInput("1,500.25")).toBe("1500.25");
    expect(sanitizeDecimalInput("RD$ 325.50")).toBe("325.50");
    expect(sanitizeDecimalInput("12.3.4")).toBe("12.34");
  });

  it("bloquea confirmación si faltan cliente, descripción, cantidad, precio o modo ITBIS", () => {
    const incomplete: DraftState = {
      idempotencyKey: "11111111-1111-1111-1111-111111111111",
      cliente: "",
      lineas: [
        {
          id: "l1",
          descripcion: "  ",
          cantidadText: "0",
          precioText: "",
        },
      ],
      descuentoText: "0",
      modoItbis: null,
      simMode: "automatico",
    };

    const errors = getDraftValidationErrors(incomplete);
    expect(errors.length).toBeGreaterThanOrEqual(5);

    const complete: DraftState = {
      ...incomplete,
      cliente: "Cliente Prueba",
      lineas: [
        {
          id: "l1",
          descripcion: "Instalación de red",
          cantidadText: "2",
          precioText: "1500",
        },
      ],
      modoItbis: "mas",
    };
    expect(getDraftValidationErrors(complete)).toEqual([]);
  });
});
