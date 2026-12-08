import { describe, expect, it } from "vitest";
import { sanitizeExternalUrl, stripHtmlToPlainText } from "@/lib/server/sanitize";
import { checkRateLimit } from "@/lib/server/rateLimit";

describe("서버 입력 정제(XSS 방어) 및 동시 접속 호출 제한 테스트", () => {
  it("XSS 방어 유틸리티가 태그와 위험 URL 스킴을 차단한다", () => {
    expect(stripHtmlToPlainText("<img src=x onerror=alert(1)><b>제목</b>")).toBe("제목");
    expect(sanitizeExternalUrl("javascript:alert(1)")).toBe("");
    expect(sanitizeExternalUrl("data:text/html,<script>alert(1)</script>")).toBe("");
    expect(sanitizeExternalUrl("https://data.worldbank.org/indicator/SP.DYN.TFRT.IN")).toBe(
      "https://data.worldbank.org/indicator/SP.DYN.TFRT.IN"
    );
  });

  it("35명 이상이 동시에 사용하는 환경에서 IP별 분당 호출 제한이 안정적으로 동작한다", async () => {
    const checks = await Promise.all(
      Array.from({ length: 35 }, (_, i) =>
        checkRateLimit({
          namespace: "concurrent-test",
          identifier: `10.0.1.${i + 1}`,
          windowSeconds: 60,
          maxRequestsPerWindow: 15,
          dailyGlobalLimit: 500,
        })
      )
    );
    expect(checks.every((c) => c.allowed)).toBe(true);

    for (let i = 0; i < 14; i++) {
      await checkRateLimit({
        namespace: "concurrent-test",
        identifier: "10.0.1.1",
        windowSeconds: 60,
        maxRequestsPerWindow: 15,
        dailyGlobalLimit: 500,
      });
    }
    const blocked = await checkRateLimit({
      namespace: "concurrent-test",
      identifier: "10.0.1.1",
      windowSeconds: 60,
      maxRequestsPerWindow: 15,
      dailyGlobalLimit: 500,
    });
    expect(blocked.allowed).toBe(false);
    expect(blocked.reason).toBe("IP_RATE_LIMIT");
  });
});
