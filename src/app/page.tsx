import Link from "next/link";
import { Navbar } from "@/components/Navbar";

const BENEFITS = [
  {
    title: "De mensaje informal a borrador listo",
    description:
      "Pega el pedido tal como lo recibiste por WhatsApp y la IA extrae cliente, productos, precios y modo de ITBIS para que no tengas que digitar todo desde cero.",
  },
  {
    title: "Control total antes de confirmar",
    description:
      "Revisa, corrige o completa los datos faltantes en el borrador. Los montos, el ITBIS (18 %) y el número consecutivo se calculan con exactitud en el servidor.",
  },
  {
    title: "Protección ante errores y duplicados",
    description:
      "Si el servicio no responde puedes reintentar con la misma factura sin duplicarla; si la rechaza, la corriges y reenvías conservando su número.",
  },
];

const STEPS = [
  {
    step: "1",
    title: "Pega el pedido",
    description:
      "Escribe o pega el mensaje del cliente con sus productos, cantidades, precios y condiciones.",
  },
  {
    step: "2",
    title: "Revisa el borrador",
    description:
      "Verifica lo que extrajo la IA, completa cualquier campo faltante y ajusta el descuento o el ITBIS.",
  },
  {
    step: "3",
    title: "Confirma y envía",
    description:
      "La app asigna el número consecutivo, guarda la factura y la envía al servicio externo simulado.",
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Navbar active="inicio" />

      <main className="mx-auto max-w-4xl px-4 py-8 sm:py-14 space-y-12">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
          <div className="inline-flex items-center rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-medium text-blue-800">
            Demostración con servicio externo simulado (no conectado a la DGII)
          </div>

          <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Convierte pedidos de WhatsApp en facturas listas en segundos
          </h1>

          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
            Pega un pedido escrito de forma informal, revisa el borrador que
            prepara la IA, calcula el ITBIS automáticamente y envía la factura
            sin perder el control de la numeración.
          </p>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Link
              href="/facturar"
              className="inline-flex items-center justify-center rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              Entrar
            </Link>
            <Link
              href="/facturas"
              className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              Ver historial de facturas
            </Link>
          </div>
        </section>

        <section aria-labelledby="beneficios-titulo" className="space-y-4">
          <h2
            id="beneficios-titulo"
            className="text-lg font-bold text-slate-900 sm:text-xl"
          >
            Beneficios principales
          </h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {BENEFITS.map((item) => (
              <article
                key={item.title}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <h3 className="text-base font-semibold text-blue-700">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {item.description}
                </p>
              </article>
            ))}
          </div>
        </section>

        <section aria-labelledby="como-funciona-titulo" className="space-y-4">
          <h2
            id="como-funciona-titulo"
            className="text-lg font-bold text-slate-900 sm:text-xl"
          >
            Cómo funciona
          </h2>
          <ol className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {STEPS.map((item) => (
              <li
                key={item.step}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-blue-600 text-sm font-bold text-white">
                  {item.step}
                </span>
                <h3 className="mt-3 text-base font-semibold text-slate-900">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  {item.description}
                </p>
              </li>
            ))}
          </ol>
        </section>

        <footer className="border-t border-slate-200 pt-6 text-xs text-slate-500">
          Aplicación de demostración. Los envíos se procesan contra un
          simulador local y no generan comprobantes fiscales reales ante la
          DGII.
        </footer>
      </main>
    </div>
  );
}
