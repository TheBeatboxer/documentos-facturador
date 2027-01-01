"use client";

import { calculateInvoiceTotals } from "@/domain/invoice";
import { formatRD, parseAmountToCents, percentToBasisPoints } from "@/domain/money";
import {
  getDraftValidationErrors,
  parseDiscountPercent,
  parsePositiveDecimal,
  sanitizeDecimalInput,
  SIM_MODE_OPTIONS,
  type DraftLineState,
  type DraftState,
} from "@/lib/invoice-ui";
import type { SimMode } from "@/external/simulator";

interface DraftEditorProps {
  draft: DraftState;
  onChange: (next: DraftState) => void;
  onSubmit: () => void;
  isSubmitting: boolean;
  submitLabel: string;
  submitError?: string | null;
  unresolvedWarningsCount?: number;
}

function computePreviewTotals(draft: DraftState) {
  if (!draft.modoItbis) return null;
  const discountPct = parseDiscountPercent(draft.descuentoText);
  if (discountPct === null) return null;

  const parsedLines = [];
  for (const line of draft.lineas) {
    const qty = parsePositiveDecimal(line.cantidadText);
    const price = parsePositiveDecimal(line.precioText);
    if (qty === null || price === null) return null;
    parsedLines.push({
      description: line.descripcion.trim() || "item",
      quantity: qty,
      unitPriceCents: parseAmountToCents(price),
    });
  }
  if (parsedLines.length === 0) return null;

  try {
    return calculateInvoiceTotals({
      lines: parsedLines,
      discountBp: percentToBasisPoints(discountPct),
      itbisMode: draft.modoItbis,
    });
  } catch {
    return null;
  }
}

export function DraftEditor({
  draft,
  onChange,
  onSubmit,
  isSubmitting,
  submitLabel,
  submitError,
  unresolvedWarningsCount = 0,
}: DraftEditorProps) {
  const validationErrors = getDraftValidationErrors(draft);
  const canSubmit =
    validationErrors.length === 0 &&
    unresolvedWarningsCount === 0 &&
    !isSubmitting;
  const preview = computePreviewTotals(draft);

  const updateLine = (index: number, patch: Partial<DraftLineState>) => {
    const nextLines = draft.lineas.map((line, i) =>
      i === index ? { ...line, ...patch } : line
    );
    onChange({ ...draft, lineas: nextLines });
  };

  const addLine = () => {
    onChange({
      ...draft,
      lineas: [
        ...draft.lineas,
        {
          id: crypto.randomUUID(),
          descripcion: "",
          cantidadText: "1",
          precioText: "",
        },
      ],
    });
  };

  const removeLine = (index: number) => {
    if (draft.lineas.length <= 1) return;
    onChange({
      ...draft,
      lineas: draft.lineas.filter((_, i) => i !== index),
    });
  };

  const clientMissing = !draft.cliente.trim();

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (canSubmit) onSubmit();
      }}
      className="space-y-5"
      noValidate
    >
      <div>
        <label
          htmlFor="draft-client"
          className="block text-sm font-medium text-slate-800"
        >
          Cliente *
        </label>
        <input
          id="draft-client"
          type="text"
          value={draft.cliente}
          onChange={(e) => onChange({ ...draft, cliente: e.target.value })}
          disabled={isSubmitting}
          placeholder="Nombre del cliente o negocio"
          className={`mt-1 w-full rounded-lg border px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 ${
            clientMissing
              ? "border-rose-400 bg-rose-50/40 focus:ring-rose-500"
              : "border-slate-300 bg-white focus:ring-blue-600"
          }`}
        />
        {clientMissing && (
          <p className="mt-1 text-xs font-medium text-rose-700">
            Falta el nombre del cliente.
          </p>
        )}
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-800">
            Líneas de la factura
          </h3>
          <button
            type="button"
            onClick={addLine}
            disabled={isSubmitting}
            className="rounded-lg border border-blue-600 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-50"
          >
            + Agregar línea
          </button>
        </div>

        {draft.lineas.map((line, index) => {
          const descMissing = !line.descripcion.trim();
          const qtyInvalid = parsePositiveDecimal(line.cantidadText) === null;
          const priceInvalid = parsePositiveDecimal(line.precioText) === null;
          const qtyVal = parsePositiveDecimal(line.cantidadText);
          const priceVal = parsePositiveDecimal(line.precioText);
          const lineCents =
            qtyVal !== null && priceVal !== null
              ? Math.round(qtyVal * parseAmountToCents(priceVal))
              : null;

          return (
            <div
              key={line.id}
              className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-600">
                  Línea {index + 1}
                </span>
                <button
                  type="button"
                  onClick={() => removeLine(index)}
                  disabled={isSubmitting || draft.lineas.length <= 1}
                  className="text-xs font-medium text-rose-700 hover:underline disabled:text-slate-400 disabled:no-underline"
                >
                  Quitar
                </button>
              </div>

              <div>
                <label
                  htmlFor={`line-desc-${line.id}`}
                  className="block text-xs font-medium text-slate-700"
                >
                  Descripción *
                </label>
                <input
                  id={`line-desc-${line.id}`}
                  type="text"
                  value={line.descripcion}
                  onChange={(e) =>
                    updateLine(index, { descripcion: e.target.value })
                  }
                  disabled={isSubmitting}
                  placeholder="Ej. Sillas de madera o mantenimiento de red"
                  className={`mt-1 w-full rounded-lg border px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 ${
                    descMissing
                      ? "border-rose-400 bg-rose-50/40 focus:ring-rose-500"
                      : "border-slate-300 bg-white focus:ring-blue-600"
                  }`}
                />
                {descMissing && (
                  <p className="mt-1 text-xs font-medium text-rose-700">
                    Falta describir el producto o servicio.
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor={`line-qty-${line.id}`}
                    className="block text-xs font-medium text-slate-700"
                  >
                    Cantidad *
                  </label>
                  <input
                    id={`line-qty-${line.id}`}
                    type="text"
                    inputMode="decimal"
                    value={line.cantidadText}
                    onChange={(e) =>
                      updateLine(index, {
                        cantidadText: sanitizeDecimalInput(e.target.value),
                      })
                    }
                    disabled={isSubmitting}
                    placeholder="1"
                    className={`mt-1 w-full rounded-lg border px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 ${
                      qtyInvalid
                        ? "border-rose-400 bg-rose-50/40 focus:ring-rose-500"
                        : "border-slate-300 bg-white focus:ring-blue-600"
                    }`}
                  />
                </div>

                <div>
                  <label
                    htmlFor={`line-price-${line.id}`}
                    className="block text-xs font-medium text-slate-700"
                  >
                    Precio unitario (RD$) *
                  </label>
                  <input
                    id={`line-price-${line.id}`}
                    type="text"
                    inputMode="decimal"
                    value={line.precioText}
                    onChange={(e) =>
                      updateLine(index, {
                        precioText: sanitizeDecimalInput(e.target.value),
                      })
                    }
                    disabled={isSubmitting}
                    placeholder="0.00"
                    className={`mt-1 w-full rounded-lg border px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 ${
                      priceInvalid
                        ? "border-rose-400 bg-rose-50/40 focus:ring-rose-500"
                        : "border-slate-300 bg-white focus:ring-blue-600"
                    }`}
                  />
                </div>
              </div>

              <div className="text-right text-xs font-medium text-slate-600">
                Importe de línea:{" "}
                <span className="font-semibold text-slate-900">
                  {lineCents !== null ? formatRD(lineCents) : "—"}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="draft-discount"
            className="block text-sm font-medium text-slate-800"
          >
            Descuento (%)
          </label>
          <input
            id="draft-discount"
            type="text"
            inputMode="decimal"
            value={draft.descuentoText}
            onChange={(e) =>
              onChange({
                ...draft,
                descuentoText: sanitizeDecimalInput(e.target.value),
              })
            }
            disabled={isSubmitting}
            placeholder="0"
            className={`mt-1 w-full rounded-lg border px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 ${
              parseDiscountPercent(draft.descuentoText) === null
                ? "border-rose-400 bg-rose-50/40 focus:ring-rose-500"
                : "border-slate-300 bg-white focus:ring-blue-600"
            }`}
          />
        </div>

        <div>
          <label
            htmlFor="draft-sim-mode"
            className="block text-sm font-medium text-slate-800"
          >
            Modo del simulador
          </label>
          <select
            id="draft-sim-mode"
            value={draft.simMode}
            onChange={(e) =>
              onChange({ ...draft, simMode: e.target.value as SimMode })
            }
            disabled={isSubmitting}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            {SIM_MODE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <fieldset
        className={`rounded-xl border p-3 ${
          !draft.modoItbis
            ? "border-rose-400 bg-rose-50/40"
            : "border-slate-200 bg-white"
        }`}
      >
        <legend className="px-1 text-sm font-medium text-slate-800">
          Modo de ITBIS (18 %) *
        </legend>
        <div className="mt-1 flex flex-col gap-2 sm:flex-row sm:gap-6">
          <label className="flex items-center gap-2 text-sm text-slate-800">
            <input
              type="radio"
              name={`itbis-mode-${draft.idempotencyKey}`}
              checked={draft.modoItbis === "mas"}
              onChange={() => onChange({ ...draft, modoItbis: "mas" })}
              disabled={isSubmitting}
              className="h-4 w-4 accent-blue-600"
            />
            Más ITBIS (se suma el 18 %)
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-800">
            <input
              type="radio"
              name={`itbis-mode-${draft.idempotencyKey}`}
              checked={draft.modoItbis === "incluido"}
              onChange={() => onChange({ ...draft, modoItbis: "incluido" })}
              disabled={isSubmitting}
              className="h-4 w-4 accent-blue-600"
            />
            ITBIS incluido (ya está en el precio)
          </label>
        </div>
        {!draft.modoItbis && (
          <p className="mt-1.5 text-xs font-medium text-rose-700">
            Elige si el monto es más ITBIS o con ITBIS incluido.
          </p>
        )}
      </fieldset>

      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1.5 text-sm">
        <div className="flex justify-between text-slate-600">
          <span>Bruto</span>
          <span>{preview ? formatRD(preview.grossCents) : "—"}</span>
        </div>
        <div className="flex justify-between text-slate-600">
          <span>Descuento</span>
          <span>
            {preview ? `-${formatRD(preview.discountCents)}` : "—"}
          </span>
        </div>
        <div className="flex justify-between text-slate-700">
          <span>Subtotal (base imponible)</span>
          <span className="font-medium">
            {preview ? formatRD(preview.subtotalCents) : "—"}
          </span>
        </div>
        <div className="flex justify-between text-slate-700">
          <span>ITBIS (18 %)</span>
          <span className="font-medium">
            {preview ? formatRD(preview.itbisCents) : "—"}
          </span>
        </div>
        <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-slate-900">
          <span>Total</span>
          <span>{preview ? formatRD(preview.totalCents) : "—"}</span>
        </div>
      </div>

      {validationErrors.length > 0 && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800"
        >
          <p className="font-semibold">
            Completa los datos obligatorios para poder confirmar:
          </p>
          <ul className="mt-1 list-disc pl-5 space-y-0.5">
            {validationErrors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {unresolvedWarningsCount > 0 && (
        <div
          role="alert"
          className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-medium text-amber-900"
        >
          Hay {unresolvedWarningsCount}{" "}
          {unresolvedWarningsCount === 1
            ? "aviso pendiente"
            : "avisos pendientes"}{" "}
          por resolver arriba antes de poder confirmar.
        </div>
      )}

      {submitError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-sm text-rose-800"
        >
          {submitError}
        </div>
      )}

      <button
        type="submit"
        disabled={!canSubmit}
        className="w-full rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600"
      >
        {isSubmitting ? "Enviando factura..." : submitLabel}
      </button>
    </form>
  );
}
