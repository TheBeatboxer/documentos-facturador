import { NextResponse } from "next/server";
import {
  DuplicateInvoiceError,
  InvalidInvoiceStateError,
  InvoiceNotFoundError,
} from "@/db/invoices";

/**
 * Convierte errores de dominio/repositorio en respuestas HTTP JSON en español.
 */
export function handleInvoiceApiError(error: unknown): NextResponse {
  if (error instanceof DuplicateInvoiceError) {
    return NextResponse.json(
      {
        error: error.message,
        code: "POSSIBLE_DUPLICATE",
        existingNumber: error.existingNumber,
      },
      { status: 409 }
    );
  }
  if (error instanceof InvoiceNotFoundError) {
    return NextResponse.json({ error: error.message }, { status: 404 });
  }
  if (error instanceof InvalidInvoiceStateError) {
    return NextResponse.json({ error: error.message }, { status: 409 });
  }

  console.error("Error en API de facturas:", error);
  return NextResponse.json(
    { error: "Error interno del servidor." },
    { status: 500 }
  );
}
