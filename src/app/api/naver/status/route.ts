import { NextResponse } from "next/server";
import { getNaverApiConfigStatus } from "@/lib/server/naverApiHub";

export const dynamic = "force-dynamic";

export async function GET() {
  const status = getNaverApiConfigStatus();
  return NextResponse.json(status, {
    headers: { "Cache-Control": "no-store" },
  });
}
