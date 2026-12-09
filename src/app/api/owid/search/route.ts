import { NextRequest, NextResponse } from "next/server";
import { OwidSearchQuerySchema, searchOwidCharts } from "@/lib/server/owid";
import { checkRateLimit, getClientIdentifier } from "@/lib/server/rateLimit";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const ip = getClientIdentifier(req.headers);
  const rl = await checkRateLimit({
    namespace: "owid-search",
    identifier: ip,
    windowSeconds: 60,
    maxRequestsPerWindow: 40,
    dailyGlobalLimit: 6000,
  });

  if (!rl.allowed) {
    return NextResponse.json(
      {
        ok: false,
        code: "RATE_LIMITED",
        message: "잠시 후 다시 검색해 주세요.",
      },
      { status: 429 }
    );
  }

  const sp = req.nextUrl.searchParams;
  const parsed = OwidSearchQuerySchema.safeParse({
    q: sp.get("q") ?? "",
    limit: sp.get("limit") ?? 15,
  });

  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        code: "INVALID_PARAMS",
        message: parsed.error.issues[0]?.message ?? "검색어를 입력해 주세요.",
      },
      { status: 400 }
    );
  }

  const data = await searchOwidCharts(parsed.data.q, parsed.data.limit);
  return NextResponse.json(
    { ok: true, data },
    {
      headers: {
        "Cache-Control": "public, max-age=1800, s-maxage=3600",
      },
    }
  );
}
