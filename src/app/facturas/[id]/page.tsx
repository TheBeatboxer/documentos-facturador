import Link from "next/link";
import { notFound } from "next/navigation";
import { uuidParamSchema } from "@/app/api/invoices/schemas";
import { InvoiceDetailClient } from "@/components/InvoiceDetailClient";
import { Navbar } from "@/components/Navbar";
import { getInvoiceById } from "@/db/invoices";

export const dynamic = "force-dynamic";

export default async function FacturaDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const parsed = uuidParamSchema.safeParse(id);
  if (!parsed.success) {
    notFound();
  }

  const invoice = await getInvoiceById(parsed.data);
  if (!invoice) {
    notFound();
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar active="facturas" />
      <main className="mx-auto max-w-2xl px-4 py-6 sm:py-8 space-y-4">
        <Link
          href="/facturas"
          className="inline-flex items-center text-sm font-medium text-blue-700 hover:underline"
        >
          ← Volver al historial
        </Link>
        <InvoiceDetailClient initialInvoice={invoice} />
      </main>
    </div>
  );
}
