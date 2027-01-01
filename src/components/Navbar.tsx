import Link from "next/link";

export function Navbar({ active }: { active?: "inicio" | "facturar" | "facturas" }) {
  const linkClass = (isActive: boolean) =>
    `rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
      isActive
        ? "bg-blue-600 text-white"
        : "text-slate-700 hover:bg-slate-100"
    }`;

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-2 px-4 py-3">
        <Link
          href="/"
          className="text-base font-bold text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
        >
          Facturador
        </Link>
        <nav aria-label="Navegación principal" className="flex items-center gap-1">
          <Link href="/" className={linkClass(active === "inicio")}>
            Inicio
          </Link>
          <Link href="/facturar" className={linkClass(active === "facturar")}>
            Facturar
          </Link>
          <Link href="/facturas" className={linkClass(active === "facturas")}>
            Historial
          </Link>
        </nav>
      </div>
    </header>
  );
}
