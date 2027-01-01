import { FacturarClient } from "@/components/FacturarClient";
import { Navbar } from "@/components/Navbar";

export default function FacturarPage() {
  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar active="facturar" />
      <main className="mx-auto max-w-2xl px-4 py-6 sm:py-8">
        <FacturarClient />
      </main>
    </div>
  );
}
