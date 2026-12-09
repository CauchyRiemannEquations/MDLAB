import { NextRequest, NextResponse } from "next/server";
import { fetchOwidChartData, OwidDataQuerySchema } from "@/lib/server/owid";
import { checkRateLimit, getClientIdentifier } from "@/lib/server/rateLimit";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const ip = getClientIdentifier(req.headers);
  const rl = await checkRateLimit({
    namespace: "owid-data",
    identifier: ip,
    windowSeconds: 60,
    maxRequestsPerWindow: 30,
    dailyGlobalLimit: 4000,
  });

  if (!rl.allowed) {
    return NextResponse.json(
      {
        ok: false,
        code: "RATE_LIMITED",
        message: "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.",
      },
      { status: 429 }
    );
  }

  const sp = req.nextUrl.searchParams;
  const rawEntities = (sp.get("entities") ?? "AUTO")
    .split(",")
    .map((e) => e.trim())
    .filter(Boolean);

  const parsed = OwidDataQuerySchema.safeParse({
    slug: sp.get("slug") ?? "",
    entities: rawEntities,
    startYear: sp.get("startYear") ?? 2000,
    endYear: sp.get("endYear") ?? 2025,
    column: sp.get("column") || undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        code: "INVALID_PARAMS",
        message: parsed.error.issues[0]?.message ?? "조회 조건을 확인해 주세요.",
      },
      { status: 400 }
    );
  }

  const result = await fetchOwidChartData(parsed.data);
  if (!result.ok) {
    return NextResponse.json(result, { status: result.status });
  }

  return NextResponse.json(
    { ok: true, data: result.data },
    {
      headers: {
        "Cache-Control": "public, max-age=1800, s-maxage=3600",
      },
    }
  );
}
