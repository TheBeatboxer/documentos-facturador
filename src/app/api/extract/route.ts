import { NextResponse } from "next/server";
import { getExtractor } from "@/ai/extractor";
import { extractRequestSchema } from "@/ai/schema";
import { analyzeOrderWarnings } from "@/domain/order-warnings";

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

  const parsed = extractRequestSchema.safeParse(body);
  if (!parsed.success) {
    const message =
      parsed.error.issues[0]?.message ?? "El texto del pedido es inválido.";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  const extractor = getExtractor();
  const draft = await extractor.extract(parsed.data.text);
  const blockingWarnings = analyzeOrderWarnings(parsed.data.text, draft);
  return NextResponse.json({ ...draft, blockingWarnings });
}
