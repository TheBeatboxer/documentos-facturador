import { describe, expect, it } from "vitest";
import { analyzeOrderWarnings } from "@/domain/order-warnings";

describe("domain/order-warnings", () => {
  it("detecta monto total o unitario ambiguo cuando cantidad > 1 con 'por' y sin indicador unitario", () => {
    const warnings = analyzeOrderWarnings(
      "Factúrale a Muebles Norte 2 sillas por RD$3,000, más ITBIS.",
      {
        lineas: [{ descripcion: "sillas", cantidad: 2, precioUnitario: 3000 }],
        descuentoPorcentaje: 0,
      }
    );

    expect(warnings.some((w) => w.type === "total_vs_unit")).toBe(true);
  });

  it("detecta otra moneda (US$) y exige ingresar precios en RD$", () => {
    const warnings = analyzeOrderWarnings(
      "Factúrale a Importadora Este 2 licencias a US$50 cada una, más ITBIS.",
      {
        lineas: [{ descripcion: "licencias", cantidad: 2, precioUnitario: 50 }],
        descuentoPorcentaje: 0,
      }
    );

    expect(warnings.some((w) => w.type === "foreign_currency")).toBe(true);
  });

  it("detecta punto como posible separador de miles (1.500) y ofrece ambas lecturas", () => {
    const warnings = analyzeOrderWarnings(
      "Factúrale a Casa Prueba 2 sillas a RD$1.500 cada una, más ITBIS.",
      {
        lineas: [{ descripcion: "sillas", cantidad: 2, precioUnitario: 1500 }],
        descuentoPorcentaje: 0,
      }
    );

    const dotWarning = warnings.find((w) => w.type === "ambiguous_dot_thousands");
    expect(dotWarning).toBeDefined();
    expect(dotWarning?.thousandsValue).toBe(1500);
    expect(dotWarning?.decimalValue).toBe(1.5);
  });

  it("detecta descuento fuera de rango y avisa que no se aplicó", () => {
    const warnings = analyzeOrderWarnings(
      "Factúrale a Ferretería Central 1 taladro a RD$4,000 con 150 % de descuento, más ITBIS.",
      {
        lineas: [{ descripcion: "taladro", cantidad: 1, precioUnitario: 4000 }],
        descuentoPorcentaje: 0,
      }
    );

    expect(warnings.some((w) => w.type === "discount_out_of_range")).toBe(true);
  });

  it("no genera avisos nuevos para los pedidos 1, 2, 5, 6 y 7 del set (ni para 325.50)", () => {
    const setCases = [
      {
        text: "Factúrale a Muebles Sol 2 sillas a RD$1,500 cada una y 1 mesa a RD$4,000, más ITBIS.",
        draft: {
          lineas: [
            { descripcion: "sillas", cantidad: 2, precioUnitario: 1500 },
            { descripcion: "mesa", cantidad: 1, precioUnitario: 4000 },
          ],
          descuentoPorcentaje: 0,
        },
      },
      {
        text: "Hazle una factura a Ferretería Luna por RD$5,900 con el ITBIS incluido.",
        draft: {
          lineas: [{ descripcion: "", cantidad: 1, precioUnitario: 5900 }],
          descuentoPorcentaje: 0,
        },
      },
      {
        text: "Factúrale a Colmado Brisa 10 cajas de vasos a RD$325.50 cada una, más ITBIS.",
        draft: {
          lineas: [{ descripcion: "cajas de vasos", cantidad: 10, precioUnitario: 325.5 }],
          descuentoPorcentaje: 0,
        },
      },
      {
        text: "Hazle una factura a Taller Mota por 3 horas de servicio a RD$1,200 la hora, más ITBIS.",
        draft: {
          lineas: [{ descripcion: "horas de servicio", cantidad: 3, precioUnitario: 1200 }],
          descuentoPorcentaje: 0,
        },
      },
      {
        text: "Cóbrale a Librería Nube 4 cajas de papel a RD$1,250 cada una, con 10 % de descuento, más ITBIS.",
        draft: {
          lineas: [{ descripcion: "cajas de papel", cantidad: 4, precioUnitario: 1250 }],
          descuentoPorcentaje: 10,
        },
      },
    ];

    for (const c of setCases) {
      expect(analyzeOrderWarnings(c.text, c.draft)).toEqual([]);
    }
  });
});
