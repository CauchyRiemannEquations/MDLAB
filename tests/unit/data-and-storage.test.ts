import { beforeEach, describe, expect, it } from "vitest";
import {
  buildSeriesFromTable,
  parseDelimitedText,
  parseXlsxInput,
} from "@/lib/data/tabularParser";
import { buildIndexedPoints, parseFlexibleDate } from "@/lib/data/timeAxis";
import { SAMPLE_DATASETS } from "@/lib/data/sampleDatasets";
import {
  CAUSATION_CAUTION_MESSAGE,
  generateInquiryQuestions,
} from "@/lib/data/questionEngine";
import {
  createEmptyProject,
  deleteSavedProject,
  exportProjectToJsonString,
  listSavedProjects,
  loadProjectById,
  saveProject,
  validateProjectJson,
} from "@/lib/storage/projectStorage";

describe("CSV / TSV / XLSX 파싱, 중복 날짜, 누락값 및 불규칙 간격 처리", () => {
  it("중복된 날짜와 누락값이 포함된 CSV를 전략별로 정확히 정제하고 오류 행을 안내한다", () => {
    const csv = [
      "날짜,독감,예방접종",
      "2026-01-01,20,10",
      "2026-01-01,30,14", // 중복 날짜 (평균: 25, 12)
      "2026-01-03,,18", // 누락값 + 불규칙 간격(2일)
      "잘못된날짜,50,20", // 날짜 오류 행 (5행)
      "2026-01-10,60,30", // 불규칙 간격(7일)
    ].join("\n");

    const preview = parseDelimitedText(csv);
    expect(preview.hasHeader).toBe(true);
    expect(preview.detectedDateColumn).toBe(0);
    expect(preview.detectedNumericColumns).toEqual([1, 2]);

    // 1) 중복 평균 + 누락값 선형 보간
    const resInterp = buildSeriesFromTable(preview, {
      dateColumnIndex: 0,
      valueColumnIndices: [1, 2],
      missingStrategy: "interpolate",
      duplicateStrategy: "average",
    });
    expect(resInterp.ok).toBe(true);
    expect(resInterp.duplicateCount).toBe(1);
    expect(resInterp.issues.some((i) => i.kind === "invalid_date" && i.rowNumber === 5)).toBe(true);
    expect(resInterp.series[0].points).toEqual([
      { date: "2026-01-01", value: 25 },
      { date: "2026-01-03", value: 42.5 }, // (25 + 60) / 2 보간
      { date: "2026-01-10", value: 60 },
    ]);

    // 2) 불규칙 날짜 간격이 실제 경과 시간(x = 0, 2, 9)에 정확히 반영됨
    const { indexed, hasIrregularGaps } = buildIndexedPoints(
      resInterp.series[0].points,
      "day"
    );
    expect(hasIrregularGaps).toBe(true);
    expect(indexed.map((p) => p.x)).toEqual([0, 2, 9]);

    // 3) 중복 날짜를 오류로 차단하는 옵션
    const resDupError = buildSeriesFromTable(preview, {
      dateColumnIndex: 0,
      valueColumnIndices: [1],
      missingStrategy: "drop",
      duplicateStrategy: "error",
    });
    expect(resDupError.ok).toBe(false);
    expect(resDupError.issues.some((i) => i.kind === "duplicate_date")).toBe(true);
  });

  it("구글 트렌드 multiTimeline.csv의 상단 메타데이터와 '<1' 값을 자동으로 파싱한다", () => {
    const googleTrendsCsv = [
      "카테고리: 모든 카테고리",
      "",
      "주,생성형 AI: (대한민국),전기차: (대한민국)",
      "2026-01-04,<1,42",
      "2026-01-11,15,50",
      "2026-01-18,100,63",
    ].join("\n");

    const preview = parseDelimitedText(googleTrendsCsv);
    expect(preview.hasHeader).toBe(true);
    expect(preview.headers[0]).toBe("주");
    expect(preview.rows).toHaveLength(3);

    const built = buildSeriesFromTable(preview, {
      dateColumnIndex: 0,
      valueColumnIndices: [1, 2],
      missingStrategy: "drop",
      duplicateStrategy: "average",
    });
    expect(built.ok).toBe(true);
    expect(built.series[0].points[0]).toEqual({ date: "2026-01-04", value: 0.5 });
    expect(built.series[0].points[2]).toEqual({ date: "2026-01-18", value: 100 });
  });

  it("다양한 한국어·구분자 날짜 형식을 YYYY-MM-DD로 파싱한다", () => {
    expect(parseFlexibleDate("2026.3.5")).toBe("2026-03-05");
    expect(parseFlexibleDate("2026/11/02")).toBe("2026-11-02");
    expect(parseFlexibleDate("2026년 7월 9일")).toBe("2026-07-09");
    expect(parseFlexibleDate("20260501")).toBe("2026-05-01");
    expect(parseFlexibleDate("2026-02-30")).toBeNull(); // 존재하지 않는 날짜 거부
  });

  it("실제 XLSX 워크북 바이너리를 파싱하여 시계열로 변환한다", async () => {
    const writeXlsxModule = await import("write-excel-file/node");
    const writeXlsxFile = writeXlsxModule.default;
    const buffer = await writeXlsxFile([
      [{ value: "날짜" }, { value: "기온" }],
      [{ value: "2026-07-01" }, { value: 29.4, type: Number }],
      [{ value: "2026-07-08" }, { value: 32.1, type: Number }],
      [{ value: "2026-07-15" }, { value: 34.8, type: Number }],
    ]).toBuffer();

    const preview = await parseXlsxInput(new Uint8Array(buffer));
    expect(preview.headers).toEqual(["날짜", "기온"]);
    expect(preview.rows).toHaveLength(3);

    const built = buildSeriesFromTable(preview, {
      dateColumnIndex: 0,
      valueColumnIndices: [1],
      missingStrategy: "drop",
      duplicateStrategy: "average",
      unit: "°C",
    });
    expect(built.ok).toBe(true);
    expect(built.series[0].points[2]).toEqual({ date: "2026-07-15", value: 34.8 });
  });
});

describe("학습용 가상 데이터, 탐구 질문 엔진, 로컬 프로젝트 저장 및 복구", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("최소 6개 이상의 학습용 가상 데이터가 제공되며 모두 가상 데이터 배지를 포함한다", () => {
    expect(SAMPLE_DATASETS.length).toBeGreaterThanOrEqual(6);
    for (const ds of SAMPLE_DATASETS) {
      expect(ds.badge).toBe("학습용 가상 데이터");
      expect(ds.series.length).toBeGreaterThanOrEqual(1);
      expect(ds.series[0].points.length).toBeGreaterThanOrEqual(7);
    }
  });

  it("규칙 기반 탐구 질문 엔진은 결론을 자동 생성하지 않고 탐구 질문과 인과관계 주의 문구를 제공한다", () => {
    const questions = generateInquiryQuestions({
      metricKind: "search_trend_ratio",
      seriesName: "독감",
      timeUnit: "day",
      regression: null,
      calculus: null,
      integral: null,
      areaBetween: null,
      hasNewsArticles: true,
    });
    expect(questions.length).toBeGreaterThanOrEqual(4);
    expect(questions.some((q) => q.question.includes("인과관계"))).toBe(true);
    expect(CAUSATION_CAUTION_MESSAGE).toContain("인과관계");
  });

  it("프로젝트를 로컬 저장소에 저장·복구·삭제하고 JSON 파일 백업/불러오기를 검증한다", () => {
    const proj = createEmptyProject({
      title: "독감 관심도 미적분 탐구",
      careerField: "의학·보건",
      mainKeyword: "독감",
    });
    proj.currentStep = "derivative";
    proj.derivativeLab.derivativeExpr.studentInput = "-6x + 18";

    const saveRes = saveProject(proj);
    expect(saveRes.ok).toBe(true);

    const list = listSavedProjects();
    expect(list).toHaveLength(1);
    expect(list[0].title).toBe("독감 관심도 미적분 탐구");

    const restored = loadProjectById(proj.id);
    expect(restored).not.toBeNull();
    expect(restored?.currentStep).toBe("derivative");
    expect(restored?.derivativeLab.derivativeExpr.studentInput).toBe("-6x + 18");

    // JSON 직렬화 및 스키마 검증
    const jsonText = exportProjectToJsonString(proj);
    const validated = validateProjectJson(JSON.parse(jsonText));
    expect(validated.ok).toBe(true);

    const invalidCheck = validateProjectJson({ hello: "invalid" });
    expect(invalidCheck.ok).toBe(false);

    deleteSavedProject(proj.id);
    expect(listSavedProjects()).toHaveLength(0);
  });
});
