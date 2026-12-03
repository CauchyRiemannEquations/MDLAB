import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  __clearWorldBankCacheForTest,
  fetchWorldBankSeries,
  inferUnitAndScaleFromName,
  searchWorldBankIndicators,
} from "@/lib/server/worldBank";
import {
  __clearTranslationCacheForTest,
  translateSearchQueryToEnglish,
} from "@/lib/server/translator";
import { buildIndexedPoints, detectRecommendedTimeUnit } from "@/lib/data/timeAxis";

describe("World Bank Open Data API v2 — 자유 한글/영문 검색, 자동 번역, 시계열 조회", () => {
  beforeEach(() => {
    __clearWorldBankCacheForTest();
    __clearTranslationCacheForTest();
  });

  it("한글 통계 검색어를 내장 사전 및 무료 번역 API로 정확히 영문 변환한다", async () => {
    // 내장 사전으로 즉시 번역되는 용어
    const q1 = await translateSearchQueryToEnglish("청년 실업");
    expect(q1.usedAutoTranslation).toBe(true);
    expect(q1.englishQuery).toContain("unemployment");
    expect(q1.englishQuery).toContain("youth");

    // 사전에 없는 한글 단어는 무료 MyMemory 번역 API 폴백
    const mockTranslate = vi.fn(async (url: RequestInfo | URL) => {
      expect(String(url)).toContain("api.mymemory.translated.net");
      return new Response(
        JSON.stringify({
          responseStatus: 200,
          responseData: { translatedText: "container port traffic" },
        }),
        { status: 200 }
      );
    });

    const q2 = await translateSearchQueryToEnglish(
      "컨테이너 물동량",
      mockTranslate as unknown as typeof fetch
    );
    expect(q2.usedAutoTranslation).toBe(true);
    expect(q2.englishQuery).toBe("container port traffic");
  });

  it("한글 키워드('병상')로 WDI 전체 지표 목록을 검색하고 한국어 제목과 함께 반환한다", async () => {
    const mockFetch = vi.fn(async (url: RequestInfo | URL) => {
      const s = String(url);
      if (s.includes("api.worldbank.org/v2/indicator?source=2")) {
        return new Response(
          JSON.stringify([
            { page: 1, total: 2 },
            [
              {
                id: "SH.MED.BEDS.ZS",
                name: "Hospital beds (per 1,000 people)",
                sourceNote: "Hospital beds include inpatient beds available.",
                topics: [{ value: "Health" }],
              },
              {
                id: "IS.AIR.PSGR",
                name: "Air transport, passengers carried",
                sourceNote: "Air passengers carried include domestic and international.",
                topics: [{ value: "Infrastructure" }],
              },
            ],
          ]),
          { status: 200 }
        );
      }
      if (s.includes("api.mymemory.translated.net")) {
        return new Response(
          JSON.stringify({
            responseStatus: 200,
            responseData: { translatedText: "병원 병상 수 (인구 1,000명당)" },
          }),
          { status: 200 }
        );
      }
      return new Response("Not Found", { status: 404 });
    });

    const res = await searchWorldBankIndicators(
      "병상",
      10,
      mockFetch as unknown as typeof fetch
    );
    expect(res.usedAutoTranslation).toBe(true);
    expect(res.translatedQuery).toBe("hospital beds");
    expect(res.results.length).toBeGreaterThanOrEqual(1);
    expect(res.results[0].id).toBe("SH.MED.BEDS.ZS");
    expect(res.results[0].labelKo).toBe("병원 병상 수 (인구 1,000명당)");
    expect(res.results[0].unitHint).toBe("명/천 명");
  });

  it("임의 지표명과 값 크기에 따라 고등학생에게 알맞은 단위와 스케일을 자동 추론한다", () => {
    expect(inferUnitAndScaleFromName("Hospital beds (per 1,000 people)", 12.8)).toMatchObject({
      unit: "명/천 명",
      scale: 1,
      nonNegative: true,
    });
    expect(inferUnitAndScaleFromName("Air transport, passengers carried", 95000000)).toMatchObject({
      unit: "만",
      scale: 1e-4,
      nonNegative: true,
    });
    expect(inferUnitAndScaleFromName("GDP growth (annual %)", 5.2)).toMatchObject({
      unit: "%",
      scale: 1,
      nonNegative: false,
    });
  });

  it("한국과 일본 2개 국가 시계열을 불러와 정렬·결측 제거·스케일링·캐싱을 정확히 처리한다", async () => {
    const mockFetch = vi.fn(async (url: RequestInfo | URL) => {
      expect(String(url)).toContain(
        "api.worldbank.org/v2/country/KOR%3BJPN/indicator/NY.GDP.PCAP.CD"
      );
      return new Response(
        JSON.stringify([
          { page: 1, pages: 1, per_page: 500, total: 6 },
          [
            { country: { id: "KR", value: "Korea, Rep." }, countryiso3code: "KOR", date: "2022", value: 32422.5 },
            { country: { id: "KR", value: "Korea, Rep." }, countryiso3code: "KOR", date: "2020", value: 31721.3 },
            { country: { id: "KR", value: "Korea, Rep." }, countryiso3code: "KOR", date: "2021", value: null },
            { country: { id: "JP", value: "Japan" }, countryiso3code: "JPN", date: "2022", value: 33850.1 },
            { country: { id: "JP", value: "Japan" }, countryiso3code: "JPN", date: "2020", value: 39918.2 },
          ],
        ]),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    });

    const first = await fetchWorldBankSeries(
      {
        indicator: "NY.GDP.PCAP.CD",
        countries: ["KOR", "JPN"],
        startYear: 2020,
        endYear: 2022,
      },
      mockFetch as unknown as typeof fetch
    );

    expect(first.ok).toBe(true);
    if (!first.ok) return;

    expect(first.data.unit).toBe("천 달러");
    expect(first.data.series).toHaveLength(2);
    expect(first.data.series[0].points).toEqual([
      { date: "2020-01-01", value: 31.72 },
      { date: "2022-01-01", value: 32.42 },
    ]);
    expect(first.data.series[1].name).toContain("일본");

    expect(detectRecommendedTimeUnit(first.data.series[0].points)).toBe("year");
    const { indexed } = buildIndexedPoints(first.data.series[0].points, "year");
    expect(indexed.map((p) => p.x)).toEqual([0, 2]);

    const second = await fetchWorldBankSeries(
      {
        indicator: "NY.GDP.PCAP.CD",
        countries: ["KOR", "JPN"],
        startYear: 2020,
        endYear: 2022,
      },
      mockFetch as unknown as typeof fetch
    );
    expect(second.ok).toBe(true);
    if (second.ok) expect(second.data.cached).toBe(true);
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("유효한 데이터가 부족하면 NO_DATA 오류를 반환한다", async () => {
    const mockEmpty = vi.fn(async () =>
      new Response(
        JSON.stringify([{ page: 1 }, [{ countryiso3code: "KOR", date: "2023", value: null }]]),
        { status: 200 }
      )
    );
    const res = await fetchWorldBankSeries(
      { indicator: "SP.DYN.TFRT.IN", countries: ["KOR"], startYear: 2020, endYear: 2024 },
      mockEmpty as unknown as typeof fetch
    );
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.code).toBe("NO_DATA");
  });
});
