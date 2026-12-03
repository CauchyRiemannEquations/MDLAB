import { NextRequest, NextResponse } from "next/server";
import {
  fetchWorldBankSeries,
  WorldBankRequestSchema,
} from "@/lib/server/worldBank";
import { checkRateLimit, getClientIdentifier } from "@/lib/server/rateLimit";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const ip = getClientIdentifier(req.headers);
  const rl = await checkRateLimit({
    namespace: "worldbank",
    identifier: ip,
    windowSeconds: 60,
    maxRequestsPerWindow: 30,
    dailyGlobalLimit: 5000,
  });

  if (!rl.allowed) {
    return NextResponse.json(
      {
        ok: false,
        code: "RATE_LIMITED",
        message: "잠시 요청이 많습니다. 1분 후 다시 시도해 주세요.",
      },
      { status: 429 }
    );
  }

  const sp = req.nextUrl.searchParams;
  const countriesParam = (sp.get("countries") ?? "KOR")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const parsed = WorldBankRequestSchema.safeParse({
    indicator: sp.get("indicator") ?? "",
    countries: countriesParam,
    startYear: sp.get("startYear") ?? 2000,
    endYear: sp.get("endYear") ?? 2024,
    label: sp.get("label") ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        code: "INVALID_PARAMS",
        message:
          parsed.error.issues[0]?.message ?? "요청 파라미터를 확인해 주세요.",
      },
      { status: 400 }
    );
  }

  const result = await fetchWorldBankSeries(parsed.data);
  if (!result.ok) {
    return NextResponse.json(result, { status: result.status });
  }

  return NextResponse.json(
    { ok: true, data: result.data },
    {
      headers: {
        "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
      },
    }
  );
}
