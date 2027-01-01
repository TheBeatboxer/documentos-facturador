"use client";

import { useState } from "react";
import type { ExtractionResult } from "@/ai/schema";
import type { InvoiceDetail } from "@/db/invoices";
import type { OrderWarning } from "@/domain/order-warnings";
import {
  formatInvoiceNumber,
  parseDiscountPercent,
  parsePositiveDecimal,
  type DraftState,
} from "@/lib/invoice-ui";
import { DraftEditor } from "./DraftEditor";
import { InvoiceResultCard } from "./InvoiceResultCard";

function createBlankDraft(): DraftState {
  return {
    idempotencyKey: crypto.randomUUID(),
    cliente: "",
    lineas: [
      {
        id: crypto.randomUUID(),
        descripcion: "",
        cantidadText: "1",
        precioText: "",
      },
    ],
    descuentoText: "0",
    modoItbis: null,
    simMode: "automatico",
  };
}

function extractionToDraft(
  extraction: ExtractionResult,
  existingIdempotencyKey: string
): DraftState {
  const lineas =
    extraction.lineas.length > 0
      ? extraction.lineas.map((line) => ({
          id: crypto.randomUUID(),
          descripcion: line.descripcion ?? "",
          cantidadText: line.cantidad !== null ? String(line.cantidad) : "",
          precioText:
            line.precioUnitario !== null ? String(line.precioUnitario) : "",
        }))
      : [
          {
            id: crypto.randomUUID(),
            descripcion: "",
            cantidadText: "1",
            precioText: "",
          },
        ];

  return {
    idempotencyKey: existingIdempotencyKey,
    cliente: extraction.cliente ?? "",
    lineas,
    descuentoText: String(extraction.descuentoPorcentaje ?? 0),
    modoItbis: extraction.modoItbis,
    simMode: "automatico",
  };
}

export function FacturarClient() {
  const [orderText, setOrderText] = useState("");
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [extractionMeta, setExtractionMeta] = useState<{
    esPedido: boolean;
    faltantes: string[];
    advertencias: string[];
    fallbackManual?: boolean;
    errorMensaje?: string;
  } | null>(null);

  const [draft, setDraft] = useState<DraftState | null>(null);
  const [blockingWarnings, setBlockingWarnings] = useState<
    (OrderWarning & { resolved: boolean })[]
  >([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [duplicateNotice, setDuplicateNotice] = useState<{
    existingNumber: number;
    message: string;
  } | null>(null);
  const [confirmedInvoice, setConfirmedInvoice] =
    useState<InvoiceDetail | null>(null);

  const handleExtract = async () => {
    if (!orderText.trim() || isExtracting) return;
    setIsExtracting(true);
    setExtractError(null);
    setDuplicateNotice(null);
    setSubmitError(null);

    try {
      const res = await fetch("/api/extract", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text: orderText }),
      });
      const data = await res.json();
      if (!res.ok) {
        setExtractError(data.error ?? "No se pudo procesar el pedido.");
        return;
      }

      const extraction = data as ExtractionResult;
      const key = draft?.idempotencyKey ?? crypto.randomUUID();
      setExtractionMeta({
        esPedido: extraction.esPedido,
        faltantes: extraction.faltantes ?? [],
        advertencias: extraction.advertencias ?? [],
        fallbackManual: extraction.fallbackManual,
        errorMensaje: extraction.errorMensaje,
      });
      setBlockingWarnings(
        (extraction.blockingWarnings ?? []).map((w) => ({
          ...w,
          resolved: false,
        }))
      );
      setDraft(extractionToDraft(extraction, key));
    } catch {
      setExtractError(
        "No pudimos comunicarnos con el servidor. Puedes llenar el borrador a mano."
      );
      setDraft((prev) => prev ?? createBlankDraft());
    } finally {
      setIsExtracting(false);
    }
  };

  const handleManualDraft = () => {
    setExtractError(null);
    setExtractionMeta(null);
    setBlockingWarnings([]);
    setDuplicateNotice(null);
    setSubmitError(null);
    setDraft((prev) => prev ?? createBlankDraft());
  };

  const resolveWarning = (
    warningId: string,
    patchDraft?: (current: DraftState) => DraftState
  ) => {
    if (patchDraft) {
      setDraft((prev) => (prev ? patchDraft(prev) : prev));
    }
    setBlockingWarnings((prev) =>
      prev.map((w) => (w.id === warningId ? { ...w, resolved: true } : w))
    );
  };

  const submitDraft = async (confirmDuplicate: boolean) => {
    if (!draft || isSubmitting) return;
    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const res = await fetch("/api/invoices", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          idempotencyKey: draft.idempotencyKey,
          clientName: draft.cliente.trim(),
          lines: draft.lineas.map((l) => ({
            description: l.descripcion.trim(),
            quantity: parsePositiveDecimal(l.cantidadText) ?? 0,
            unitPriceCents: Math.round(
              (parsePositiveDecimal(l.precioText) ?? 0) * 100
            ),
          })),
          discountPercent: parseDiscountPercent(draft.descuentoText) ?? 0,
          itbisMode: draft.modoItbis,
          simMode: draft.simMode,
          confirmDuplicate,
        }),
      });

      const data = await res.json();
      if (res.status === 409 && data.code === "POSSIBLE_DUPLICATE") {
        setDuplicateNotice({
          existingNumber: data.existingNumber,
          message:
            data.error ??
            `Posible factura duplicada (similar a la factura #${formatInvoiceNumber(data.existingNumber)}).`,
        });
        return;
      }

      if (!res.ok) {
        setSubmitError(data.error ?? "No se pudo confirmar la factura.");
        return;
      }

      setDuplicateNotice(null);
      setConfirmedInvoice(data.invoice);
    } catch {
      setSubmitError("Error de red al confirmar la factura.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetAll = () => {
    setOrderText("");
    setExtractError(null);
    setExtractionMeta(null);
    setBlockingWarnings([]);
    setDraft(null);
    setDuplicateNotice(null);
    setSubmitError(null);
    setConfirmedInvoice(null);
  };

  if (confirmedInvoice) {
    return (
      <InvoiceResultCard
        invoice={confirmedInvoice}
        onUpdated={setConfirmedInvoice}
        onNewInvoice={handleResetAll}
      />
    );
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6 space-y-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Nuevo pedido por mensaje
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Pega el texto tal como llegó por WhatsApp. La IA extrae los datos
            para que los revises antes de confirmar.
          </p>
        </div>

        <div>
          <label
            htmlFor="order-text"
            className="block text-sm font-medium text-slate-800"
          >
            Mensaje del pedido
          </label>
          <textarea
            id="order-text"
            rows={4}
            maxLength={1000}
            value={orderText}
            onChange={(e) => setOrderText(e.target.value)}
            disabled={isExtracting || isSubmitting}
            placeholder="Ej. Factúrale a Muebles Sol 2 sillas a RD$1,500 cada una y 1 mesa a RD$4,000, más ITBIS."
            className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
          <div className="mt-1 flex justify-between text-xs text-slate-500">
            <span>Se envía sin correcciones automáticas.</span>
            <span>{orderText.length} / 1000</span>
          </div>
        </div>

        {extractError && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"
          >
            {extractError}
          </div>
        )}

        <div className="flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={handleExtract}
            disabled={!orderText.trim() || isExtracting || isSubmitting}
            className="flex-1 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600"
          >
            {isExtracting ? "Extrayendo datos..." : "Extraer pedido"}
          </button>
          <button
            type="button"
            onClick={handleManualDraft}
            disabled={isExtracting || isSubmitting}
            className="rounded-xl border border-slate-300 px-4 py-3 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50"
          >
            Llenar borrador a mano
          </button>
        </div>
      </section>

      {extractionMeta && (
        <section className="space-y-3">
          {extractionMeta.fallbackManual && extractionMeta.errorMensaje && (
            <div
              role="alert"
              className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"
            >
              {extractionMeta.errorMensaje}
            </div>
          )}

          {!extractionMeta.esPedido && (
            <div
              role="alert"
              className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"
            >
              <p className="font-semibold">
                Este mensaje no parece un pedido completo para facturar.
              </p>
              <p className="mt-1 text-xs">
                Conservamos tu texto arriba. Puedes editar el mensaje o completar
                el borrador manualmente abajo.
              </p>
            </div>
          )}

          {extractionMeta.faltantes.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              <p className="font-semibold">Datos faltantes detectados:</p>
              <ul className="mt-1 list-disc pl-5 text-xs space-y-0.5">
                {extractionMeta.faltantes.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          )}

          {extractionMeta.advertencias.length > 0 && (
            <div className="rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-900">
              <p className="font-semibold">Advertencias:</p>
              <ul className="mt-1 list-disc pl-5 text-xs space-y-0.5">
                {extractionMeta.advertencias.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {draft && (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
            <h2 className="text-lg font-bold text-slate-900">
              Borrador editable
            </h2>
            <span className="text-xs text-slate-500">
              Aún no consume número
            </span>
          </div>

          {duplicateNotice && (
            <div
              role="alert"
              className="rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-3"
            >
              <p className="text-sm font-semibold text-amber-950">
                {duplicateNotice.message}
              </p>
              <p className="text-xs text-amber-900">
                Ya existe una factura con el mismo cliente, líneas, descuento e
                ITBIS. ¿Deseas confirmar esta factura de todos modos?
              </p>
              <div className="flex flex-col gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={() => submitDraft(true)}
                  disabled={isSubmitting}
                  className="flex-1 rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
                >
                  {isSubmitting
                    ? "Confirmando..."
                    : "Confirmar de todos modos"}
                </button>
                <button
                  type="button"
                  onClick={() => setDuplicateNotice(null)}
                  disabled={isSubmitting}
                  className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancelar
                </button>
              </div>
            </div>
          )}

          {blockingWarnings.some((w) => !w.resolved) && (
            <div className="space-y-3">
              {blockingWarnings
                .filter((w) => !w.resolved)
                .map((w) => (
                  <div
                    key={w.id}
                    role="alert"
                    className="rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-2.5 text-sm text-amber-950"
                  >
                    <p className="font-semibold">
                      Requiere confirmación antes de enviar
                    </p>
                    <p className="text-xs leading-relaxed">{w.message}</p>

                    {w.type === "total_vs_unit" && (
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <button
                          type="button"
                          onClick={() => resolveWarning(w.id)}
                          className="rounded-lg border border-amber-400 bg-white px-3 py-2 text-xs font-semibold text-amber-950 hover:bg-amber-100"
                        >
                          Es precio unitario
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            resolveWarning(w.id, (prev) => ({
                              ...prev,
                              lineas: prev.lineas.map((line, idx) =>
                                idx === w.lineIndex
                                  ? {
                                      ...line,
                                      precioText: (
                                        w.amount / w.quantity
                                      ).toFixed(2),
                                    }
                                  : line
                              ),
                            }))
                          }
                          className="rounded-lg bg-amber-600 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-700"
                        >
                          Es el total (dividir entre {w.quantity})
                        </button>
                      </div>
                    )}

                    {w.type === "ambiguous_dot_thousands" && (
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <button
                          type="button"
                          onClick={() =>
                            resolveWarning(w.id, (prev) => ({
                              ...prev,
                              lineas:
                                w.lineIndex === null
                                  ? prev.lineas
                                  : prev.lineas.map((line, idx) =>
                                      idx === w.lineIndex
                                        ? {
                                            ...line,
                                            precioText: String(
                                              w.thousandsValue
                                            ),
                                          }
                                        : line
                                    ),
                            }))
                          }
                          className="rounded-lg bg-amber-600 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-700"
                        >
                          Usar {w.thousandsValue.toLocaleString("en-US")} (miles)
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            resolveWarning(w.id, (prev) => ({
                              ...prev,
                              lineas:
                                w.lineIndex === null
                                  ? prev.lineas
                                  : prev.lineas.map((line, idx) =>
                                      idx === w.lineIndex
                                        ? {
                                            ...line,
                                            precioText: w.decimalValue.toFixed(2),
                                          }
                                        : line
                                    ),
                            }))
                          }
                          className="rounded-lg border border-amber-400 bg-white px-3 py-2 text-xs font-semibold text-amber-950 hover:bg-amber-100"
                        >
                          Usar {w.decimalValue.toFixed(2)} (decimal)
                        </button>
                      </div>
                    )}

                    {w.type === "foreign_currency" && (
                      <button
                        type="button"
                        onClick={() => resolveWarning(w.id)}
                        className="rounded-lg bg-amber-600 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-700"
                      >
                        Ya escribí los precios en RD$
                      </button>
                    )}

                    {w.type === "discount_out_of_range" && (
                      <button
                        type="button"
                        onClick={() =>
                          resolveWarning(w.id, (prev) => ({
                            ...prev,
                            descuentoText: "0",
                          }))
                        }
                        className="rounded-lg bg-amber-600 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-700"
                      >
                        Entendido, continuar sin ese descuento
                      </button>
                    )}
                  </div>
                ))}
            </div>
          )}

          <DraftEditor
            draft={draft}
            onChange={(next) => {
              setDraft(next);
              setDuplicateNotice(null);
            }}
            onSubmit={() => submitDraft(false)}
            isSubmitting={isSubmitting}
            submitLabel="Confirmar y enviar"
            submitError={submitError}
            unresolvedWarningsCount={
              blockingWarnings.filter((w) => !w.resolved).length
            }
          />
        </section>
      )}
    </div>
  );
}
