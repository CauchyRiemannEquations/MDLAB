import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  __clearTrendCacheForTest,
  fetchNaverNews,
  fetchNaverSearchTrend,
  getNaverApiConfigStatus,
} from "@/lib/server/naverApiHub";
import {
  __resetMemoryRateLimitForTest,
  checkRateLimit,
} from "@/lib/server/rateLimit";
import {
  sanitizeExternalUrl,
  stripHtmlToPlainText,
} from "@/lib/server/sanitize";

describe("NAVER API HUB (2026+ 규격) 서버 클라이언트, 보안, XSS, 동시 접속 테스트", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env = { ...originalEnv };
    __clearTrendCacheForTest();
    __resetMemoryRateLimitForTest();
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.restoreAllMocks();
  });

  it("API 키가 없거나 ENABLE_NAVER_API=false일 때 안전하게 비활성 상태를 반환하고 가상 데이터로 대체하지 않는다", async () => {
    process.env.ENABLE_NAVER_API = "false";
    delete process.env.NAVER_API_HUB_KEY_ID;
    delete process.env.NAVER_API_HUB_KEY;

    const statusDisabled = getNaverApiConfigStatus();
    expect(statusDisabled.enabled).toBe(false);
    expect(statusDisabled.mode).toBe("disabled");

    const resDisabled = await fetchNaverSearchTrend({
      startDate: "2026-01-01",
      endDate: "2026-01-31",
      timeUnit: "date",
      keywordGroups: [{ groupName: "독감", keywords: ["독감"] }],
    });
    expect(resDisabled.ok).toBe(false);
    if (!resDisabled.ok) {
      expect(resDisabled.code).toBe("API_DISABLED");
    }

    // 활성화했지만 키 누락
    process.env.ENABLE_NAVER_API = "true";
    const statusMissing = getNaverApiConfigStatus();
    expect(statusMissing.mode).toBe("missing_keys");
    const resMissing = await fetchNaverNews({
      query: "독감",
      display: 10,
      start: 1,
      sort: "sim",
    });
    expect(resMissing.ok).toBe(false);
    if (!resMissing.ok) {
      expect(resMissing.code).toBe("MISSING_KEYS");
    }
  });

  it("모의 응답으로 NAVER API HUB 2026 엔드포인트와 X-NCP-APIGW 헤더 인증을 검증한다", async () => {
    process.env.ENABLE_NAVER_API = "true";
    process.env.NAVER_API_HUB_KEY_ID = "test-key-id";
    process.env.NAVER_API_HUB_KEY = "test-secret-key";

    const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const headers = init?.headers as Record<string, string>;
      expect(headers["X-NCP-APIGW-API-KEY-ID"]).toBe("test-key-id");
      expect(headers["X-NCP-APIGW-API-KEY"]).toBe("test-secret-key");

      if (url.includes("/search-trend/v1/search")) {
        return new Response(
          JSON.stringify({
            startDate: "2026-01-01",
            endDate: "2026-01-03",
            timeUnit: "date",
            results: [
              {
                title: "독감",
                keywords: ["독감"],
                data: [
                  { period: "2026-01-01", ratio: 40.5 },
                  { period: "2026-01-02", ratio: 75.2 },
                  { period: "2026-01-03", ratio: 100 },
                ],
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      return new Response(
        JSON.stringify({
          lastBuildDate: "Tue, 03 Jan 2026 10:00:00 +0900",
          total: 320,
          start: 1,
          display: 1,
          items: [
            {
              title: "<b>독감</b> 유행주의보 <script>alert('xss')</script>",
              description: "겨울철 &quot;독감&quot; 환자 급증",
              originallink: "https://news.example.com/article/1",
              link: "javascript:alert(1)",
              pubDate: "Fri, 02 Jan 2026 09:00:00 +0900",
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    });

    const trendRes = await fetchNaverSearchTrend(
      {
        startDate: "2026-01-01",
        endDate: "2026-01-03",
        timeUnit: "date",
        keywordGroups: [{ groupName: "독감", keywords: ["독감"] }],
      },
      mockFetch as unknown as typeof fetch
    );
    expect(trendRes.ok).toBe(true);
    if (trendRes.ok) {
      expect(trendRes.data.results[0].data).toHaveLength(3);
      expect(trendRes.data.notice).toContain("상대적 검색 관심도");
    }

    const newsRes = await fetchNaverNews(
      { query: "독감", display: 10, start: 1, sort: "sim" },
      mockFetch as unknown as typeof fetch
    );
    expect(newsRes.ok).toBe(true);
    if (newsRes.ok) {
      const item = newsRes.data.items[0];
      expect(item.title).toBe("독감 유행주의보");
      expect(item.title).not.toContain("<script>");
      expect(item.description).toContain('"독감"');
      expect(item.originallink).toBe("https://news.example.com/article/1");
      expect(item.link).toBe(""); // 위험한 javascript: 프로토콜 차단
      expect(item.pubDateIso).toBe("2026-01-02");
    }
  });

  it("API 인증 실패(401)와 호출 한도 초과(429) 오류를 정확히 구분해 반환한다", async () => {
    process.env.ENABLE_NAVER_API = "true";
    process.env.NAVER_API_HUB_KEY_ID = "bad-id";
    process.env.NAVER_API_HUB_KEY = "bad-key";

    const mock401 = vi.fn(async () => new Response("Unauthorized", { status: 401 }));
    const authErr = await fetchNaverSearchTrend(
      {
        startDate: "2026-01-01",
        endDate: "2026-01-10",
        timeUnit: "date",
        keywordGroups: [{ groupName: "AI", keywords: ["AI"] }],
      },
      mock401 as unknown as typeof fetch
    );
    expect(authErr.ok).toBe(false);
    if (!authErr.ok) expect(authErr.code).toBe("AUTH_FAILED");

    const mock429 = vi.fn(async () => new Response("Too Many Requests", { status: 429 }));
    const quotaErr = await fetchNaverSearchTrend(
      {
        startDate: "2026-01-01",
        endDate: "2026-01-10",
        timeUnit: "date",
        keywordGroups: [{ groupName: "전기차", keywords: ["전기차"] }],
      },
      mock429 as unknown as typeof fetch
    );
    expect(quotaErr.ok).toBe(false);
    if (!quotaErr.ok) expect(quotaErr.code).toBe("QUOTA_EXCEEDED");
  });

  it("XSS 방어 유틸리티가 태그와 위험 URL 스킴을 차단한다", () => {
    expect(stripHtmlToPlainText("<img src=x onerror=alert(1)><b>제목</b>")).toBe("제목");
    expect(sanitizeExternalUrl("javascript:alert(1)")).toBe("");
    expect(sanitizeExternalUrl("data:text/html,<script>alert(1)</script>")).toBe("");
    expect(sanitizeExternalUrl("https://ncloud.com/docs")).toBe("https://ncloud.com/docs");
  });

  it("35명 학생이 동시에 사용하는 학급 환경에서 호출 제한 및 단기 캐시가 안정적으로 동작한다", async () => {
    // 35명의 서로 다른 학생 IP 시뮬레이션
    const checks = await Promise.all(
      Array.from({ length: 35 }, (_, i) =>
        checkRateLimit({
          namespace: "classroom-test",
          identifier: `10.0.1.${i + 1}`,
          windowSeconds: 60,
          maxRequestsPerWindow: 15,
          dailyGlobalLimit: 500,
        })
      )
    );
    expect(checks.every((c) => c.allowed)).toBe(true);

    // 단일 학생이 분당 한도를 초과하면 429 차단
    for (let i = 0; i < 14; i++) {
      await checkRateLimit({
        namespace: "classroom-test",
        identifier: "10.0.1.1",
        windowSeconds: 60,
        maxRequestsPerWindow: 15,
        dailyGlobalLimit: 500,
      });
    }
    const blocked = await checkRateLimit({
      namespace: "classroom-test",
      identifier: "10.0.1.1",
      windowSeconds: 60,
      maxRequestsPerWindow: 15,
      dailyGlobalLimit: 500,
    });
    expect(blocked.allowed).toBe(false);
    expect(blocked.reason).toBe("IP_RATE_LIMIT");
  });
});
