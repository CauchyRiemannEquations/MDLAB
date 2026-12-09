/**
 * 탐구보고서 Markdown / 일반 텍스트 / CSV 내보내기 생성 유틸리티
 */

import { formatPolynomialPlain } from "@/lib/math/polynomial";
import type {
  DefiniteIntegralAnalysis,
  IntervalCalculusAnalysis,
} from "@/lib/math/calculus";
import type { FitMetrics } from "@/lib/math/regression";
import { getTimeUnitLabel } from "@/lib/data/timeAxis";
import type {
  DataSeries,
  IndexedDataPoint,
  InquiryProject,
} from "@/lib/data/types";

export interface ReportExportContext {
  project: InquiryProject;
  primarySeries: DataSeries | null;
  indexedPoints: IndexedDataPoint[];
  activeCoeffs: number[];
  activeMetrics: FitMetrics | null;
  calculus: IntervalCalculusAnalysis | null;
  integral: DefiniteIntegralAnalysis | null;
}

export function buildReportMarkdown(ctx: ReportExportContext): string {
  const {
    project,
    primarySeries,
    indexedPoints,
    activeCoeffs,
    activeMetrics,
  } = ctx;
  const title =
    project.report.reportTitle ||
    project.topic.title ||
    "수학적 모델링 탐구보고서";
  const unitLabel = getTimeUnitLabel(project.visualization.timeUnit);
  const fPlain = formatPolynomialPlain(activeCoeffs, {
    fnName: "f",
    maxDecimals:
      project.modeling.calculationMode === "exact"
        ? 6
        : project.modeling.displayDecimals,
  });

  const startDate = indexedPoints[0]?.date ?? "-";
  const endDate = indexedPoints[indexedPoints.length - 1]?.date ?? "-";
  const minX = indexedPoints[0]?.x ?? 0;
  const maxX = indexedPoints[indexedPoints.length - 1]?.x ?? 0;

  const lines: string[] = [
    `# ${title}`,
    "",
    `- **탐구 분야**: ${project.topic.careerField || "미지정"}`,
    `- **핵심 키워드**: ${project.topic.mainKeyword || "-"}`,
    ...(project.report.classLabel ? [`- **소속/모둠**: ${project.report.classLabel}`] : []),
    ...(project.report.authorLabel ? [`- **작성자**: ${project.report.authorLabel}`] : []),
    `- **작성일**: ${new Date().toISOString().slice(0, 10)}`,
    ...(project.dataset.source?.isSample
      ? ["- **데이터 구분**: ⚠️ 학습용 가상 데이터"]
      : []),
    "",
    "## 1. 탐구 동기 및 배경",
    project.topic.motivation || "(작성 내용 없음)",
    "",
    "## 2. 탐구 질문",
    ...project.topic.researchQuestions
      .filter((q) => q.trim())
      .map((q, i) => `${i + 1}. ${q}`),
    ...(project.topic.researchQuestions.every((q) => !q.trim())
      ? ["(작성 내용 없음)"]
      : []),
    "",
    "## 3. 데이터 출처와 수집 조건",
    `- **출처**: ${project.dataset.source?.sourceLabel ?? "-"}`,
    `- **설명**: ${project.dataset.source?.description ?? "-"}`,
    `- **분석 대상 계열**: ${primarySeries?.name ?? "-"} (단위: ${primarySeries?.unit ?? "-"})`,
    `- **분석 기간**: ${startDate} ~ ${endDate} (총 ${indexedPoints.length}개 시점)`,
    `- **독립변수 x 정의**: ${startDate}을 x = 0으로 둔 경과 시간 (${unitLabel}), 분석 구간 ${minX.toFixed(1)} ≤ x ≤ ${maxX.toFixed(1)}`,
    ...(project.dataset.source?.naverQuery
      ? [
          `- **NAVER API HUB 조회 조건**: ${project.dataset.source.naverQuery.startDate} ~ ${project.dataset.source.naverQuery.endDate}, 단위=${project.dataset.source.naverQuery.timeUnit}`,
        ]
      : []),
    ...(project.dataset.source?.worldBankQuery
      ? [
          `- **World Bank 조회 조건**: ${project.dataset.source.worldBankQuery.indicatorLabel} (${project.dataset.source.worldBankQuery.indicatorId}), 국가=${project.dataset.source.worldBankQuery.countries.map((c) => c.name).join(" vs ")}, 기간=${project.dataset.source.worldBankQuery.startYear}~${project.dataset.source.worldBankQuery.endYear}`,
        ]
      : []),
    ...(project.dataset.source?.owidQuery
      ? [
          `- **Our World in Data 조회 조건**: ${project.dataset.source.owidQuery.title} (${project.dataset.source.owidQuery.slug}), 대상=${project.dataset.source.owidQuery.entities.join(" vs ")}, 기간=${project.dataset.source.owidQuery.startYear}~${project.dataset.source.owidQuery.endYear}`,
        ]
      : []),
    "",
    "## 4. 수집 데이터 관찰",
    project.visualization.observationNote || "(작성 내용 없음)",
    "",
    "## 5. 선택한 근사함수 및 선택 이유",
    `- **모델 유형**: ${project.modeling.manualMode ? "수동 모델링" : `${project.modeling.degree}차 다항회귀`} (${project.modeling.calculationMode === "rounded" ? "반올림 표시 식 기준" : "고정밀 계수 기준"})`,
    `- **근사 다항함수**: \`${fPlain}\``,
    ...(activeMetrics
      ? [
          `- **적합도 참고 지표**: R² = ${activeMetrics.rSquared.toFixed(4)}, RMSE = ${activeMetrics.rmse.toFixed(2)}`,
        ]
      : []),
    "",
    "### 모델 선택 이유",
    project.modeling.selectionReason || "(작성 내용 없음)",
    "",
    "## 6. 미분을 활용한 분석과 계산 과정",
    `- **평균변화율 구간**: x₁ = ${project.derivativeLab.avgRate.x1.toFixed(1)}, x₂ = ${project.derivativeLab.avgRate.x2.toFixed(1)} → 직접 계산값: ${project.derivativeLab.avgRate.studentAnswer || "(미입력)"}`,
    `  - 해석: ${project.derivativeLab.avgRate.interpretation || "(작성 내용 없음)"}`,
    `- **순간변화율 시점**: x₀ = ${project.derivativeLab.instRate.x0.toFixed(1)} → 직접 계산값: ${project.derivativeLab.instRate.studentAnswer || "(미입력)"}`,
    `  - 단위 및 의미: ${project.derivativeLab.instRate.unitAndMeaning || "(작성 내용 없음)"}`,
    `- **직접 구한 도함수**: f'(x) = ${project.derivativeLab.derivativeExpr.studentInput || "(미입력)"}`,
    `  - 증가·감소 구간: ${project.derivativeLab.derivativeExpr.monotonicityNote || "(작성 내용 없음)"}`,
    `  - 극대·극소 분석: ${project.derivativeLab.derivativeExpr.extremaNote || "(작성 내용 없음)"}`,
    `- **최댓값 시점 vs 증가 속도 최대 시점**: 함숫값 최대 x = ${project.derivativeLab.maxChangeRate.studentMaxX || "-"}, 증가 속도 최대 x = ${project.derivativeLab.maxChangeRate.studentFastestX || "-"}`,
    `  - 차이 해석: ${project.derivativeLab.maxChangeRate.distinctionNote || "(작성 내용 없음)"}`,
    "",
    "## 7. 정적분을 활용한 분석과 계산 과정",
    `- **적분 구간**: [${project.integralLab.a.toFixed(1)}, ${project.integralLab.b.toFixed(1)}] (${unitLabel})`,
    `- **직접 계산 정적분값**: ${project.integralLab.studentIntegralAnswer || "(미입력)"}`,
    `- **계산 과정**: ${project.integralLab.calculationProcess || "(작성 내용 없음)"}`,
    `- **결과·단위 해석**: ${project.integralLab.interpretation || "(작성 내용 없음)"}`,
    ...(project.integralLab.comparePeriod.comparisonNote
      ? [
          `- **두 기간 비교 해석**: ${project.integralLab.comparePeriod.comparisonNote}`,
        ]
      : []),
    ...(project.integralLab.betweenCurves.note
      ? [
          `- **두 함수 사이의 넓이 해석**: ${project.integralLab.betweenCurves.note}`,
        ]
      : []),
    "",
    "## 8. 실제 현상과의 연관성",
    project.summary.realWorldConnection || "(작성 내용 없음)",
    ...(project.summary.selectedQuestions.length > 0
      ? [
          "",
          "### 추가 탐구 질문 답변",
          ...project.summary.selectedQuestions.flatMap((q, i) => [
            `**Q${i + 1}. ${q}**`,
            project.summary.questionAnswers[q] || "(미작성)",
            "",
          ]),
        ]
      : []),
    "",
    "## 9. 수학적 모델의 한계",
    project.summary.modelLimitations || "(작성 내용 없음)",
    "",
    "## 10. 탐구 결론 및 느낀 점",
    project.summary.conclusion || "(작성 내용 없음)",
    "",
    "---",
    "_본 보고서는 데이터 기반 수학적 모델링 플랫폼 MDLAB을 활용하여 직접 계산하고 작성했습니다._",
  ];

  return lines.join("\n");
}

export function buildReportPlainText(ctx: ReportExportContext): string {
  return buildReportMarkdown(ctx)
    .replace(/^#{1,3}\s+/gm, "")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/`(.*?)`/g, "$1");
}

export function buildSeriesCsv(series: DataSeries[]): string {
  if (series.length === 0) return "";
  const allDates = Array.from(
    new Set(series.flatMap((s) => s.points.map((p) => p.date)))
  ).sort();

  const maps = series.map((s) => new Map(s.points.map((p) => [p.date, p.value])));
  const escapeCsv = (val: string) =>
    /[",\n]/.test(val) ? `"${val.replace(/"/g, '""')}"` : val;

  const header = ["날짜", ...series.map((s) => escapeCsv(s.name))].join(",");
  const rows = allDates.map((d) =>
    [d, ...maps.map((m) => (m.has(d) ? String(m.get(d)) : ""))].join(",")
  );
  // UTF-8 BOM 포함으로 엑셀 한글 깨짐 방지
  return `\uFEFF${header}\n${rows.join("\n")}`;
}
