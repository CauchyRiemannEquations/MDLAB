import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildDerivativeMeaningGuide,
  buildIntegralMeaningGuide,
  classifyMetricSemantics,
} from "@/lib/math/interpretationGuide";
import {
  __clearGeminiHintCacheForTest,
  generateGeminiSocraticHint,
  getGeminiHintStatus,
} from "@/lib/server/geminiHint";

describe("규칙 기반 미분·정적분 해석 귀띔 엔진", () => {
  it("지표 성격(발생량 / 비율·상태 / 총량 / 검색 관심도)을 정확히 분류하고 맞춤형 귀띔을 생성한다", () => {
    // 1. 연간 발생량 (CO2 배출량) -> 정적분 = 총 누적량
    const co2 = {
      name: "대한민국 · 1인당 CO₂ 배출량",
      unit: "톤/인",
      metricKind: "custom" as const,
      nonNegative: true,
    };
    expect(classifyMetricSemantics(co2)).toBe("flow");
    const co2Int = buildIntegralMeaningGuide({
      series: co2,
      timeUnit: "year",
      a: 0,
      b: 20,
      hasNegativeRegion: false,
    });
    expect(co2Int.headline).toContain("총 누적량");

    // 2. 상태·비율 (합계출산율) -> 정적분은 구간 평균값/면적 비교로 해석 안내
    const fertility = {
      name: "대한민국 · 합계출산율",
      unit: "명",
      metricKind: "custom" as const,
      nonNegative: true,
    };
    expect(classifyMetricSemantics(fertility)).toBe("state_rate");
    const fertDeriv = buildDerivativeMeaningGuide({
      series: fertility,
      timeUnit: "year",
    });
    expect(fertDeriv.unitMeaning).toContain("명/년");
    const fertInt = buildIntegralMeaningGuide({
      series: fertility,
      timeUnit: "year",
      a: 0,
      b: 24,
      hasNegativeRegion: false,
    });
    expect(fertInt.headline).toContain("기간 평균값");
    expect(fertInt.averageValueTip).toContain("평균 합계출산율");

    // 3. 검색 관심도 -> 실제 검색 횟수가 아닌 누적 관심도
    const trend = {
      name: "독감 (상대 관심도)",
      unit: "관심도 지수(0~100)",
      metricKind: "search_trend_ratio" as const,
      nonNegative: true,
    };
    expect(classifyMetricSemantics(trend)).toBe("trend");
    const trendInt = buildIntegralMeaningGuide({
      series: trend,
      timeUnit: "day",
      a: 0,
      b: 30,
      hasNegativeRegion: false,
    });
    expect(trendInt.howToRead).toContain("실제 검색 횟수의 총합은 아니지만");

    // 4. 음수 영역 포함 시 부호 주의 안내 생성
    const growth = {
      name: "대한민국 · 실질 GDP 성장률",
      unit: "%",
      metricKind: "rate" as const,
      nonNegative: false,
    };
    const growthInt = buildIntegralMeaningGuide({
      series: growth,
      timeUnit: "year",
      a: 0,
      b: 20,
      hasNegativeRegion: true,
    });
    expect(growthInt.negativeWarningTip).toContain("x축 아래(음수)");
  });
});

describe("선택적 Gemini 소크라테스식 AI 귀띔 서버 모듈", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env = { ...originalEnv };
    __clearGeminiHintCacheForTest();
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.restoreAllMocks();
  });

  it("GEMINI_API_KEY가 없거나 비활성화되면 안전하게 GEMINI_DISABLED를 반환한다", async () => {
    delete process.env.GEMINI_API_KEY;
    expect(getGeminiHintStatus().enabled).toBe(false);

    const res = await generateGeminiSocraticHint({
      stage: "derivative",
      seriesName: "대한민국 · 합계출산율",
      unit: "명",
      timeUnitLabel: "년",
      startDate: "2000-01-01",
      endDate: "2024-01-01",
      degree: 3,
      shapeSummary: "감소",
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.code).toBe("GEMINI_DISABLED");
  });

  it("모의 Gemini 응답을 JSON으로 파싱·XSS 정제하고 동일 요청을 1시간 캐싱한다", async () => {
    process.env.GEMINI_API_KEY = "test-gemini-key";
    process.env.ENABLE_GEMINI_HINT = "true";

    const mockRunner = vi.fn(async (params) => {
      expect(params.model).toBe("gemini-3.5-flash-lite");
      return JSON.stringify({
        meaningHint: "<b>미분값</b>은 연간 출산율의 감소 속도를 뜻합니다.",
        realWorldClues: ["2015년 이후 주거비·결혼 연령 변화를 찾아보세요."],
        thinkingQuestions: ["기울기가 가장 가팔랐던 연도는 언제인가요?"],
      });
    });

    const payload = {
      stage: "derivative" as const,
      seriesName: "대한민국 · 합계출산율",
      unit: "명",
      timeUnitLabel: "년",
      startDate: "2000-01-01",
      endDate: "2024-01-01",
      degree: 3,
      shapeSummary: "구간 내 변화 패턴: 감소",
    };

    const first = await generateGeminiSocraticHint(payload, mockRunner);
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(first.data.meaningHint).toBe("미분값은 연간 출산율의 감소 속도를 뜻합니다.");
    expect(first.data.meaningHint).not.toContain("<b>");
    expect(first.data.realWorldClues).toHaveLength(1);
    expect(first.data.thinkingQuestions).toHaveLength(1);
    expect(first.data.cached).toBe(false);

    // 두 번째 호출은 캐시 히트 (Gemini 재호출 없음)
    const second = await generateGeminiSocraticHint(payload, mockRunner);
    expect(second.ok).toBe(true);
    if (second.ok) expect(second.data.cached).toBe(true);
    expect(mockRunner).toHaveBeenCalledTimes(1);
  });
});
