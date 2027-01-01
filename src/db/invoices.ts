import type { PoolClient } from "pg";
import { query, withTransaction } from "@/db/client";
import { buildInvoiceFingerprint } from "@/domain/duplicate";
import {
  calculateInvoiceTotals,
  type InvoiceLineInput,
  type ItbisMode,
} from "@/domain/invoice";
import { percentToBasisPoints } from "@/domain/money";
import { send as sendToSimulator, type SimMode } from "@/external/simulator";

export type InvoiceStatus = "sending" | "accepted" | "rejected" | "no_response";

export interface InvoiceLineRecord {
  id: string;
  description: string;
  quantity: number;
  unitPriceCents: number;
}

export interface AttemptRecord {
  id: string;
  result: string;
  detail: string | null;
  createdAt: string;
}

export interface InvoiceSummary {
  id: string;
  number: number;
  clientName: string;
  itbisMode: ItbisMode;
  discountBp: number;
  subtotalCents: number;
  discountCents: number;
  itbisCents: number;
  totalCents: number;
  status: InvoiceStatus;
  confirmationCode: string | null;
  rejectionReason: string | null;
  simMode: SimMode;
  createdAt: string;
  updatedAt: string;
}

export interface InvoiceDetail extends InvoiceSummary {
  lines: InvoiceLineRecord[];
  attempts: AttemptRecord[];
}

export interface CreateInvoiceInput {
  idempotencyKey: string;
  clientName: string;
  lines: InvoiceLineInput[];
  discountPercent: number;
  itbisMode: ItbisMode;
  simMode: SimMode;
  confirmDuplicate?: boolean;
}

export interface UpdateRejectedInvoiceInput {
  clientName: string;
  lines: InvoiceLineInput[];
  discountPercent: number;
  itbisMode: ItbisMode;
  simMode: SimMode;
}

export interface SimulatorCallOptions {
  timeoutMs?: number;
  noResponseDelayMs?: number;
}

export class DuplicateInvoiceError extends Error {
  readonly existingNumber: number;
  constructor(existingNumber: number) {
    super(
      `Posible factura duplicada (similar a la factura #${String(existingNumber).padStart(4, "0")}).`
    );
    this.name = "DuplicateInvoiceError";
    this.existingNumber = existingNumber;
  }
}

export class InvoiceNotFoundError extends Error {
  constructor(id: string) {
    super(`Factura ${id} no encontrada.`);
    this.name = "InvoiceNotFoundError";
  }
}

export class InvalidInvoiceStateError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidInvoiceStateError";
  }
}

interface InvoiceRow {
  id: string;
  number: number;
  client_name: string;
  itbis_mode: ItbisMode;
  discount_bp: number;
  subtotal_cents: string | number;
  discount_cents: string | number;
  itbis_cents: string | number;
  total_cents: string | number;
  status: InvoiceStatus;
  confirmation_code: string | null;
  rejection_reason: string | null;
  sim_mode: SimMode;
  created_at: Date | string;
  updated_at: Date | string;
}

interface InvoiceLineRow {
  id: string;
  description: string;
  quantity: string | number;
  unit_price_cents: string | number;
}

interface AttemptRow {
  id: string;
  result: string;
  detail: string | null;
  created_at: Date | string;
}

function mapInvoiceSummary(row: InvoiceRow): InvoiceSummary {
  return {
    id: row.id,
    number: row.number,
    clientName: row.client_name,
    itbisMode: row.itbis_mode,
    discountBp: row.discount_bp,
    subtotalCents: Number(row.subtotal_cents),
    discountCents: Number(row.discount_cents),
    itbisCents: Number(row.itbis_cents),
    totalCents: Number(row.total_cents),
    status: row.status,
    confirmationCode: row.confirmation_code,
    rejectionReason: row.rejection_reason,
    simMode: row.sim_mode,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

function mapLine(row: InvoiceLineRow): InvoiceLineRecord {
  return {
    id: row.id,
    description: row.description,
    quantity: Number(row.quantity),
    unitPriceCents: Number(row.unit_price_cents),
  };
}

function mapAttempt(row: AttemptRow): AttemptRecord {
  return {
    id: row.id,
    result: row.result,
    detail: row.detail,
    createdAt: new Date(row.created_at).toISOString(),
  };
}

async function insertLines(
  client: PoolClient,
  invoiceId: string,
  lines: InvoiceLineInput[]
): Promise<void> {
  for (const line of lines) {
    await client.query(
      `INSERT INTO invoice_lines (invoice_id, description, quantity, unit_price_cents)
       VALUES ($1, $2, $3, $4)`,
      [invoiceId, line.description, line.quantity, line.unitPriceCents]
    );
  }
}

async function loadInvoiceDetailById(
  clientOrQuery: {
    query: typeof query;
  },
  id: string
): Promise<InvoiceDetail | null> {
  const invRes = await clientOrQuery.query<InvoiceRow>(
    `SELECT * FROM invoices WHERE id = $1`,
    [id]
  );
  const invRow = invRes.rows[0];
  if (!invRow) return null;

  const linesRes = await clientOrQuery.query<InvoiceLineRow>(
    `SELECT id, description, quantity, unit_price_cents
     FROM invoice_lines
     WHERE invoice_id = $1`,
    [id]
  );
  const attemptsRes = await clientOrQuery.query<AttemptRow>(
    `SELECT id, result, detail, created_at
     FROM attempts
     WHERE invoice_id = $1
     ORDER BY created_at ASC`,
    [id]
  );

  return {
    ...mapInvoiceSummary(invRow),
    lines: linesRes.rows.map(mapLine),
    attempts: attemptsRes.rows.map(mapAttempt),
  };
}

async function sendAndPersistResult(
  invoice: { id: string; number: number; lines: { description: string }[] },
  simMode: SimMode,
  simOptions?: SimulatorCallOptions
): Promise<InvoiceDetail> {
  let simResult: Awaited<ReturnType<typeof sendToSimulator>>;
  try {
    simResult = await sendToSimulator(invoice, simMode, simOptions);
  } catch (error) {
    simResult = {
      status: "no_response",
      detail:
        error instanceof Error
          ? error.message
          : "Error inesperado al enviar al simulador.",
    };
  }

  if (simResult.status === "accepted") {
    await query(
      `UPDATE invoices
       SET status = 'accepted', confirmation_code = $2, rejection_reason = NULL, updated_at = now()
       WHERE id = $1`,
      [invoice.id, simResult.confirmationCode]
    );
    await query(
      `INSERT INTO attempts (invoice_id, result, detail)
       VALUES ($1, 'accepted', $2)`,
      [invoice.id, simResult.confirmationCode]
    );
  } else if (simResult.status === "rejected") {
    await query(
      `UPDATE invoices
       SET status = 'rejected', rejection_reason = $2, updated_at = now()
       WHERE id = $1`,
      [invoice.id, simResult.reason]
    );
    await query(
      `INSERT INTO attempts (invoice_id, result, detail)
       VALUES ($1, 'rejected', $2)`,
      [invoice.id, simResult.reason]
    );
  } else {
    await query(
      `UPDATE invoices
       SET status = 'no_response', updated_at = now()
       WHERE id = $1`,
      [invoice.id]
    );
    await query(
      `INSERT INTO attempts (invoice_id, result, detail)
       VALUES ($1, 'no_response', $2)`,
      [invoice.id, simResult.detail]
    );
  }

  const detail = await getInvoiceById(invoice.id);
  if (!detail) {
    throw new InvoiceNotFoundError(invoice.id);
  }
  return detail;
}

/**
 * Confirma y envía una factura garantizando idempotencia, detección de duplicados y numeración consecutiva.
 */
export async function createAndSendInvoice(
  input: CreateInvoiceInput,
  simOptions?: SimulatorCallOptions
): Promise<{ kind: "created" | "existing"; invoice: InvoiceDetail }> {
  const discountBp = percentToBasisPoints(input.discountPercent);
  const totals = calculateInvoiceTotals({
    lines: input.lines,
    discountBp,
    itbisMode: input.itbisMode,
  });
  const fingerprint = buildInvoiceFingerprint({
    clientName: input.clientName,
    lines: input.lines,
    discountBp,
    itbisMode: input.itbisMode,
  });

  const txResult = await withTransaction<{
    kind: "created" | "existing";
    id: string;
    number: number;
  }>(async (client) => {
    await client.query(
      `SELECT value FROM counters WHERE name = 'invoice_number' FOR UPDATE`
    );

    const existingIdem = await client.query<{ id: string; number: number }>(
      `SELECT id, number FROM invoices WHERE idempotency_key = $1 LIMIT 1`,
      [input.idempotencyKey]
    );
    if (existingIdem.rows[0]) {
      return {
        kind: "existing",
        id: existingIdem.rows[0].id,
        number: existingIdem.rows[0].number,
      };
    }

    if (!input.confirmDuplicate) {
      const existingFp = await client.query<{ number: number }>(
        `SELECT number FROM invoices WHERE fingerprint = $1 LIMIT 1`,
        [fingerprint]
      );
      if (existingFp.rows[0]) {
        throw new DuplicateInvoiceError(existingFp.rows[0].number);
      }
    }

    const counterRes = await client.query<{ value: number }>(
      `UPDATE counters
       SET value = value + 1
       WHERE name = 'invoice_number'
       RETURNING value`
    );
    const nextNumber = counterRes.rows[0]?.value;
    if (!nextNumber) {
      throw new Error("No se encontró el contador de facturas.");
    }

    const inserted = await client.query<{ id: string; number: number }>(
      `INSERT INTO invoices (
        number, idempotency_key, client_name, itbis_mode, discount_bp,
        subtotal_cents, discount_cents, itbis_cents, total_cents,
        status, sim_mode, fingerprint
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'sending', $10, $11)
      RETURNING id, number`,
      [
        nextNumber,
        input.idempotencyKey,
        input.clientName,
        input.itbisMode,
        discountBp,
        totals.subtotalCents,
        totals.discountCents,
        totals.itbisCents,
        totals.totalCents,
        input.simMode,
        fingerprint,
      ]
    );

    const invoiceId = inserted.rows[0].id;
    await insertLines(client, invoiceId, input.lines);

    return { kind: "created", id: invoiceId, number: inserted.rows[0].number };
  });

  if (txResult.kind === "existing") {
    const existing = await getInvoiceById(txResult.id);
    if (!existing) {
      throw new InvoiceNotFoundError(txResult.id);
    }
    return { kind: "existing", invoice: existing };
  }

  const updated = await sendAndPersistResult(
    {
      id: txResult.id,
      number: txResult.number,
      lines: input.lines.map((l) => ({ description: l.description })),
    },
    input.simMode,
    simOptions
  );

  return { kind: "created", invoice: updated };
}

/**
 * Corrige una factura rechazada (conservando su número) y la reenvía al simulador.
 */
export async function updateRejectedAndSendInvoice(
  id: string,
  input: UpdateRejectedInvoiceInput,
  simOptions?: SimulatorCallOptions
): Promise<InvoiceDetail> {
  const discountBp = percentToBasisPoints(input.discountPercent);
  const totals = calculateInvoiceTotals({
    lines: input.lines,
    discountBp,
    itbisMode: input.itbisMode,
  });
  const fingerprint = buildInvoiceFingerprint({
    clientName: input.clientName,
    lines: input.lines,
    discountBp,
    itbisMode: input.itbisMode,
  });

  const updatedTx = await withTransaction<{ id: string; number: number }>(
    async (client) => {
      const updated = await client.query<{ id: string; number: number }>(
        `UPDATE invoices
         SET client_name = $2,
             itbis_mode = $3,
             discount_bp = $4,
             subtotal_cents = $5,
             discount_cents = $6,
             itbis_cents = $7,
             total_cents = $8,
             sim_mode = $9,
             fingerprint = $10,
             status = 'sending',
             rejection_reason = NULL,
             updated_at = now()
         WHERE id = $1 AND status = 'rejected'
         RETURNING id, number`,
        [
          id,
          input.clientName,
          input.itbisMode,
          discountBp,
          totals.subtotalCents,
          totals.discountCents,
          totals.itbisCents,
          totals.totalCents,
          input.simMode,
          fingerprint,
        ]
      );

      if (updated.rowCount === 0) {
        const existing = await client.query<{ status: InvoiceStatus }>(
          `SELECT status FROM invoices WHERE id = $1`,
          [id]
        );
        if (!existing.rows[0]) {
          throw new InvoiceNotFoundError(id);
        }
        throw new InvalidInvoiceStateError(
          "Solo se pueden corregir facturas en estado rechazada."
        );
      }

      await client.query(`DELETE FROM invoice_lines WHERE invoice_id = $1`, [id]);
      await insertLines(client, id, input.lines);

      return updated.rows[0];
    }
  );

  return sendAndPersistResult(
    {
      id: updatedTx.id,
      number: updatedTx.number,
      lines: input.lines.map((l) => ({ description: l.description })),
    },
    input.simMode,
    simOptions
  );
}

/**
 * Reintenta el envío de una factura sin respuesta de forma atómica para evitar duplicados concurrentes.
 */
export async function retryNoResponseInvoice(
  id: string,
  simOptions?: SimulatorCallOptions
): Promise<InvoiceDetail> {
  const claimed = await query<InvoiceRow>(
    `UPDATE invoices
     SET status = 'sending', updated_at = now()
     WHERE id = $1
       AND (
         status = 'no_response'
         OR (status = 'sending' AND updated_at < now() - interval '30 seconds')
       )
     RETURNING *`,
    [id]
  );

  const row = claimed.rows[0];
  if (!row) {
    const existing = await query<{ status: InvoiceStatus }>(
      `SELECT status FROM invoices WHERE id = $1`,
      [id]
    );
    if (!existing.rows[0]) {
      throw new InvoiceNotFoundError(id);
    }
    throw new InvalidInvoiceStateError(
      "La factura no admite reintento en su estado actual."
    );
  }

  const linesRes = await query<{ description: string }>(
    `SELECT description FROM invoice_lines WHERE invoice_id = $1`,
    [id]
  );

  return sendAndPersistResult(
    {
      id: row.id,
      number: row.number,
      lines: linesRes.rows,
    },
    row.sim_mode,
    simOptions
  );
}

/**
 * Lista las facturas ordenadas de la más reciente a la más antigua.
 */
export async function listInvoices(): Promise<InvoiceSummary[]> {
  const res = await query<InvoiceRow>(
    `SELECT * FROM invoices ORDER BY number DESC`
  );
  return res.rows.map(mapInvoiceSummary);
}

/**
 * Obtiene el detalle completo de una factura incluyendo líneas e intentos.
 */
export async function getInvoiceById(id: string): Promise<InvoiceDetail | null> {
  return loadInvoiceDetailById({ query }, id);
}
