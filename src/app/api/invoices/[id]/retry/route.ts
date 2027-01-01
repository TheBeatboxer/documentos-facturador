import { NextResponse } from "next/server";
import { retryNoResponseInvoice } from "@/db/invoices";
import { handleInvoiceApiError } from "../../http";
import { uuidParamSchema } from "../../schemas";

export async function POST(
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
    const invoice = await retryNoResponseInvoice(parsedId.data);
    return NextResponse.json({ invoice });
  } catch (error) {
    return handleInvoiceApiError(error);
  }
}
