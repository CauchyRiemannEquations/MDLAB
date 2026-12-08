import { NextRequest, NextResponse } from "next/server";
import {
  fetchNaverSearchTrend,
  TrendRequestSchema,
} from "@/lib/server/naverApiHub";
import { checkRateLimit, getClientIdentifier } from "@/lib/server/rateLimit";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const ip = getClientIdentifier(req.headers);
  const perMinuteLimit = Math.max(
    1,
    Number(process.env.NAVER_RATE_LIMIT_PER_MIN ?? "15") || 15
  );
  const dailyLimit = Math.max(
    10,
    Number(process.env.NAVER_DAILY_LIMIT ?? "600") || 600
  );

  const rl = await checkRateLimit({
    namespace: "naver-trend",
    identifier: ip,
    windowSeconds: 60,
    maxRequestsPerWindow: perMinuteLimit,
    dailyGlobalLimit: dailyLimit,
  });

  if (!rl.allowed) {
    const msg =
      rl.reason === "DAILY_QUOTA_EXCEEDED"
        ? "오늘의 검색어 트렌드 API 일일 호출 한도에 도달했습니다. World Bank 통계 또는 CSV/XLSX 업로드를 이용해 주세요."
        : "짧은 시간에 너무 많은 요청을 보냈습니다. 1분 후 다시 시도해 주세요.";
    return NextResponse.json(
      { ok: false, code: "RATE_LIMITED", message: msg },
      {
        status: 429,
        headers: {
          "Retry-After": String(
            Math.max(1, Math.ceil((rl.resetAtMs - Date.now()) / 1000))
          ),
        },
      }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { ok: false, code: "INVALID_PARAMS", message: "요청 본문(JSON) 형식이 올바르지 않습니다." },
      { status: 400 }
    );
  }

  const parsed = TrendRequestSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? "요청 파라미터를 확인해 주세요.";
    return NextResponse.json(
      { ok: false, code: "INVALID_PARAMS", message: firstIssue },
      { status: 400 }
    );
  }

  const result = await fetchNaverSearchTrend(parsed.data);
  if (!result.ok) {
    return NextResponse.json(result, { status: result.status });
  }

  return NextResponse.json(
    { ok: true, data: result.data },
    {
      headers: {
        "Cache-Control": "no-store",
        "X-RateLimit-Remaining": String(rl.remaining),
      },
    }
  );
}
