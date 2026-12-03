import { NextRequest, NextResponse } from "next/server";
import { searchWorldBankIndicators } from "@/lib/server/worldBank";
import { checkRateLimit, getClientIdentifier } from "@/lib/server/rateLimit";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const ip = getClientIdentifier(req.headers);
  const rl = await checkRateLimit({
    namespace: "worldbank-search",
    identifier: ip,
    windowSeconds: 60,
    maxRequestsPerWindow: 30,
    dailyGlobalLimit: 5000,
  });

  if (!rl.allowed) {
    return NextResponse.json(
      { ok: false, message: "잠시 검색 요청이 많습니다. 1분 후 다시 시도해 주세요." },
      { status: 429 }
    );
  }

  const q = (req.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 80);
  if (q.length < 1) {
    return NextResponse.json(
      { ok: false, message: "검색할 주제 키워드를 입력해 주세요." },
      { status: 400 }
    );
  }

  const data = await searchWorldBankIndicators(q, 18);
  return NextResponse.json(
    { ok: true, data },
    {
      headers: {
        "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
      },
    }
  );
}
