"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { InvoiceDetail } from "@/db/invoices";
import { InvoiceResultCard } from "./InvoiceResultCard";

export function InvoiceDetailClient({
  initialInvoice,
}: {
  initialInvoice: InvoiceDetail;
}) {
  const [invoice, setInvoice] = useState<InvoiceDetail>(initialInvoice);
  const router = useRouter();

  return (
    <div className="space-y-5">
      <InvoiceResultCard
        invoice={invoice}
        onUpdated={(next) => {
          setInvoice(next);
          router.refresh();
        }}
        onNewInvoice={() => router.push("/facturar")}
      />

      {invoice.attempts.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">
            Historial de envíos ({invoice.attempts.length})
          </h3>
          <ul className="divide-y divide-slate-200 text-xs">
            {invoice.attempts.map((attempt) => (
              <li
                key={attempt.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2"
              >
                <span className="font-semibold text-slate-800">
                  {attempt.result}
                </span>
                <span className="text-slate-600">{attempt.detail ?? "—"}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
