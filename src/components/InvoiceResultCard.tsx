"use client";

import { useState } from "react";
import Link from "next/link";
import type { InvoiceDetail } from "@/db/invoices";
import { formatRD } from "@/domain/money";
import {
  formatInvoiceNumber,
  parseDiscountPercent,
  parsePositiveDecimal,
  STATUS_META,
  type DraftState,
} from "@/lib/invoice-ui";
import { DraftEditor } from "./DraftEditor";

interface InvoiceResultCardProps {
  invoice: InvoiceDetail;
  onUpdated: (invoice: InvoiceDetail) => void;
  onNewInvoice: () => void;
}

function invoiceToDraft(invoice: InvoiceDetail): DraftState {
  return {
    idempotencyKey: invoice.id,
    cliente: invoice.clientName,
    lineas: invoice.lines.map((line) => ({
      id: line.id,
      descripcion: line.description,
      cantidadText: String(line.quantity),
      precioText: (line.unitPriceCents / 100).toFixed(2),
    })),
    descuentoText: String(invoice.discountBp / 100),
    modoItbis: invoice.itbisMode,
    simMode: invoice.simMode,
  };
}

export function InvoiceResultCard({
  invoice,
  onUpdated,
  onNewInvoice,
}: InvoiceResultCardProps) {
  const [correctionDraft, setCorrectionDraft] = useState<DraftState>(() =>
    invoiceToDraft(invoice)
  );
  const [isBusy, setIsBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const meta = STATUS_META[invoice.status];
  const formattedNumber = formatInvoiceNumber(invoice.number);

  const handleCorrectAndResend = async () => {
    setIsBusy(true);
    setActionError(null);
    try {
      const res = await fetch(`/api/invoices/${invoice.id}`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          clientName: correctionDraft.cliente.trim(),
          lines: correctionDraft.lineas.map((l) => ({
            description: l.descripcion.trim(),
            quantity: parsePositiveDecimal(l.cantidadText) ?? 0,
            unitPriceCents: Math.round(
              (parsePositiveDecimal(l.precioText) ?? 0) * 100
            ),
          })),
          discountPercent:
            parseDiscountPercent(correctionDraft.descuentoText) ?? 0,
          itbisMode: correctionDraft.modoItbis,
          simMode: correctionDraft.simMode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setActionError(data.error ?? "No se pudo corregir la factura.");
        return;
      }
      onUpdated(data.invoice);
      setCorrectionDraft(invoiceToDraft(data.invoice));
    } catch {
      setActionError("Error de red al corregir la factura.");
    } finally {
      setIsBusy(false);
    }
  };

  const handleRetry = async () => {
    setIsBusy(true);
    setActionError(null);
    try {
      const res = await fetch(`/api/invoices/${invoice.id}/retry`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setActionError(data.error ?? "No se pudo reintentar el envío.");
        return;
      }
      onUpdated(data.invoice);
      setCorrectionDraft(invoiceToDraft(data.invoice));
    } catch {
      setActionError("Error de red al reintentar el envío.");
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Factura
          </p>
          <h2 className="text-xl font-bold text-slate-900">
            #{formattedNumber}
          </h2>
        </div>
        <span
          className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${meta.className}`}
        >
          {meta.label}
        </span>
      </div>

      {invoice.status === "accepted" && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 space-y-1">
          <p className="text-sm font-semibold text-emerald-900">
            Factura aceptada por el servicio simulado
          </p>
          <p className="text-sm text-emerald-800">
            Código de confirmación:{" "}
            <span className="font-mono font-bold">
              {invoice.confirmationCode}
            </span>
          </p>
        </div>
      )}

      {invoice.status === "rejected" && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 space-y-1">
          <p className="text-sm font-semibold text-rose-900">
            Factura rechazada (conserva el número #{formattedNumber})
          </p>
          <p className="text-sm text-rose-800">
            Motivo: {invoice.rejectionReason ?? "Rechazada por el simulador."}
          </p>
        </div>
      )}

      {invoice.status === "no_response" && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 space-y-2">
          <p className="text-sm font-semibold text-amber-900">
            Sin respuesta del servicio externo
          </p>
          <p className="text-sm text-amber-800">
            El servicio pudo haber recibido la factura #{formattedNumber}. Para
            evitar cobros duplicados, no se permite editarla; usa{" "}
            <strong>Reintentar</strong> con la misma factura.
          </p>
          {actionError && (
            <p className="text-sm font-medium text-rose-700">{actionError}</p>
          )}
          <button
            type="button"
            onClick={handleRetry}
            disabled={isBusy}
            className="mt-1 w-full rounded-xl bg-amber-600 px-4 py-3 text-sm font-semibold text-white hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isBusy ? "Reintentando..." : "Reintentar"}
          </button>
        </div>
      )}

      {invoice.status !== "rejected" && (
        <div className="space-y-4">
          <div className="text-sm">
            <span className="text-slate-500">Cliente: </span>
            <span className="font-semibold text-slate-900">
              {invoice.clientName}
            </span>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Detalle
            </h3>
            <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200">
              {invoice.lines.map((line) => (
                <li
                  key={line.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 text-sm"
                >
                  <div>
                    <p className="font-medium text-slate-900">
                      {line.description}
                    </p>
                    <p className="text-xs text-slate-500">
                      {line.quantity} × {formatRD(line.unitPriceCents)}
                    </p>
                  </div>
                  <span className="font-semibold text-slate-900">
                    {formatRD(Math.round(line.quantity * line.unitPriceCents))}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1 text-sm">
            {invoice.discountCents > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>Descuento</span>
                <span>-{formatRD(invoice.discountCents)}</span>
              </div>
            )}
            <div className="flex justify-between text-slate-700">
              <span>Subtotal</span>
              <span>{formatRD(invoice.subtotalCents)}</span>
            </div>
            <div className="flex justify-between text-slate-700">
              <span>ITBIS (18 %)</span>
              <span>{formatRD(invoice.itbisCents)}</span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-1.5 font-bold text-slate-900">
              <span>Total</span>
              <span>{formatRD(invoice.totalCents)}</span>
            </div>
          </div>
        </div>
      )}

      {invoice.status === "rejected" && (
        <div className="space-y-3 border-t border-slate-200 pt-4">
          <h3 className="text-sm font-semibold text-slate-900">
            Corregir y reenviar factura #{formattedNumber}
          </h3>
          <DraftEditor
            draft={correctionDraft}
            onChange={setCorrectionDraft}
            onSubmit={handleCorrectAndResend}
            isSubmitting={isBusy}
            submitLabel="Corregir y reenviar"
            submitError={actionError}
          />
        </div>
      )}

      <div className="flex flex-col gap-2 border-t border-slate-200 pt-4 sm:flex-row">
        <Link
          href={`/facturas/${invoice.id}`}
          className="flex-1 rounded-xl border border-slate-300 px-4 py-2.5 text-center text-sm font-medium text-slate-800 hover:bg-slate-50"
        >
          Ver detalle completo
        </Link>
        <button
          type="button"
          onClick={onNewInvoice}
          disabled={isBusy}
          className="flex-1 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
        >
          Nueva factura
        </button>
      </div>
    </section>
  );
}
