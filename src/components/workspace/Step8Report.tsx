"use client";

import React from "react";
import {
  AlertTriangle,
  Download,
  FileCode2,
  FileDown,
  FileJson,
  FileText,
  Printer,
} from "lucide-react";
import { MathFormula } from "@/components/math/MathFormula";
import {
  buildReportMarkdown,
  buildReportPlainText,
  buildSeriesCsv,
} from "@/lib/export/reportExport";
import { exportProjectToJsonString } from "@/lib/storage/projectStorage";
import { formatPolynomialLatex } from "@/lib/math/polynomial";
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
import { Button } from "@/components/ui/button";
import { Badge, Input } from "@/components/ui/form-elements";

interface Step8ReportProps {
  project: InquiryProject;
  primarySeries: DataSeries | null;
  indexedPoints: IndexedDataPoint[];
  activeCoeffs: number[];
  activeMetrics: FitMetrics | null;
  calculus: IntervalCalculusAnalysis | null;
  integral: DefiniteIntegralAnalysis | null;
  onUpdate: (updater: (prev: InquiryProject) => InquiryProject) => void;
}

function downloadBlob(content: string, fileName: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function Step8Report({
  project,
  primarySeries,
  indexedPoints,
  activeCoeffs,
  activeMetrics,
  calculus,
  integral,
  onUpdate,
}: Step8ReportProps) {
  const exportCtx = {
    project,
    primarySeries,
    indexedPoints,
    activeCoeffs,
    activeMetrics,
    calculus,
    integral,
  };

  const title =
    project.report.reportTitle ||
    project.topic.title ||
    "수학적 모델링 탐구보고서";
  const unitLabel = getTimeUnitLabel(project.visualization.timeUnit);
  const fLatex = formatPolynomialLatex(activeCoeffs, {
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
  const allowCsv = project.dataset.source?.allowCsvExport ?? false;

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadMd = () => {
    const md = buildReportMarkdown(exportCtx);
    downloadBlob(md, `mdlab-report-${Date.now()}.md`, "text/markdown;charset=utf-8");
  };

  const handleDownloadTxt = () => {
    const txt = buildReportPlainText(exportCtx);
    downloadBlob(txt, `mdlab-report-${Date.now()}.txt`, "text/plain;charset=utf-8");
  };

  const handleDownloadCsv = () => {
    if (!allowCsv) return;
    const csv = buildSeriesCsv(project.dataset.series);
    downloadBlob(csv, `mdlab-data-${Date.now()}.csv`, "text/csv;charset=utf-8");
  };

  const handleDownloadProjectJson = () => {
    const json = exportProjectToJsonString(project);
    downloadBlob(
      json,
      `mdlab-project-${project.topic.mainKeyword || "saved"}.mdlab.json`,
      "application/json;charset=utf-8"
    );
  };

  const handleDownloadSnapshot = (url: string | undefined, name: string) => {
    if (!url) return;
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 md:p-6">
      {/* 상단 내보내기 컨트롤 바 (인쇄 시 숨김) */}
      <div className="no-print space-y-4 rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-indigo-600">
              Step 8 · 탐구보고서 완성 및 내보내기
            </div>
            <h1 className="mt-1 text-xl font-bold text-slate-900">
              A4 탐구보고서 미리보기 및 저장
            </h1>
            <p className="mt-1 text-xs text-slate-600">
              그래프, 수집 조건, 선택한 다항함수는 자동으로 삽입되며, 직접 작성한 동기·계산 과정·해석·결론이 하나의 A4 보고서로 구성됩니다.
            </p>
          </div>
          <Button type="button" size="lg" onClick={handlePrint}>
            <Printer className="h-4 w-4" />
            인쇄 / PDF 저장 (A4)
          </Button>
        </div>

        {/* 보고서 표지 메타데이터 (로컬 전용, 서버 미전송) */}
        <div className="grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              보고서 제목
            </label>
            <Input
              className="mt-1 text-xs"
              value={project.report.reportTitle}
              placeholder={project.topic.title || "탐구보고서 제목 입력"}
              onChange={(e) =>
                onUpdate((prev) => ({
                  ...prev,
                  report: { ...prev.report, reportTitle: e.target.value },
                }))
              }
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              소속 / 모둠 (선택 · 로컬 인쇄용)
            </label>
            <Input
              className="mt-1 text-xs"
              placeholder="예: 수학 모델링 모둠 (서버에 저장되지 않음)"
              value={project.report.classLabel}
              onChange={(e) =>
                onUpdate((prev) => ({
                  ...prev,
                  report: { ...prev.report, classLabel: e.target.value },
                }))
              }
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              작성자 표기 (선택 · 로컬 인쇄용)
            </label>
            <Input
              className="mt-1 text-xs"
              placeholder="인쇄본 헤더에만 표시됩니다"
              value={project.report.authorLabel}
              onChange={(e) =>
                onUpdate((prev) => ({
                  ...prev,
                  report: { ...prev.report, authorLabel: e.target.value },
                }))
              }
            />
          </div>
        </div>

        {/* 다양한 내보내기 버튼 */}
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
          <Button type="button" variant="outline" size="sm" onClick={handleDownloadMd}>
            <FileCode2 className="h-4 w-4" />
            Markdown (.md) 저장
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={handleDownloadTxt}>
            <FileText className="h-4 w-4" />
            일반 텍스트 (.txt) 저장
          </Button>
          {project.report.chartSnapshots.modelChart && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                handleDownloadSnapshot(
                  project.report.chartSnapshots.modelChart,
                  "mdlab-model-graph.png"
                )
              }
            >
              <Download className="h-4 w-4" />
              모델 그래프 PNG 저장
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!allowCsv}
            title={
              allowCsv
                ? "수집한 데이터를 CSV로 내보냅니다"
                : "현재 데이터 출처에서는 원시 CSV 내보내기가 제한되어 있습니다"
            }
            onClick={handleDownloadCsv}
          >
            <FileDown className="h-4 w-4" />
            데이터 CSV 내보내기 {!allowCsv && "(약관 제한)"}
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleDownloadProjectJson}
          >
            <FileJson className="h-4 w-4" />
            탐구 프로젝트 파일(.mdlab.json) 백업
          </Button>
        </div>
      </div>

      {/* A4 탐구보고서 본문 시트 */}
      <article className="print-report-sheet mx-auto max-w-[210mm] rounded-xl border border-slate-200 bg-white p-8 shadow-sm md:p-10 space-y-6">
        {/* 1. 탐구 제목 헤더 */}
        <header className="border-b-2 border-slate-900 pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span className="font-semibold text-indigo-700">
              데이터 기반 수학적 모델링 탐구보고서 · MDLAB
            </span>
            <span>작성일: {new Date().toISOString().slice(0, 10)}</span>
          </div>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-950">
            {title}
          </h2>
          <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs text-slate-700">
            <span>
              <strong>탐구 분야:</strong> {project.topic.careerField || "미지정"}
            </span>
            <span>·</span>
            <span>
              <strong>핵심 키워드:</strong> {project.topic.mainKeyword || "-"}
            </span>
            {project.report.classLabel && (
              <>
                <span>·</span>
                <span>
                  <strong>소속:</strong> {project.report.classLabel}
                </span>
              </>
            )}
            {project.report.authorLabel && (
              <>
                <span>·</span>
                <span>
                  <strong>작성자:</strong> {project.report.authorLabel}
                </span>
              </>
            )}
            {project.dataset.source?.isSample && (
              <Badge variant="amber">학습용 가상 데이터</Badge>
            )}
          </div>
        </header>

        {/* 2. 탐구 동기 및 배경 */}
        <section className="print-break-avoid space-y-1.5">
          <h3 className="text-base font-bold text-slate-900">
            1. 탐구 동기 및 배경
          </h3>
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
            {project.topic.motivation || "작성된 내용이 없습니다. (6단계에서 입력)"}
          </p>
        </section>

        {/* 3. 탐구 질문 */}
        <section className="print-break-avoid space-y-1.5">
          <h3 className="text-base font-bold text-slate-900">2. 탐구 질문</h3>
          <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-700">
            {project.topic.researchQuestions
              .filter((q) => q.trim())
              .map((q, idx) => (
                <li key={idx}>{q}</li>
              ))}
            {project.topic.researchQuestions.every((q) => !q.trim()) && (
              <li className="list-none text-slate-400">작성된 탐구 질문이 없습니다.</li>
            )}
          </ol>
        </section>

        {/* 4. 데이터 출처와 수집 조건 */}
        <section className="print-break-avoid space-y-2">
          <h3 className="text-base font-bold text-slate-900">
            3. 데이터 출처와 수집 조건
          </h3>
          {project.dataset.source?.isSample && (
            <div className="flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              본 탐구는 실제 통계가 아닌 MDLAB 기본 제공 &lsquo;학습용 가상 데이터&rsquo;를 사용하여 수행했습니다.
            </div>
          )}
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 text-xs leading-relaxed text-slate-700 space-y-1">
            <div>
              <strong>데이터 출처:</strong>{" "}
              {project.dataset.source?.sourceLabel ?? "-"}
            </div>
            <div>
              <strong>분석 지표:</strong> {primarySeries?.name ?? "-"} (단위:{" "}
              {primarySeries?.unit ?? "-"})
            </div>
            <div>
              <strong>분석 기간 및 표본 수:</strong> {startDate} ~ {endDate} (총{" "}
              {indexedPoints.length}개 시점)
            </div>
            <div>
              <strong>독립변수 x 정의:</strong> {startDate}을 x = 0으로 둔 경과 시간({unitLabel}), 분석 구간{" "}
              <span className="font-mono">
                {minX.toFixed(1)} ≤ x ≤ {maxX.toFixed(1)}
              </span>
            </div>
            {project.dataset.source?.naverQuery && (
              <div>
                <strong>NAVER API HUB 조건:</strong>{" "}
                {project.dataset.source.naverQuery.startDate} ~{" "}
                {project.dataset.source.naverQuery.endDate} (단위:{" "}
                {project.dataset.source.naverQuery.timeUnit}, 상대 검색 관심도 0~100)
              </div>
            )}
            {project.dataset.source?.worldBankQuery && (
              <div>
                <strong>World Bank 조회 조건:</strong>{" "}
                {project.dataset.source.worldBankQuery.indicatorLabel} (
                {project.dataset.source.worldBankQuery.indicatorId}) ·{" "}
                {project.dataset.source.worldBankQuery.countries
                  .map((c) => c.name)
                  .join(" vs ")}{" "}
                · {project.dataset.source.worldBankQuery.startYear}~
                {project.dataset.source.worldBankQuery.endYear}년
              </div>
            )}
            {project.dataset.source?.owidQuery && (
              <div>
                <strong>Our World in Data 조회 조건:</strong>{" "}
                {project.dataset.source.owidQuery.title} (
                {project.dataset.source.owidQuery.slug}) ·{" "}
                {project.dataset.source.owidQuery.entities.join(" vs ")} ·{" "}
                {project.dataset.source.owidQuery.startYear}~
                {project.dataset.source.owidQuery.endYear}년
              </div>
            )}
          </div>
        </section>

        {/* 5. 수집 데이터 그래프 */}
        <section className="print-break-avoid space-y-2">
          <h3 className="text-base font-bold text-slate-900">
            4. 수집 데이터 및 모델링 그래프
          </h3>
          <div className="grid gap-4 md:grid-cols-2">
            {project.report.chartSnapshots.rawChart && (
              <figure className="rounded-lg border border-slate-200 p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={project.report.chartSnapshots.rawChart}
                  alt="수집 데이터 시계열 그래프"
                  className="w-full rounded"
                />
                <figcaption className="mt-1.5 text-center text-[11px] text-slate-500">
                  [그림 1] 수집 데이터 시계열 그래프
                </figcaption>
              </figure>
            )}
            {project.report.chartSnapshots.modelChart && (
              <figure className="rounded-lg border border-slate-200 p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={project.report.chartSnapshots.modelChart}
                  alt="다항함수 근사 모델 그래프"
                  className="w-full rounded"
                />
                <figcaption className="mt-1.5 text-center text-[11px] text-slate-500">
                  [그림 2] 선택한 다항함수 근사 그래프
                </figcaption>
              </figure>
            )}
          </div>
          {!project.report.chartSnapshots.rawChart &&
            !project.report.chartSnapshots.modelChart && (
              <p className="rounded-lg border border-dashed border-slate-300 p-3 text-xs text-slate-500">
                2·3·4·5단계에서 &lsquo;다음&rsquo; 버튼 또는 &lsquo;PNG 저장&rsquo; 버튼을 누르면 그래프 이미지가 이곳에 자동으로 첨부됩니다.
              </p>
            )}
          {project.visualization.observationNote && (
            <p className="whitespace-pre-wrap text-sm text-slate-700">
              <strong>데이터 관찰 내용:</strong>{" "}
              {project.visualization.observationNote}
            </p>
          )}
        </section>

        {/* 6. 선택한 근사함수 및 선택 이유 */}
        <section className="print-break-avoid space-y-2">
          <h3 className="text-base font-bold text-slate-900">
            5. 선택한 근사함수 및 선택 이유
          </h3>
          <div className="rounded-lg border border-indigo-100 bg-indigo-50/40 p-3.5 text-center">
            <MathFormula latex={fLatex} display />
            {activeMetrics && (
              <div className="mt-1 font-mono text-xs text-slate-600">
                참고 지표: R² = {activeMetrics.rSquared.toFixed(4)} · RMSE ={" "}
                {activeMetrics.rmse.toFixed(2)} (
                {project.modeling.manualMode
                  ? "수동 모델링"
                  : `${project.modeling.degree}차 최소제곱 다항회귀`}
                )
              </div>
            )}
          </div>
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
            {project.modeling.selectionReason || "모델 선택 이유를 3단계에서 작성해 주세요."}
          </p>
        </section>

        {/* 7. 미분을 활용한 분석과 계산 과정 */}
        <section className="print-break-avoid space-y-2.5">
          <h3 className="text-base font-bold text-slate-900">
            6. 미분을 활용한 분석과 계산 과정
          </h3>
          {project.report.chartSnapshots.derivativeChart && (
            <figure className="mx-auto max-w-xl rounded-lg border border-slate-200 p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={project.report.chartSnapshots.derivativeChart}
                alt="미분 탐구 그래프"
                className="w-full rounded"
              />
              <figcaption className="mt-1 text-center text-[11px] text-slate-500">
                [그림 3] 미분 탐구(접선·도함수) 그래프
              </figcaption>
            </figure>
          )}
          <div className="space-y-2 rounded-lg border border-slate-200 p-4 text-sm text-slate-700">
            <div>
              <strong>평균변화율:</strong> 구간 [{project.derivativeLab.avgRate.x1.toFixed(1)},{" "}
              {project.derivativeLab.avgRate.x2.toFixed(1)}] · 계산값{" "}
              <span className="font-mono font-semibold">
                {project.derivativeLab.avgRate.studentAnswer || "(미입력)"}
              </span>
              {project.derivativeLab.avgRate.interpretation && (
                <p className="mt-0.5 text-xs text-slate-600">
                  → {project.derivativeLab.avgRate.interpretation}
                </p>
              )}
            </div>
            <div>
              <strong>순간변화율:</strong> 시점 x₀ ={" "}
              {project.derivativeLab.instRate.x0.toFixed(1)} · 계산값{" "}
              <span className="font-mono font-semibold">
                {project.derivativeLab.instRate.studentAnswer || "(미입력)"}
              </span>
              {project.derivativeLab.instRate.unitAndMeaning && (
                <p className="mt-0.5 text-xs text-slate-600">
                  → {project.derivativeLab.instRate.unitAndMeaning}
                </p>
              )}
            </div>
            <div>
              <strong>직접 구한 도함수:</strong>{" "}
              <span className="font-mono font-semibold">
                f&apos;(x) = {project.derivativeLab.derivativeExpr.studentInput || "(미입력)"}
              </span>
              {project.derivativeLab.derivativeExpr.monotonicityNote && (
                <p className="mt-0.5 text-xs text-slate-600">
                  증감 구간: {project.derivativeLab.derivativeExpr.monotonicityNote}
                </p>
              )}
              {project.derivativeLab.derivativeExpr.extremaNote && (
                <p className="mt-0.5 text-xs text-slate-600">
                  극값 분석: {project.derivativeLab.derivativeExpr.extremaNote}
                </p>
              )}
            </div>
            <div>
              <strong>최댓값 시점 vs 증가 속도 최댓값 시점:</strong> 함숫값 최대{" "}
              <span className="font-mono">
                x = {project.derivativeLab.maxChangeRate.studentMaxX || "-"}
              </span>
              , 증가 속도 최대{" "}
              <span className="font-mono">
                x = {project.derivativeLab.maxChangeRate.studentFastestX || "-"}
              </span>
              {project.derivativeLab.maxChangeRate.distinctionNote && (
                <p className="mt-0.5 text-xs text-slate-600">
                  → {project.derivativeLab.maxChangeRate.distinctionNote}
                </p>
              )}
            </div>
          </div>
        </section>

        {/* 8. 정적분을 활용한 분석과 계산 과정 */}
        <section className="print-break-avoid space-y-2.5">
          <h3 className="text-base font-bold text-slate-900">
            7. 정적분을 활용한 분석과 계산 과정
          </h3>
          {project.report.chartSnapshots.integralChart && (
            <figure className="mx-auto max-w-xl rounded-lg border border-slate-200 p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={project.report.chartSnapshots.integralChart}
                alt="정적분 그래프"
                className="w-full rounded"
              />
              <figcaption className="mt-1 text-center text-[11px] text-slate-500">
                [그림 4] 정적분 구간 음영 그래프
              </figcaption>
            </figure>
          )}
          <div className="space-y-2 rounded-lg border border-slate-200 p-4 text-sm text-slate-700">
            <div>
              <strong>적분 구간:</strong> [{project.integralLab.a.toFixed(1)},{" "}
              {project.integralLab.b.toFixed(1)}] ({unitLabel}) · 직접 계산값:{" "}
              <span className="font-mono font-semibold">
                {project.integralLab.studentIntegralAnswer || "(미입력)"}
              </span>
            </div>
            {project.integralLab.calculationProcess && (
              <div>
                <strong>계산 과정:</strong>
                <p className="mt-0.5 whitespace-pre-wrap font-mono text-xs text-slate-600">
                  {project.integralLab.calculationProcess}
                </p>
              </div>
            )}
            {project.integralLab.interpretation && (
              <div>
                <strong>정적분 해석 및 단위:</strong>
                <p className="mt-0.5 whitespace-pre-wrap text-xs text-slate-600">
                  {project.integralLab.interpretation}
                </p>
              </div>
            )}
            {project.integralLab.comparePeriod.comparisonNote && (
              <div>
                <strong>두 기간 비교:</strong>
                <p className="mt-0.5 whitespace-pre-wrap text-xs text-slate-600">
                  {project.integralLab.comparePeriod.comparisonNote}
                </p>
              </div>
            )}
            {project.integralLab.betweenCurves.note && (
              <div>
                <strong>두 함수 사이의 넓이:</strong>
                <p className="mt-0.5 whitespace-pre-wrap text-xs text-slate-600">
                  {project.integralLab.betweenCurves.note}
                </p>
              </div>
            )}
          </div>
        </section>

        {/* 9. 실제 현상과의 연관성 */}
        <section className="print-break-avoid space-y-2">
          <h3 className="text-base font-bold text-slate-900">
            8. 실제 현상과의 연관성
          </h3>
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
            {project.summary.realWorldConnection || "7단계에서 작성해 주세요."}
          </p>
          {project.summary.selectedQuestions.length > 0 && (
            <div className="mt-2 space-y-2 rounded-lg bg-slate-50 p-3.5 text-xs">
              {project.summary.selectedQuestions.map((q, idx) => (
                <div key={idx}>
                  <div className="font-bold text-slate-900">Q{idx + 1}. {q}</div>
                  <div className="mt-0.5 whitespace-pre-wrap text-slate-700">
                    {project.summary.questionAnswers[q] || "(미작성)"}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 10. 수학적 모델의 한계 */}
        <section className="print-break-avoid space-y-1.5">
          <h3 className="text-base font-bold text-slate-900">
            9. 수학적 모델의 한계
          </h3>
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
            {project.summary.modelLimitations || "7단계에서 작성해 주세요."}
          </p>
        </section>

        {/* 11. 탐구 결론 및 느낀 점 */}
        <section className="print-break-avoid space-y-1.5">
          <h3 className="text-base font-bold text-slate-900">
            10. 탐구 결론 및 느낀 점
          </h3>
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
            {project.summary.conclusion || "7단계에서 작성해 주세요."}
          </p>
        </section>
      </article>
    </div>
  );
}
