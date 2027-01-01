import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { listInvoices } from "@/db/invoices";
import { formatRD } from "@/domain/money";
import { formatInvoiceNumber, STATUS_META } from "@/lib/invoice-ui";

export const dynamic = "force-dynamic";

export default async function FacturasPage() {
  const invoices = await listInvoices();

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar active="facturas" />
      <main className="mx-auto max-w-3xl px-4 py-6 sm:py-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Historial de facturas
            </h1>
            <p className="text-sm text-slate-600">
              Facturas confirmadas y su estado ante el servicio simulado.
            </p>
          </div>
          <Link
            href="/facturar"
            className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Nueva factura
          </Link>
        </div>

        {invoices.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-3">
            <p className="text-sm text-slate-600">
              Todavía no hay facturas confirmadas.
            </p>
            <Link
              href="/facturar"
              className="inline-block rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Crear primera factura
            </Link>
          </div>
        ) : (
          <ul className="space-y-3">
            {invoices.map((inv) => {
              const meta = STATUS_META[inv.status];
              return (
                <li key={inv.id}>
                  <Link
                    href={`/facturas/${inv.id}`}
                    className="block rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-colors hover:border-blue-300 hover:bg-blue-50/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-500">
                          #{formatInvoiceNumber(inv.number)}
                        </p>
                        <p className="truncate text-base font-bold text-slate-900">
                          {inv.clientName}
                        </p>
                      </div>
                      <div className="text-right space-y-1">
                        <p className="text-base font-bold text-slate-900">
                          {formatRD(inv.totalCents)}
                        </p>
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.className}`}
                        >
                          {meta.label}
                        </span>
                      </div>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </main>
    </div>
  );
}
