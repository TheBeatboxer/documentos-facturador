import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

describe("Fase 1: estructura base", () => {
  it("existe el esquema SQL con contador inicial en 0", () => {
    const schema = fs.readFileSync(
      path.resolve(process.cwd(), "src/db/schema.sql"),
      "utf8"
    );
    expect(schema).toContain("CREATE TABLE IF NOT EXISTS counters");
    expect(schema).toContain("VALUES ('invoice_number', 0)");
    expect(schema).toContain("CREATE TABLE IF NOT EXISTS invoices");
  });
});
