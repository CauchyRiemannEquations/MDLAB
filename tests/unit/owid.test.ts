import { beforeEach, describe, expect, it } from "vitest";
import {
  __clearOwidCacheForTest,
  fetchOwidChartData,
  OwidDataQuerySchema,
  searchOwidCharts,
} from "@/lib/server/owid";
import { __clearTranslationCacheForTest } from "@/lib/server/translator";

describe("Our World in Data (OWID) 한글 자유 검색 및 Grapher CSV 파서 테스트", () => {
  beforeEach(() => {
    __clearOwidCacheForTest();
    __clearTranslationCacheForTest();
  });

  it("한글 검색어('전기차')를 영문으로 번역해 OWID 공개 검색 API 결과를 반환한다", async () => {
    let requestedUrl = "";
    const mockFetch = async (input: RequestInfo | URL) => {
      requestedUrl = String(input);
      return new Response(
        JSON.stringify({
          nbHits: 24,
          results: [
            {
              slug: "electric-car-sales",
              title: "Electric car sales",
              subtitle: "Number of new battery-electric and plug-in hybrid cars sold.",
              type: "chart",
              availableEntities: ["World", "China", "South Korea", "United States"],
            },
            {
              slug: "electric-car-sales-share",
              title: "Share of new cars sold that are electric",
              subtitle: "Electric cars as a share of total new car sales.",
              type: "chart",
              availableEntities: ["South Korea", "Norway", "World"],
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    };

    const res = await searchOwidCharts(
      "전기차",
      10,
      mockFetch as unknown as typeof fetch
    );
    expect(res.usedAutoTranslation).toBe(true);
    expect(res.translatedQuery).toContain("electric car");
    expect(requestedUrl).toContain("ourworldindata.org/api/search");
    expect(res.results.length).toBeGreaterThanOrEqual(2);
    expect(res.results[0].slug).toBe("electric-car-sales");
    expect(res.results[0].labelKo).toBe("연간 전기차 판매 대수");
  });

  it("OWID 연간 Grapher CSV + metadata.json을 파싱해 2개 대상 비교 및 단위 스케일링을 적용한다", async () => {
    const csv = [
      "Entity,Code,Year,ev_sales",
      "World,OWID_WRL,2020,3000000",
      "World,OWID_WRL,2021,6600000",
      "World,OWID_WRL,2022,10200000",
      "World,OWID_WRL,2023,13800000",
      "China,CHN,2020,1150000",
      "China,CHN,2021,3300000",
      "China,CHN,2022,5900000",
      "China,CHN,2023,8100000",
    ].join("\n");

    const metadata = {
      chart: {
        title: "Electric car sales",
        subtitle: "Annual new electric cars sold.",
      },
      columns: {
        ev_sales: {
          titleShort: "Electric car sales",
          unit: "cars",
          shortUnit: "",
        },
      },
    };

    const mockFetch = async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith(".metadata.json")) {
        return new Response(JSON.stringify(metadata), { status: 200 });
      }
      return new Response(csv, { status: 200 });
    };

    const res = await fetchOwidChartData(
      {
        slug: "electric-car-sales",
        entities: ["World", "China"],
        startYear: 2020,
        endYear: 2023,
      },
      mockFetch as unknown as typeof fetch
    );

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.series).toHaveLength(2);
      expect(res.data.timeUnit).toBe("year");
      expect(res.data.unit).toBe("만 대");
      expect(res.data.series[0].points).toHaveLength(4);
      // 3,000,000 / 10,000 = 300 만 대
      expect(res.data.series[0].points[0].value).toBe(300);
      expect(res.data.series[0].nonNegative).toBe(true);
    }
  });

  it("월별 음수·양수 교차 기온 편차(Day 열)를 월간 시계열 및 음수 허용으로 파싱한다", async () => {
    const csv = [
      "Entity,Code,Day,temperature_anomaly",
      "World,OWID_WRL,2023-01-15,-0.12",
      "World,OWID_WRL,2023-02-15,0.08",
      "World,OWID_WRL,2023-03-15,0.45",
      "World,OWID_WRL,2023-04-15,0.62",
    ].join("\n");

    const metadata = {
      chart: { title: "Monthly temperature anomalies" },
      columns: {
        temperature_anomaly: {
          titleShort: "Temperature anomaly",
          unit: "°C",
          shortUnit: "°C",
        },
      },
    };

    const mockFetch = async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith(".metadata.json")) {
        return new Response(JSON.stringify(metadata), { status: 200 });
      }
      return new Response(csv, { status: 200 });
    };

    const res = await fetchOwidChartData(
      {
        slug: "monthly-temperature-anomalies",
        entities: ["AUTO"],
        startYear: 2020,
        endYear: 2025,
      },
      mockFetch as unknown as typeof fetch
    );

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.resolvedEntities).toEqual(["World"]);
      expect(res.data.timeUnit).toBe("month");
      expect(res.data.unit).toBe("°C");
      expect(res.data.series[0].nonNegative).toBe(false);
      expect(res.data.series[0].points[0].value).toBeCloseTo(-0.12);
    }
  });

  it("없는 국가를 요청하면 가용 엔티티 목록과 함께 친절한 오류를 반환하고, 잘못된 slug를 차단한다", async () => {
    expect(
      OwidDataQuerySchema.safeParse({
        slug: "../etc/passwd",
        entities: ["World"],
      }).success
    ).toBe(false);

    const csv = [
      "Entity,Code,Year,val",
      "World,OWID_WRL,2020,10",
      "World,OWID_WRL,2021,20",
    ].join("\n");

    const mockFetch = async (input: RequestInfo | URL) => {
      if (String(input).endsWith(".metadata.json")) {
        return new Response(JSON.stringify({}), { status: 200 });
      }
      return new Response(csv, { status: 200 });
    };

    const res = await fetchOwidChartData(
      {
        slug: "world-only-chart",
        entities: ["South Korea"],
        startYear: 2015,
        endYear: 2024,
      },
      mockFetch as unknown as typeof fetch
    );

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.code).toBe("OWID_ENTITY_NOT_FOUND");
      expect(res.availableEntities).toContain("World");
    }
  });
});
