import { NextRequest, NextResponse } from "next/server";
import {
  fetchNaverNews,
  NewsRequestSchema,
} from "@/lib/server/naverApiHub";
import { checkRateLimit, getClientIdentifier } from "@/lib/server/rateLimit";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const ip = getClientIdentifier(req.headers);
  const perMinuteLimit = Math.max(
    1,
    Number(process.env.NAVER_NEWS_RATE_LIMIT_PER_MIN ?? "20") || 20
  );
  const dailyLimit = Math.max(
    10,
    Number(process.env.NAVER_NEWS_DAILY_LIMIT ?? "1000") || 1000
  );

  const rl = await checkRateLimit({
    namespace: "naver-news",
    identifier: ip,
    windowSeconds: 60,
    maxRequestsPerWindow: perMinuteLimit,
    dailyGlobalLimit: dailyLimit,
  });

  if (!rl.allowed) {
    const msg =
      rl.reason === "DAILY_QUOTA_EXCEEDED"
        ? "오늘의 뉴스 검색 API 호출 한도에 도달했습니다."
        : "뉴스 검색 요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.";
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

  const sp = req.nextUrl.searchParams;
  const parsed = NewsRequestSchema.safeParse({
    query: sp.get("query") ?? "",
    display: sp.get("display") ?? 15,
    start: sp.get("start") ?? 1,
    sort: sp.get("sort") ?? "sim",
  });

  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? "뉴스 검색 파라미터가 올바르지 않습니다.";
    return NextResponse.json(
      { ok: false, code: "INVALID_PARAMS", message: firstIssue },
      { status: 400 }
    );
  }

  const result = await fetchNaverNews(parsed.data);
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
