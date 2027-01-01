import { NextResponse } from "next/server";
import { createAndSendInvoice, listInvoices } from "@/db/invoices";
import { handleInvoiceApiError } from "./http";
import { createInvoiceSchema } from "./schemas";

export async function GET(): Promise<NextResponse> {
  try {
    const invoices = await listInvoices();
    return NextResponse.json({ invoices });
  } catch (error) {
    return handleInvoiceApiError(error);
  }
}

export async function POST(request: Request): Promise<NextResponse> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Cuerpo JSON inválido." },
      { status: 400 }
    );
  }

  const parsed = createInvoiceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Datos de factura inválidos.",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  try {
    const result = await createAndSendInvoice(parsed.data);
    return NextResponse.json(
      {
        invoice: result.invoice,
        idempotentReplay: result.kind === "existing",
      },
      { status: result.kind === "created" ? 201 : 200 }
    );
  } catch (error) {
    return handleInvoiceApiError(error);
  }
}
