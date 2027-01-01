import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { POST as postInvoicesRoute } from "@/app/api/invoices/route";
import { getPool } from "@/db/client";
import { loadLocalEnv } from "@/db/env";
import {
  createAndSendInvoice,
  DuplicateInvoiceError,
  getInvoiceById,
  InvalidInvoiceStateError,
  listInvoices,
  retryNoResponseInvoice,
  updateRejectedAndSendInvoice,
} from "@/db/invoices";

const TEST_SCHEMA = `test_facturador_${process.pid}`;
const fastSim = { timeoutMs: 3000, noResponseDelayMs: 20 };

describe("db/invoices (esquema aislado)", { timeout: 15000 }, () => {
  beforeAll(async () => {
    loadLocalEnv();
    process.env.DB_SCHEMA = TEST_SCHEMA;

    const pool = getPool();
    const schemaSql = fs.readFileSync(
      path.resolve(process.cwd(), "src/db/schema.sql"),
      "utf8"
    );

    const client = await pool.connect();
    try {
      await client.query(`DROP SCHEMA IF EXISTS "${TEST_SCHEMA}" CASCADE`);
      await client.query(`CREATE SCHEMA "${TEST_SCHEMA}"`);
      await client.query(`SET search_path TO "${TEST_SCHEMA}", public`);
      await client.query(schemaSql);
    } finally {
      client.release();
    }
  });

  beforeEach(async () => {
    const pool = getPool();
    const client = await pool.connect();
    try {
      await client.query(`SET search_path TO "${TEST_SCHEMA}", public`);
      await client.query(
        "TRUNCATE TABLE attempts, invoice_lines, invoices CASCADE"
      );
      await client.query(
        `INSERT INTO counters (name, value)
         VALUES ('invoice_number', 0)
         ON CONFLICT (name) DO UPDATE SET value = 0`
      );
    } finally {
      client.release();
    }
  });

  afterAll(async () => {
    const pool = getPool();
    try {
      await pool.query(`DROP SCHEMA IF EXISTS "${TEST_SCHEMA}" CASCADE`);
    } finally {
      delete process.env.DB_SCHEMA;
      await pool.end();
    }
  });

  it("doble confirmación con la misma idempotencyKey devuelve la misma factura sin duplicar", async () => {
    const key = randomUUID();
    const payload = {
      idempotencyKey: key,
      clientName: "Carlos Méndez",
      lines: [
        { description: "Reparación de laptop", quantity: 1, unitPriceCents: 350000 },
      ],
      discountPercent: 0,
      itbisMode: "mas" as const,
      simMode: "automatico" as const,
    };

    const first = await createAndSendInvoice(payload, fastSim);
    const second = await createAndSendInvoice(payload, fastSim);

    expect(first.kind).toBe("created");
    expect(second.kind).toBe("existing");
    expect(second.invoice.id).toBe(first.invoice.id);
    expect(second.invoice.number).toBe(1);

    const all = await listInvoices();
    expect(all).toHaveLength(1);
  });

  it("dos confirmaciones simultáneas con claves distintas asignan números distintos y consecutivos", async () => {
    const [resA, resB] = await Promise.all([
      createAndSendInvoice(
        {
          idempotencyKey: randomUUID(),
          clientName: "Cliente Uno",
          lines: [
            { description: "Teclado mecánico", quantity: 1, unitPriceCents: 200000 },
          ],
          discountPercent: 0,
          itbisMode: "mas",
          simMode: "aceptar",
        },
        fastSim
      ),
      createAndSendInvoice(
        {
          idempotencyKey: randomUUID(),
          clientName: "Cliente Dos",
          lines: [
            { description: "Mouse inalámbrico", quantity: 2, unitPriceCents: 100000 },
          ],
          discountPercent: 0,
          itbisMode: "mas",
          simMode: "aceptar",
        },
        fastSim
      ),
    ]);

    const numbers = [resA.invoice.number, resB.invoice.number].sort((a, b) => a - b);
    expect(numbers).toEqual([1, 2]);
  });

  it("duplicado sin confirmDuplicate responde 409 y no consume número del contador", async () => {
    await createAndSendInvoice(
      {
        idempotencyKey: randomUUID(),
        clientName: "Ana Gómez",
        lines: [
          { description: "Diseño de flyer", quantity: 1, unitPriceCents: 150000 },
        ],
        discountPercent: 0,
        itbisMode: "mas",
        simMode: "aceptar",
      },
      fastSim
    );

    await expect(
      createAndSendInvoice(
        {
          idempotencyKey: randomUUID(),
          clientName: "ana gomez",
          lines: [
            { description: "diseno de flyer", quantity: 1, unitPriceCents: 150000 },
          ],
          discountPercent: 0,
          itbisMode: "mas",
          simMode: "aceptar",
        },
        fastSim
      )
    ).rejects.toBeInstanceOf(DuplicateInvoiceError);

    const httpResponse = await postInvoicesRoute(
      new Request("http://localhost/api/invoices", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          idempotencyKey: randomUUID(),
          clientName: "Ana Gómez",
          lines: [
            { description: "Diseño de flyer", quantity: 1, unitPriceCents: 150000 },
          ],
          discountPercent: 0,
          itbisMode: "mas",
          simMode: "aceptar",
        }),
      })
    );
    expect(httpResponse.status).toBe(409);

    const next = await createAndSendInvoice(
      {
        idempotencyKey: randomUUID(),
        clientName: "Luis Ortega",
        lines: [
          { description: "Instalación eléctrica", quantity: 1, unitPriceCents: 250000 },
        ],
        discountPercent: 0,
        itbisMode: "mas",
        simMode: "aceptar",
      },
      fastSim
    );
    expect(next.invoice.number).toBe(2);
  });

  it("reintento tras sin respuesta conserva el mismo número y dos reintentos simultáneos solo envían una vez", async () => {
    const created = await createAndSendInvoice(
      {
        idempotencyKey: randomUUID(),
        clientName: "Pedro Santos",
        lines: [
          { description: "Cableado estructurado", quantity: 10, unitPriceCents: 32550 },
        ],
        discountPercent: 0,
        itbisMode: "mas",
        simMode: "sin_respuesta_primera",
      },
      fastSim
    );

    expect(created.invoice.status).toBe("no_response");
    expect(created.invoice.number).toBe(1);

    const settled = await Promise.allSettled([
      retryNoResponseInvoice(created.invoice.id, fastSim),
      retryNoResponseInvoice(created.invoice.id, fastSim),
    ]);

    const fulfilled = settled.filter((r) => r.status === "fulfilled");
    const rejected = settled.filter((r) => r.status === "rejected");

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(rejected[0].reason).toBeInstanceOf(InvalidInvoiceStateError);

    const retried = fulfilled[0].value;
    expect(retried.number).toBe(1);
    expect(retried.status).toBe("accepted");
    expect(retried.confirmationCode).toBeTruthy();

    const reloaded = await getInvoiceById(created.invoice.id);
    expect(reloaded?.attempts).toHaveLength(2);
  });

  it("corregir una factura aceptada falla y corregir una rechazada conserva el número", async () => {
    const accepted = await createAndSendInvoice(
      {
        idempotencyKey: randomUUID(),
        clientName: "Marta Díaz",
        lines: [
          { description: "Soporte remoto", quantity: 2, unitPriceCents: 100000 },
        ],
        discountPercent: 0,
        itbisMode: "mas",
        simMode: "aceptar",
      },
      fastSim
    );

    await expect(
      updateRejectedAndSendInvoice(
        accepted.invoice.id,
        {
          clientName: "Marta Díaz",
          lines: [
            { description: "Soporte remoto editado", quantity: 2, unitPriceCents: 100000 },
          ],
          discountPercent: 0,
          itbisMode: "mas",
          simMode: "aceptar",
        },
        fastSim
      )
    ).rejects.toBeInstanceOf(InvalidInvoiceStateError);

    const rejected = await createAndSendInvoice(
      {
        idempotencyKey: randomUUID(),
        clientName: "Rosa Cruz",
        lines: [
          { description: "3 horas de servicio", quantity: 3, unitPriceCents: 120000 },
        ],
        discountPercent: 0,
        itbisMode: "mas",
        simMode: "automatico",
      },
      fastSim
    );

    expect(rejected.invoice.status).toBe("rejected");
    expect(rejected.invoice.rejectionReason).toBe("Falta describir el servicio");
    expect(rejected.invoice.number).toBe(2);

    const corrected = await updateRejectedAndSendInvoice(
      rejected.invoice.id,
      {
        clientName: "Rosa Cruz",
        lines: [
          {
            description: "3 horas de mantenimiento de servidor",
            quantity: 3,
            unitPriceCents: 120000,
          },
        ],
        discountPercent: 0,
        itbisMode: "mas",
        simMode: "automatico",
      },
      fastSim
    );

    expect(corrected.number).toBe(2);
    expect(corrected.status).toBe("accepted");
    expect(corrected.confirmationCode).toBeTruthy();
  });
});
