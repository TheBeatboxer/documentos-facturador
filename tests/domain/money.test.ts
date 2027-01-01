import { describe, expect, it } from "vitest";
import {
  formatRD,
  parseAmountToCents,
  percentToBasisPoints,
} from "@/domain/money";

describe("domain/money", () => {
  it("formatea centavos en formato RD$1,234.56", () => {
    expect(formatRD(0)).toBe("RD$0.00");
    expect(formatRD(50)).toBe("RD$0.50");
    expect(formatRD(123456)).toBe("RD$1,234.56");
    expect(formatRD(700000)).toBe("RD$7,000.00");
    expect(formatRD(384090)).toBe("RD$3,840.90");
    expect(formatRD(123456789)).toBe("RD$1,234,567.89");
  });

  it("convierte montos decimales a centavos enteros sin errores de punto flotante", () => {
    expect(parseAmountToCents(19.99)).toBe(1999);
    expect(parseAmountToCents(325.5)).toBe(32550);
    expect(parseAmountToCents("1,500.25")).toBe(150025);
    expect(parseAmountToCents("7000")).toBe(700000);
  });

  it("rechaza montos no numéricos o no enteros en formatRD", () => {
    expect(() => parseAmountToCents("abc")).toThrow();
    expect(() => formatRD(12.5)).toThrow();
  });

  it("convierte porcentaje de descuento a puntos base", () => {
    expect(percentToBasisPoints(0)).toBe(0);
    expect(percentToBasisPoints(10)).toBe(1000);
    expect(percentToBasisPoints(12.5)).toBe(1250);
    expect(percentToBasisPoints(100)).toBe(10000);
  });
});
