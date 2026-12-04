import { NextResponse } from "next/server";
import { getGeminiHintStatus } from "@/lib/server/geminiHint";

export const dynamic = "force-dynamic";

export async function GET() {
  const status = getGeminiHintStatus();
  return NextResponse.json(
    { enabled: status.enabled },
    { headers: { "Cache-Control": "no-store" } }
  );
}
