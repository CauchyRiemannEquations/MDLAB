import { NextRequest, NextResponse } from "next/server";
import {
  GeminiHintRequestSchema,
  generateGeminiSocraticHint,
} from "@/lib/server/geminiHint";
import { checkRateLimit, getClientIdentifier } from "@/lib/server/rateLimit";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const ip = getClientIdentifier(req.headers);
  const perMinuteLimit = Math.max(
    1,
    Number(process.env.GEMINI_RATE_LIMIT_PER_MIN ?? "6") || 6
  );
  const dailyLimit = Math.max(
    10,
    Number(process.env.GEMINI_DAILY_LIMIT ?? "300") || 300
  );

  const rl = await checkRateLimit({
    namespace: "gemini-hint",
    identifier: ip,
    windowSeconds: 60,
    maxRequestsPerWindow: perMinuteLimit,
    dailyGlobalLimit: dailyLimit,
  });

  if (!rl.allowed) {
    const msg =
      rl.reason === "DAILY_QUOTA_EXCEEDED"
        ? "오늘의 전체 AI 힌트 호출 한도에 도달했습니다. 위의 기본 해석 귀띔을 참고해 주세요."
        : "잠시 후(1분 이내) 다시 눌러 주세요.";
    return NextResponse.json(
      { ok: false, code: "RATE_LIMITED", message: msg },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { ok: false, code: "INVALID_PARAMS", message: "요청 형식이 올바르지 않습니다." },
      { status: 400 }
    );
  }

  const parsed = GeminiHintRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        code: "INVALID_PARAMS",
        message: parsed.error.issues[0]?.message ?? "입력값을 확인해 주세요.",
      },
      { status: 400 }
    );
  }

  const result = await generateGeminiSocraticHint(parsed.data);
  if (!result.ok) {
    return NextResponse.json(result, { status: result.status });
  }

  return NextResponse.json(
    { ok: true, data: result.data },
    { headers: { "Cache-Control": "no-store" } }
  );
}
