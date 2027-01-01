import { describe, expect, it } from "vitest";
import { isVagueServiceDescription } from "@/external/simulator";

describe("external/simulator", () => {
  it("detecta descripciones genéricas que no dicen qué se hizo", () => {
    expect(isVagueServiceDescription("servicio")).toBe(true);
    expect(isVagueServiceDescription("Servicios")).toBe(true);
    expect(isVagueServiceDescription("horas de servicio")).toBe(true);
    expect(isVagueServiceDescription("3 horas de servicio")).toBe(true);
    expect(isVagueServiceDescription("servicio por hora")).toBe(true);
    expect(isVagueServiceDescription("de servicio")).toBe(true);
    expect(isVagueServiceDescription("   ")).toBe(true);
  });

  it("acepta descripciones concretas del producto o servicio", () => {
    expect(isVagueServiceDescription("Mantenimiento de aire acondicionado")).toBe(false);
    expect(isVagueServiceDescription("3 horas de soporte técnico de red")).toBe(false);
    expect(isVagueServiceDescription("Diseño de logotipo")).toBe(false);
  });
});
