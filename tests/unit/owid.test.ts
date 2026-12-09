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

    let metaRequestedUrl = "";
    const mockFetch = async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes(".metadata.json")) {
        metaRequestedUrl = url;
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

    expect(metaRequestedUrl).toContain("useColumnShortNames=true");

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
      if (url.includes(".metadata.json")) {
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
      if (String(input).includes(".metadata.json")) {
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

  it("전기차 비중(%), CO2 배출량(백만 톤), 태양광 설비(GW), AI 민간 투자(억 달러) 단위를 정확히 판별한다", async () => {
    // 1) electric-car-sales-share: 제목에 'cars'가 있어도 '%'가 최우선
    const shareCsv = [
      "Entity,Code,Year,ev_share",
      "South Korea,KOR,2021,5.8",
      "South Korea,KOR,2022,9.3",
      "South Korea,KOR,2023,9.6",
    ].join("\n");
    const shareMeta = {
      chart: {
        title: "Share of new cars sold that are electric",
        subtitle: "Battery-electric and plug-in hybrid cars as a share of all cars sold.",
      },
      columns: {
        ev_share: { titleShort: "Electric car sales share", unit: "%", shortUnit: "%" },
      },
    };
    const shareRes = await fetchOwidChartData(
      {
        slug: "electric-car-sales-share",
        entities: ["South Korea"],
        startYear: 2020,
        endYear: 2024,
      },
      (async (input: RequestInfo | URL) =>
        String(input).includes(".metadata.json")
          ? new Response(JSON.stringify(shareMeta), { status: 200 })
          : new Response(shareCsv, { status: 200 })) as unknown as typeof fetch
    );
    expect(shareRes.ok).toBe(true);
    if (shareRes.ok) {
      expect(shareRes.data.unit).toBe("%");
      expect(shareRes.data.series[0].points[0].value).toBe(5.8);
    }

    // 2) annual-co2-emissions: 억 단위 톤 -> '백만 톤' 스케일링 + subtitle에 'Land-use change'가 있어도 nonNegative=true 유지
    const co2Csv = [
      "Entity,Code,Year,emissions_total",
      "South Korea,KOR,2021,616000000",
      "South Korea,KOR,2022,601000000",
    ].join("\n");
    const co2Meta = {
      chart: {
        title: "Annual CO2 emissions",
        subtitle:
          "Carbon dioxide emissions from fossil fuels and industry. Land-use change emissions are not included.",
      },
      columns: {
        emissions_total: { titleShort: "Annual CO2 emissions", unit: "tonnes", shortUnit: "t" },
      },
    };
    const co2Res = await fetchOwidChartData(
      {
        slug: "annual-co2-emissions",
        entities: ["South Korea"],
        startYear: 2020,
        endYear: 2024,
      },
      (async (input: RequestInfo | URL) =>
        String(input).includes(".metadata.json")
          ? new Response(JSON.stringify(co2Meta), { status: 200 })
          : new Response(co2Csv, { status: 200 })) as unknown as typeof fetch
    );
    expect(co2Res.ok).toBe(true);
    if (co2Res.ok) {
      expect(co2Res.data.unit).toBe("백만 톤");
      expect(co2Res.data.series[0].nonNegative).toBe(true);
      expect(co2Res.data.series[0].metricKind).toBe("count");
      expect(co2Res.data.series[0].points[0].value).toBe(616);
    }

    // 2-b) modern-renewable-prod: 제목의 'generation'이 'ratio'로 오인되지 않고 TWh 유지
    const renewCsv = [
      "Entity,Code,Year,hydro_generation__twh",
      "South Korea,KOR,2022,3.54",
      "South Korea,KOR,2023,3.72",
    ].join("\n");
    const renewMeta = {
      chart: {
        title: "Renewable electricity generation by source",
        subtitle: "Measured in terawatt-hours.",
      },
      columns: {
        hydro_generation__twh: {
          titleShort: "Electricity generation from hydropower",
          unit: "terawatt-hours",
          shortUnit: "TWh",
        },
      },
    };
    const renewRes = await fetchOwidChartData(
      {
        slug: "modern-renewable-prod",
        entities: ["South Korea"],
        startYear: 2020,
        endYear: 2024,
      },
      (async (input: RequestInfo | URL) =>
        String(input).includes(".metadata.json")
          ? new Response(JSON.stringify(renewMeta), { status: 200 })
          : new Response(renewCsv, { status: 200 })) as unknown as typeof fetch
    );
    expect(renewRes.ok).toBe(true);
    if (renewRes.ok) {
      expect(renewRes.data.unit).toBe("TWh");
      expect(renewRes.data.series[0].nonNegative).toBe(true);
      expect(renewRes.data.series[0].metricKind).toBe("count");
    }

    // 3) installed-solar-pv-capacity: GW 단위는 축소 없이 유지
    const solarCsv = [
      "Entity,Code,Year,solar_capacity__gw",
      "South Korea,KOR,2022,20.9",
      "South Korea,KOR,2023,23.9",
    ].join("\n");
    const solarRes = await fetchOwidChartData(
      {
        slug: "installed-solar-pv-capacity",
        entities: ["South Korea"],
        startYear: 2020,
        endYear: 2024,
      },
      (async (input: RequestInfo | URL) =>
        String(input).includes(".metadata.json")
          ? new Response(JSON.stringify({ chart: { title: "Installed solar energy capacity" } }), { status: 200 })
          : new Response(solarCsv, { status: 200 })) as unknown as typeof fetch
    );
    expect(solarRes.ok).toBe(true);
    if (solarRes.ok) {
      expect(solarRes.data.unit).toBe("GW");
      expect(solarRes.data.series[0].points[0].value).toBe(20.9);
    }

    // 4) private-investment-in-artificial-intelligence: 억 달러 환산
    const aiCsv = [
      "Entity,Code,Year,estimated_investment__field_all",
      "World,OWID_WRL,2022,91900000000",
      "World,OWID_WRL,2023,96000000000",
    ].join("\n");
    const aiMeta = {
      chart: { title: "Annual private investment in artificial intelligence" },
      columns: {
        estimated_investment__field_all: {
          titleShort: "Private investment",
          unit: "constant 2021 US$",
          shortUnit: "$",
        },
      },
    };
    const aiRes = await fetchOwidChartData(
      {
        slug: "private-investment-in-artificial-intelligence",
        entities: ["World"],
        startYear: 2020,
        endYear: 2024,
      },
      (async (input: RequestInfo | URL) =>
        String(input).includes(".metadata.json")
          ? new Response(JSON.stringify(aiMeta), { status: 200 })
          : new Response(aiCsv, { status: 200 })) as unknown as typeof fetch
    );
    expect(aiRes.ok).toBe(true);
    if (aiRes.ok) {
      expect(aiRes.data.unit).toBe("억 달러");
      expect(aiRes.data.series[0].points[0].value).toBe(919);
    }
  });
});
