import { describe, expect, it } from "vitest";
import {
  calculateInvoiceTotals,
  calculateLineCents,
} from "@/domain/invoice";

describe("domain/invoice", () => {
  it("calcula el monto de una línea en centavos con redondeo al más cercano", () => {
    expect(calculateLineCents(2, 350000)).toBe(700000);
    expect(calculateLineCents(1.5, 333)).toBe(500);
  });

  it("calcula correctamente los montos de los casos 1, 2, 5, 6 y 7 de docs/06", () => {
    // Caso 1: neto 7,000.00 más ITBIS
    const caso1 = calculateInvoiceTotals({
      lines: [
        { description: "Producto A", quantity: 2, unitPriceCents: 200000 },
        { description: "Producto B", quantity: 1, unitPriceCents: 300000 },
      ],
      discountBp: 0,
      itbisMode: "mas",
    });
    expect(caso1.subtotalCents).toBe(700000);
    expect(caso1.itbisCents).toBe(126000);
    expect(caso1.totalCents).toBe(826000);

    // Caso 2: neto 5,000.00 más ITBIS
    const caso2 = calculateInvoiceTotals({
      lines: [
        { description: "Trabajo completado", quantity: 1, unitPriceCents: 500000 },
      ],
      discountBp: 0,
      itbisMode: "mas",
    });
    expect(caso2.subtotalCents).toBe(500000);
    expect(caso2.itbisCents).toBe(90000);
    expect(caso2.totalCents).toBe(590000);

    // Caso 5: neto 3,255.00 más ITBIS
    const caso5 = calculateInvoiceTotals({
      lines: [
        { description: "Artículo", quantity: 10, unitPriceCents: 32550 },
      ],
      discountBp: 0,
      itbisMode: "mas",
    });
    expect(caso5.subtotalCents).toBe(325500);
    expect(caso5.itbisCents).toBe(58590);
    expect(caso5.totalCents).toBe(384090);

    // Caso 6: neto 3,600.00 más ITBIS
    const caso6 = calculateInvoiceTotals({
      lines: [
        { description: "Soporte técnico", quantity: 3, unitPriceCents: 120000 },
      ],
      discountBp: 0,
      itbisMode: "mas",
    });
    expect(caso6.subtotalCents).toBe(360000);
    expect(caso6.itbisCents).toBe(64800);
    expect(caso6.totalCents).toBe(424800);

    // Caso 7: bruto 5,000.00, descuento 10% (500.00), subtotal 4,500.00 más ITBIS
    const caso7 = calculateInvoiceTotals({
      lines: [
        { description: "Diseño gráfico", quantity: 1, unitPriceCents: 500000 },
      ],
      discountBp: 1000,
      itbisMode: "mas",
    });
    expect(caso7.grossCents).toBe(500000);
    expect(caso7.discountCents).toBe(50000);
    expect(caso7.subtotalCents).toBe(450000);
    expect(caso7.itbisCents).toBe(81000);
    expect(caso7.totalCents).toBe(531000);
  });

  it("calcula correctamente el modo ITBIS incluido", () => {
    const exacto = calculateInvoiceTotals({
      lines: [{ description: "Equipo", quantity: 1, unitPriceCents: 118000 }],
      discountBp: 0,
      itbisMode: "incluido",
    });
    expect(exacto.totalCents).toBe(118000);
    expect(exacto.subtotalCents).toBe(100000);
    expect(exacto.itbisCents).toBe(18000);

    const redondeado = calculateInvoiceTotals({
      lines: [{ description: "Cable", quantity: 1, unitPriceCents: 100000 }],
      discountBp: 0,
      itbisMode: "incluido",
    });
    expect(redondeado.totalCents).toBe(100000);
    expect(redondeado.subtotalCents).toBe(84746);
    expect(redondeado.itbisCents).toBe(15254);
    expect(redondeado.subtotalCents + redondeado.itbisCents).toBe(
      redondeado.totalCents
    );
  });

  it("rechaza líneas vacías, cantidades/precios <= 0 o descuentos fuera de rango", () => {
    expect(() =>
      calculateInvoiceTotals({ lines: [], discountBp: 0, itbisMode: "mas" })
    ).toThrow();
    expect(() =>
      calculateLineCents(0, 1000)
    ).toThrow();
    expect(() =>
      calculateLineCents(1, 0)
    ).toThrow();
    expect(() =>
      calculateInvoiceTotals({
        lines: [{ description: "Item", quantity: 1, unitPriceCents: 1000 }],
        discountBp: -1,
        itbisMode: "mas",
      })
    ).toThrow();
    expect(() =>
      calculateInvoiceTotals({
        lines: [{ description: "Item", quantity: 1, unitPriceCents: 1000 }],
        discountBp: 10001,
        itbisMode: "mas",
      })
    ).toThrow();
  });
});
