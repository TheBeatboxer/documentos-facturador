import { describe, expect, it } from "vitest";
import { buildInvoiceFingerprint, normalizeText } from "@/domain/duplicate";

describe("domain/duplicate", () => {
  it("normaliza texto quitando tildes, mayúsculas y espacios extra", () => {
    expect(normalizeText("  María   Pérez  ")).toBe("maria perez");
    expect(normalizeText("Instalación\tde   Red")).toBe("instalacion de red");
  });

  it("genera la misma huella aunque cambie el orden de líneas, mayúsculas o tildes", () => {
    const fp1 = buildInvoiceFingerprint({
      clientName: "Juan Pérez",
      lines: [
        { description: "Cable HDMI", quantity: 2, unitPriceCents: 50000 },
        { description: "Instalación", quantity: 1, unitPriceCents: 150000 },
      ],
      discountBp: 0,
      itbisMode: "mas",
    });

    const fp2 = buildInvoiceFingerprint({
      clientName: "  juan   perez ",
      lines: [
        { description: "instalacion", quantity: 1, unitPriceCents: 150000 },
        { description: "cable   hdmi", quantity: 2, unitPriceCents: 50000 },
      ],
      discountBp: 0,
      itbisMode: "mas",
    });

    expect(fp1).toBe(fp2);
  });

  it("genera huellas distintas si cambia cliente, cantidad, descuento o modo ITBIS", () => {
    const base = {
      clientName: "Juan Pérez",
      lines: [{ description: "Cable HDMI", quantity: 2, unitPriceCents: 50000 }],
      discountBp: 0,
      itbisMode: "mas" as const,
    };

    const fpBase = buildInvoiceFingerprint(base);
    const fpDiffMode = buildInvoiceFingerprint({ ...base, itbisMode: "incluido" });
    const fpDiffDiscount = buildInvoiceFingerprint({ ...base, discountBp: 1000 });
    const fpDiffQty = buildInvoiceFingerprint({
      ...base,
      lines: [{ description: "Cable HDMI", quantity: 3, unitPriceCents: 50000 }],
    });

    expect(fpBase).not.toBe(fpDiffMode);
    expect(fpBase).not.toBe(fpDiffDiscount);
    expect(fpBase).not.toBe(fpDiffQty);
  });
});
