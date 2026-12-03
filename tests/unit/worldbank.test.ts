import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  __clearWorldBankCacheForTest,
  fetchWorldBankSeries,
} from "@/lib/server/worldBank";
import { buildIndexedPoints, detectRecommendedTimeUnit } from "@/lib/data/timeAxis";

describe("World Bank Open Data API v2 서버 클라이언트 및 연도(year) 시간축", () => {
  beforeEach(() => {
    __clearWorldBankCacheForTest();
  });

  it("한국과 일본 2개 국가 시계열을 불러와 정렬·결측 제거·스케일링·캐싱을 정확히 처리한다", async () => {
    const mockFetch = vi.fn(async (url: RequestInfo | URL) => {
      expect(String(url)).toContain("api.worldbank.org/v2/country/KOR%3BJPN/indicator/NY.GDP.PCAP.CD");
      return new Response(
        JSON.stringify([
          { page: 1, pages: 1, per_page: 500, total: 6 },
          [
            { country: { id: "KR", value: "Korea, Rep." }, countryiso3code: "KOR", date: "2022", value: 32422.5 },
            { country: { id: "KR", value: "Korea, Rep." }, countryiso3code: "KOR", date: "2020", value: 31721.3 },
            { country: { id: "KR", value: "Korea, Rep." }, countryiso3code: "KOR", date: "2021", value: null }, // 누락 연도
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
    // 천 달러 스케일링(0.001) 및 오름차순 정렬 검증
    expect(first.data.series[0].points).toEqual([
      { date: "2020-01-01", value: 31.72 },
      { date: "2022-01-01", value: 32.42 },
    ]);
    expect(first.data.series[1].name).toContain("일본");

    // 연도 단위 자동 추천 및 x축 경과 연수 계산 검증 (2020 -> x=0, 2022 -> x=2)
    expect(detectRecommendedTimeUnit(first.data.series[0].points)).toBe("year");
    const { indexed } = buildIndexedPoints(first.data.series[0].points, "year");
    expect(indexed.map((p) => p.x)).toEqual([0, 2]);

    // 두 번째 동일 호출은 캐시 히트 (fetch 1회만 호출됨)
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
      new Response(JSON.stringify([{ page: 1 }, [{ countryiso3code: "KOR", date: "2023", value: null }]]), {
        status: 200,
      })
    );
    const res = await fetchWorldBankSeries(
      { indicator: "SP.DYN.TFRT.IN", countries: ["KOR"], startYear: 2020, endYear: 2024 },
      mockEmpty as unknown as typeof fetch
    );
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.code).toBe("NO_DATA");
  });
});
