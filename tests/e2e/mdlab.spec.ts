import { expect, test } from "@playwright/test";
import path from "path";
import fs from "fs";

const SCREENSHOT_DIR = path.resolve(__dirname, "../../docs/screenshots");

test.beforeAll(() => {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
});

test("미니멀 메인 화면 진입 및 API 상태 확인", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "실제 데이터로 탐구하는 수학적 모델링" })
  ).toBeVisible();
  await expect(page.getByRole("link", { name: /새로운 탐구 시작/ })).toBeVisible();
  await expect(page.getByRole("link", { name: "먼저 예시로 둘러보기" })).toBeVisible();

  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, "01-home-desktop.png"),
    fullPage: false,
  });

  // 새로운 탐구 시작 클릭 -> 1단계(실제 데이터 수집)로 바로 진입 확인
  await page.getByRole("link", { name: /새로운 탐구 시작/ }).click();
  await expect(page.getByText("Step 1 · 실제 데이터 수집")).toBeVisible();

  // 서버 AI 상태 API 응답 확인
  const statusRes = await page.request.get("/api/ai/status");
  expect(statusRes.ok()).toBeTruthy();
  const statusJson = await statusRes.json();
  expect(typeof statusJson.enabled).toBe("boolean");
});

test("인앱 World Bank 한글 자유 검색(자동 번역) 및 국가 비교 그래프 연결 확인", async ({
  page,
}) => {
  await page.route("**/api/worldbank/search**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        ok: true,
        data: {
          query: "청년 실업",
          translatedQuery: "unemployment youth",
          usedAutoTranslation: true,
          catalogSize: 1459,
          totalMatches: 4,
          results: [
            {
              id: "SL.UEM.1524.ZS",
              labelKo: "청년 실업률 (15~24세 노동력 대비 %)",
              nameEn: "Unemployment, youth total (% of total labor force ages 15-24)",
              unitHint: "%",
              topic: "Social Protection & Labor",
              note: "Youth unemployment refers to the share of the labor force ages 15-24 without work.",
              isCurated: false,
            },
          ],
        },
      }),
    });
  });

  await page.route("**/api/worldbank?*", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        ok: true,
        data: {
          indicatorId: "SL.UEM.1524.ZS",
          indicatorLabel: "청년 실업률 (15~24세 노동력 대비 %)",
          originalNameEn: "Unemployment, youth total (% of total labor force ages 15-24)",
          unit: "%",
          startYear: 2000,
          endYear: 2024,
          countries: [
            { code: "KOR", name: "대한민국" },
            { code: "JPN", name: "일본" },
          ],
          cached: false,
          sourceUrl: "https://data.worldbank.org/indicator/SL.UEM.1524.ZS",
          series: [
            {
              id: "wb-KOR-SL.UEM.1524.ZS",
              name: "대한민국 · 청년 실업률 (15~24세 노동력 대비 %)",
              unit: "%",
              metricKind: "rate",
              nonNegative: true,
              points: [
                { date: "2000-01-01", value: 10.2 },
                { date: "2005-01-01", value: 10.1 },
                { date: "2010-01-01", value: 9.8 },
                { date: "2015-01-01", value: 10.5 },
                { date: "2020-01-01", value: 10.7 },
                { date: "2023-01-01", value: 5.9 },
              ],
            },
            {
              id: "wb-JPN-SL.UEM.1524.ZS",
              name: "일본 · 청년 실업률 (15~24세 노동력 대비 %)",
              unit: "%",
              metricKind: "rate",
              nonNegative: true,
              points: [
                { date: "2000-01-01", value: 9.2 },
                { date: "2005-01-01", value: 8.6 },
                { date: "2010-01-01", value: 9.4 },
                { date: "2015-01-01", value: 5.5 },
                { date: "2020-01-01", value: 4.5 },
                { date: "2023-01-01", value: 4.0 },
              ],
            },
          ],
        },
      }),
    });
  });

  await page.goto("/workspace?mode=new&source=worldbank");
  await expect(
    page.getByText("World Bank 전체 통계 검색 (한글 · 영어 지원)")
  ).toBeVisible();

  await page.locator("#wb-search-input").fill("청년 실업");
  await page.getByRole("button", { name: "지표 검색" }).click();
  await expect(page.getByText(/unemployment youth/)).toBeVisible();
  await expect(
    page.getByText("청년 실업률 (15~24세 노동력 대비 %)").first()
  ).toBeVisible();

  await page.getByRole("button", { name: "선택한 지표 데이터 불러오기" }).click();
  await expect(
    page.getByText(/적용됨: 대한민국 · 청년 실업률/)
  ).toBeVisible();

  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, "08-worldbank-collect.png"),
    fullPage: false,
  });

  await page.getByRole("button", { name: "바로 그래프 보기" }).click();
  await expect(
    page.getByRole("heading", { name: "대한민국 · 청년 실업률 (15~24세 노동력 대비 %)" })
  ).toBeVisible();
  await expect(page.getByText("단위: 년", { exact: false })).toBeVisible();
});

test("인앱 Our World in Data 한글 자유 검색 및 실물 단위 그래프 연결 확인", async ({
  page,
}) => {
  await page.route("**/api/owid/search**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        ok: true,
        data: {
          query: "전기차",
          translatedQuery: "electric car",
          usedAutoTranslation: true,
          totalMatches: 18,
          usedFallbackCatalog: false,
          results: [
            {
              slug: "electric-car-sales",
              labelKo: "연간 전기차 판매 대수",
              titleEn: "Electric car sales",
              subtitle: "매년 새로 판매된 전기차 대수 추이",
              unitHint: "대/년",
              availableEntities: ["World", "China", "South Korea"],
              isCurated: true,
            },
          ],
        },
      }),
    });
  });

  await page.route("**/api/owid?*", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        ok: true,
        data: {
          slug: "electric-car-sales",
          title: "연간 전기차 판매 대수",
          titleEn: "Electric car sales",
          subtitle: "Annual new electric cars sold.",
          columnKey: "ev_sales",
          columnTitle: "Electric car sales",
          availableColumns: [
            { key: "ev_sales", title: "Electric car sales", unit: "cars", shortUnit: "" },
          ],
          availableEntities: ["World", "China", "South Korea"],
          resolvedEntities: ["World", "China"],
          unit: "만 대",
          timeUnit: "year",
          startYear: 2012,
          endYear: 2024,
          cached: false,
          sourceUrl: "https://ourworldindata.org/grapher/electric-car-sales",
          series: [
            {
              id: "owid-electric-car-sales-World",
              name: "전 세계 · 연간 전기차 판매 대수",
              unit: "만 대",
              metricKind: "count",
              nonNegative: true,
              points: [
                { date: "2018-01-01", value: 210 },
                { date: "2020-01-01", value: 300 },
                { date: "2022-01-01", value: 1020 },
                { date: "2024-01-01", value: 1700 },
              ],
            },
            {
              id: "owid-electric-car-sales-China",
              name: "중국 · 연간 전기차 판매 대수",
              unit: "만 대",
              metricKind: "count",
              nonNegative: true,
              points: [
                { date: "2018-01-01", value: 110 },
                { date: "2020-01-01", value: 115 },
                { date: "2022-01-01", value: 590 },
                { date: "2024-01-01", value: 1100 },
              ],
            },
          ],
        },
      }),
    });
  });

  await page.goto("/workspace?mode=new&source=owid");
  await expect(
    page.getByText("Our World in Data 전체 차트 검색 (한글 · 영어 지원)")
  ).toBeVisible();

  await page.locator("#owid-search-input").fill("전기차");
  await page.getByRole("button", { name: "차트 검색" }).click();
  await expect(page.getByText(/electric car/)).toBeVisible();

  await page.getByRole("button", { name: "선택한 OWID 데이터 불러오기" }).click();
  await expect(
    page.getByText(/적용됨: 전 세계 · 연간 전기차 판매 대수/)
  ).toBeVisible();

  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, "09-owid-collect.png"),
    fullPage: false,
  });

  await page.getByRole("button", { name: "바로 그래프 보기" }).click();
  await expect(
    page.getByRole("heading", { name: "전 세계 · 연간 전기차 판매 대수" })
  ).toBeVisible();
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
  await expect(page.getByText("이 그래프에서 미분 f'(x)가 뜻하는 것")).toBeVisible();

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
  await expect(page.getByText("이 그래프에서 정적분이 뜻하는 것")).toBeVisible();
  await page.locator("#integral-answer").fill("126");
  await page.getByRole("button", { name: "검산하기" }).click();
  await expect(page.getByText(/정확합니다!/)).toBeVisible();
  await page.waitForTimeout(450);
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, "04-integral-lab.png"),
    fullPage: false,
  });

  // 6단계: 보고서 주제·동기 설정 (자료 탐색 및 미분·적분 분석 이후)
  await page.getByRole("button", { name: /다음: 보고서 주제·동기 설정/ }).click();
  await expect(page.getByText("Step 6 · 보고서 주제·동기 설정")).toBeVisible();
  await page
    .locator("#topic-motivation")
    .fill("포물선 형태 데이터의 변화율과 누적량을 미분·정적분으로 분석해 보았다.");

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

test("CSV 붙여넣기 업로드 동작 확인", async ({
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
});

test("모바일 화면 반응형 레이아웃 및 30명 이상 동시 접속 안정성 확인", async ({
  page,
}) => {
  const concurrentResults = await Promise.all(
    Array.from({ length: 35 }, (_, idx) =>
      page.request.get(idx % 2 === 0 ? "/api/ai/status" : "/")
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
