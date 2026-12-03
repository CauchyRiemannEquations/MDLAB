import { expect, test } from "@playwright/test";
import path from "path";
import fs from "fs";

const SCREENSHOT_DIR = path.resolve(__dirname, "../../docs/screenshots");

test.beforeAll(() => {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
});

test("간소화된 메인 화면, 실제 데이터 진입 카드, 진로별 키워드 및 API 상태 확인", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /실제 데이터로 직접 하는/ })
  ).toBeVisible();
  await expect(page.getByText("새로운 탐구 시작")).toBeVisible();
  await expect(page.getByText("World Bank 실제 통계")).toBeVisible();
  await expect(page.getByText("네이버 검색어 트렌드")).toBeVisible();
  await expect(page.getByText("구글 트렌드 · 엑셀 업로드")).toBeVisible();
  await expect(page.locator("#career-topics").getByText("의학·보건")).toBeVisible();
  await expect(page.locator("#career-topics").getByText("컴퓨터·AI")).toBeVisible();

  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, "01-home-desktop.png"),
    fullPage: false,
  });

  // API 비활성 상태에서 /api/naver/status 확인
  const statusRes = await page.request.get("/api/naver/status");
  expect(statusRes.ok()).toBeTruthy();
  const statusJson = await statusRes.json();
  expect(statusJson.enabled).toBe(false);
});

test("인앱 World Bank 실제 통계 조회(한국 vs 일본) 및 그래프 시각화 연결 확인", async ({
  page,
}) => {
  // 오프라인/사내 프록시 환경에서도 결정론적으로 E2E 검증되도록 /api/worldbank 응답 모의
  await page.route("**/api/worldbank**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        ok: true,
        data: {
          indicatorId: "SP.DYN.TFRT.IN",
          indicatorLabel: "합계출산율",
          unit: "명",
          startYear: 2000,
          endYear: 2024,
          countries: [
            { code: "KOR", name: "대한민국" },
            { code: "JPN", name: "일본" },
          ],
          cached: false,
          sourceUrl: "https://data.worldbank.org/indicator/SP.DYN.TFRT.IN",
          series: [
            {
              id: "wb-KOR-SP.DYN.TFRT.IN",
              name: "대한민국 · 합계출산율",
              unit: "명",
              metricKind: "custom",
              nonNegative: true,
              points: [
                { date: "2000-01-01", value: 1.48 },
                { date: "2005-01-01", value: 1.09 },
                { date: "2010-01-01", value: 1.23 },
                { date: "2015-01-01", value: 1.24 },
                { date: "2020-01-01", value: 0.84 },
                { date: "2023-01-01", value: 0.72 },
              ],
            },
            {
              id: "wb-JPN-SP.DYN.TFRT.IN",
              name: "일본 · 합계출산율",
              unit: "명",
              metricKind: "custom",
              nonNegative: true,
              points: [
                { date: "2000-01-01", value: 1.36 },
                { date: "2005-01-01", value: 1.26 },
                { date: "2010-01-01", value: 1.39 },
                { date: "2015-01-01", value: 1.45 },
                { date: "2020-01-01", value: 1.33 },
                { date: "2023-01-01", value: 1.2 },
              ],
            },
          ],
        },
      }),
    });
  });

  await page.goto("/workspace?mode=new&source=worldbank");
  await expect(page.getByText("1. 관심 지표 선택 (World Bank 공식 통계)")).toBeVisible();
  await page.getByRole("button", { name: "World Bank 실제 데이터 불러오기" }).click();
  await expect(page.getByText(/적용됨: 대한민국 · 합계출산율 vs 일본 · 합계출산율/)).toBeVisible();

  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, "08-worldbank-collect.png"),
    fullPage: false,
  });

  await page.getByRole("button", { name: "바로 그래프 보기" }).click();
  await expect(
    page.getByRole("heading", { name: "대한민국 · 합계출산율" })
  ).toBeVisible();
  await expect(page.getByText("단위: 년", { exact: false })).toBeVisible();
});

test("표준 포물선 모델 f(x)=-3(x-3)^2+30 전체 8단계 탐구, 자동 저장 복구, 인쇄 및 스크린샷", async ({
  page,
}) => {
  await page.goto("/workspace?sample=sample-calculus-benchmark");

  // 3단계: 시각화
  await expect(page.locator("main").getByText("학습용 가상 데이터")).toBeVisible();
  await expect(page.getByText("선택 구간 데이터 7개 / 전체 7개")).toBeVisible();
  await page.waitForTimeout(450);

  // 4단계: 다항함수 모델링
  await page.getByRole("button", { name: /다음: 다항함수 모델링/ }).click();
  await expect(page.getByText("선택한 2차 근사함수")).toBeVisible();
  await expect(page.getByText("1.0000").first()).toBeVisible();
  await page
    .getByLabel("이 다항함수를 선택한 이유 (보고서 자동 반영)")
    .fill("데이터가 대칭적인 포물선 형태이며 R^2가 1.0000으로 정확히 일치한다.");
  await page.waitForTimeout(450);
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, "02-modeling-desktop.png"),
    fullPage: false,
  });

  // 5단계: 미분 탐구 실험실
  await page.getByRole("button", { name: /다음: 미분 탐구 실험실/ }).click();
  await expect(page.getByText("탐구 A. 두 시점 사이의 평균변화율")).toBeVisible();

  // 탐구 C: 도함수 직접 입력 (-6x + 18) 검증
  await page.getByRole("button", { name: /탐구 C · 도함수와 증감/ }).click();
  await page.locator("#deriv-input").fill("-6x + 18");
  await page.getByRole("button", { name: "확인", exact: true }).click();
  await expect(page.getByText(/정확합니다!/)).toBeVisible();
  await page.waitForTimeout(450);
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, "03-derivative-lab.png"),
    fullPage: false,
  });

  // 6단계: 정적분 탐구 실험실
  await page.getByRole("button", { name: /다음: 정적분 탐구 실험실/ }).click();
  await expect(page.getByText("적분 구간 [a, b] 설정 및 직접 계산")).toBeVisible();
  await page.locator("#integral-answer").fill("126");
  await page.getByRole("button", { name: "검산하기" }).click();
  await expect(page.getByText(/정확합니다!/)).toBeVisible();
  await page.waitForTimeout(450);
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, "04-integral-lab.png"),
    fullPage: false,
  });

  // 7단계: 탐구 결과 정리
  await page.getByRole("button", { name: /다음: 탐구 결과 정리/ }).click();
  await page
    .locator("#conclusion")
    .fill("최댓값 시점(x=3)과 가장 빠르게 증가하는 시점(x=0)의 차이를 미분으로 명확히 확인했다.");

  // 8단계: 보고서 내보내기
  await page.getByRole("button", { name: /다음: 보고서 미리보기 및 내보내기/ }).click();
  await expect(page.getByText("A4 탐구보고서 미리보기 및 저장")).toBeVisible();
  await expect(
    page.locator(".print-report-sheet").getByText("126", { exact: true })
  ).toBeVisible();
  await page.waitForTimeout(500);
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, "05-report-a4.png"),
    fullPage: false,
  });

  // 새로고침 후 로컬 저장소 복구 검증
  await page.goto("/workspace");
  await expect(page.getByText("A4 탐구보고서 미리보기 및 저장")).toBeVisible();
  await expect(
    page.getByText(/최댓값 시점\(x=3\)과 가장 빠르게 증가하는 시점\(x=0\)/)
  ).toBeVisible();

  // 인쇄 미디어(A4) 에뮬레이션 검증
  await page.emulateMedia({ media: "print" });
  await expect(page.locator("header.no-print")).toBeHidden();
  await expect(page.locator("aside.no-print")).toBeHidden();
  await expect(page.locator(".print-report-sheet")).toBeVisible();
  await page.emulateMedia({ media: "screen" });
});

test("CSV·구글 트렌드 붙여넣기 업로드 및 교사 가이드 분리 확인", async ({
  page,
}) => {
  await page.goto("/workspace?mode=new&source=upload");

  const pastedCsv = [
    "카테고리: 모든 카테고리",
    "",
    "주,생성형 AI",
    "2026-01-04,<1",
    "2026-01-11,22",
    "2026-01-18,65",
    "2026-01-25,100",
    "2026-02-01,74",
  ].join("\n");

  await page.locator("textarea").fill(pastedCsv);
  await page.getByRole("button", { name: "붙여넣은 표 미리보기" }).click();
  await expect(page.getByText("열 매핑 및 정제 옵션")).toBeVisible();
  await page.getByRole("button", { name: "선택한 열로 데이터 적용하기" }).click();
  await expect(page.getByText(/데이터 적용 완료!/)).toBeVisible();

  // 교사 지원 페이지 확인
  await page.goto("/teacher");
  await expect(page.getByText("교사 지원 자료실")).toBeVisible();
  await expect(page.getByText("5. 미적분Ⅰ 탐구보고서 평가 루브릭 (예시)")).toBeVisible();
  await expect(page.getByText("교사용 해설 펼치기")).toBeVisible();
  await expect(page.getByText("A. 표준 실습 데이터")).toBeHidden();
  await page.getByRole("button", { name: "교사용 해설 펼치기" }).click();
  await expect(page.getByText("A. 표준 실습 데이터")).toBeVisible();
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, "06-teacher-guide.png"),
    fullPage: false,
  });
});

test("모바일 화면 반응형 레이아웃 및 30명 이상 동시 접속 안정성 확인", async ({
  page,
}) => {
  const concurrentResults = await Promise.all(
    Array.from({ length: 35 }, (_, idx) =>
      page.request.get(idx % 2 === 0 ? "/api/naver/status" : "/")
    )
  );
  for (const r of concurrentResults) {
    expect(r.status()).toBe(200);
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/workspace?sample=sample-flu-wave");
  await expect(page.locator("main").getByText("학습용 가상 데이터")).toBeVisible();
  await page.waitForTimeout(400);

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth
  );
  expect(overflow).toBeLessThanOrEqual(4);

  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, "07-mobile-workspace.png"),
    fullPage: false,
  });
});
