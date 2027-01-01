import { NextResponse } from "next/server";
import { getInvoiceById, updateRejectedAndSendInvoice } from "@/db/invoices";
import { handleInvoiceApiError } from "../http";
import { updateRejectedInvoiceSchema, uuidParamSchema } from "../schemas";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  const { id } = await context.params;
  const parsedId = uuidParamSchema.safeParse(id);
  if (!parsedId.success) {
    return NextResponse.json(
      { error: "Identificador de factura inválido." },
      { status: 400 }
    );
  }

  try {
    const invoice = await getInvoiceById(parsedId.data);
    if (!invoice) {
      return NextResponse.json(
        { error: "Factura no encontrada." },
        { status: 404 }
      );
    }
    return NextResponse.json({ invoice });
  } catch (error) {
    return handleInvoiceApiError(error);
  }
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  const { id } = await context.params;
  const parsedId = uuidParamSchema.safeParse(id);
  if (!parsedId.success) {
    return NextResponse.json(
      { error: "Identificador de factura inválido." },
      { status: 400 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Cuerpo JSON inválido." },
      { status: 400 }
    );
  }

  const parsed = updateRejectedInvoiceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Datos de corrección inválidos.",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  try {
    const invoice = await updateRejectedAndSendInvoice(
      parsedId.data,
      parsed.data
    );
    return NextResponse.json({ invoice });
  } catch (error) {
    return handleInvoiceApiError(error);
  }
}
