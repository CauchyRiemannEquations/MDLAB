"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  Info,
  Lightbulb,
  XCircle,
} from "lucide-react";
import {
  EChartCanvas,
  type EChartCanvasHandle,
} from "@/components/charts/EChartCanvas";
import { MathFormula } from "@/components/math/MathFormula";
import { InterpretationGuideBox } from "@/components/workspace/InterpretationGuideBox";
import { buildIntegralChartOption } from "@/lib/charts/chartOptions";
import { buildIntegralMeaningGuide } from "@/lib/math/interpretationGuide";
import {
  analyzeAreaBetweenCurves,
  analyzeDefiniteIntegral,
} from "@/lib/math/calculus";
import { verifyNumericAnswer } from "@/lib/math/parser";
import {
  antiderivativePolynomial,
  formatPolynomialLatex,
} from "@/lib/math/polynomial";
import { getTimeUnitLabel } from "@/lib/data/timeAxis";
import type {
  DataSeries,
  IndexedDataPoint,
  InquiryProject,
} from "@/lib/data/types";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/form-elements";

interface Step6IntegralLabProps {
  project: InquiryProject;
  primarySeries: DataSeries | null;
  comparisonSeries: DataSeries | null;
  indexedPoints: IndexedDataPoint[];
  activeCoeffs: number[];
  comparisonCoeffs: number[] | null;
  onUpdate: (updater: (prev: InquiryProject) => InquiryProject) => void;
  onCaptureSnapshot: (key: "integralChart", dataUrl: string) => void;
  onNext: () => void;
}

export function Step6IntegralLab({
  project,
  primarySeries,
  comparisonSeries,
  indexedPoints,
  activeCoeffs,
  comparisonCoeffs,
  onUpdate,
  onCaptureSnapshot,
  onNext,
}: Step6IntegralLabProps) {
  const chartRef = useRef<EChartCanvasHandle | null>(null);
  const [subTab, setSubTab] = useState<"basic" | "compare" | "between">("basic");
  const [integralFeedback, setIntegralFeedback] = useState<string | null>(null);
  const [betweenFeedback, setBetweenFeedback] = useState<string | null>(null);

  const minX = indexedPoints[0]?.x ?? 0;
  const maxX = indexedPoints[indexedPoints.length - 1]?.x ?? 6;
  const unitLabel = getTimeUnitLabel(project.visualization.timeUnit);
  const yUnit = primarySeries?.unit ?? "값";
  const isTrendMetric = primarySeries?.metricKind === "search_trend_ratio";

  const clampX = (v: number) => Math.max(minX, Math.min(maxX, v));
  const a = clampX(project.integralLab.a);
  const b = clampX(project.integralLab.b);
  const a2 = clampX(project.integralLab.comparePeriod.a2);
  const b2 = clampX(project.integralLab.comparePeriod.b2);

  const integralAnalysis = useMemo(
    () => analyzeDefiniteIntegral(activeCoeffs, a, b),
    [activeCoeffs, a, b]
  );

  const compareAnalysis = useMemo(
    () => analyzeDefiniteIntegral(activeCoeffs, a2, b2),
    [activeCoeffs, a2, b2]
  );

  const betweenAnalysis = useMemo(() => {
    if (!comparisonCoeffs || comparisonCoeffs.length === 0) return null;
    return analyzeAreaBetweenCurves(activeCoeffs, comparisonCoeffs, a, b);
  }, [activeCoeffs, comparisonCoeffs, a, b]);

  // 선택 구간 내 실제 데이터 합계 (이산 합계 vs 연속 정적분 비교용)
  const discretePointsInRange = useMemo(() => {
    const lo = Math.min(a, b);
    const hi = Math.max(a, b);
    return indexedPoints.filter((p) => p.x >= lo - 1e-6 && p.x <= hi + 1e-6);
  }, [indexedPoints, a, b]);

  const discreteSum = useMemo(
    () => discretePointsInRange.reduce((acc, p) => acc + p.y, 0),
    [discretePointsInRange]
  );

  const integralGuide = useMemo(() => {
    if (!primarySeries) return undefined;
    return buildIntegralMeaningGuide({
      series: primarySeries,
      comparisonSeries,
      timeUnit: project.visualization.timeUnit,
      a,
      b,
      hasNegativeRegion: integralAnalysis.subIntervals.some(
        (s) => s.sign === "negative"
      ),
    });
  }, [
    primarySeries,
    comparisonSeries,
    project.visualization.timeUnit,
    a,
    b,
    integralAnalysis.subIntervals,
  ]);

  const chartOption = useMemo(
    () =>
      buildIntegralChartOption({
        coeffs: activeCoeffs,
        minX,
        maxX,
        a,
        b,
        timeUnit: project.visualization.timeUnit,
        unit: yUnit,
        fName: primarySeries?.name ?? "주 계열",
        comparePeriod:
          subTab === "compare"
            ? { enabled: true, a2, b2 }
            : { enabled: false, a2, b2 },
        betweenCurves:
          subTab === "between" && comparisonCoeffs && comparisonSeries
            ? {
                enabled: true,
                gCoeffs: comparisonCoeffs,
                gName: comparisonSeries.name,
                analysis: betweenAnalysis,
              }
            : undefined,
      }),
    [
      activeCoeffs,
      minX,
      maxX,
      a,
      b,
      project.visualization.timeUnit,
      yUnit,
      primarySeries?.name,
      subTab,
      a2,
      b2,
      comparisonCoeffs,
      comparisonSeries,
      betweenAnalysis,
    ]
  );

  const fExpr = formatPolynomialLatex(activeCoeffs, {
    maxDecimals:
      project.modeling.calculationMode === "exact"
        ? 6
        : project.modeling.displayDecimals,
  });
  const integralLatex = `\\int_{${a.toFixed(1)}}^{${b.toFixed(1)}} \\left(${fExpr}\\right)\\,dx`;
  const antiderivLatex = formatPolynomialLatex(
    antiderivativePolynomial(activeCoeffs),
    { fnName: "F", maxDecimals: 4 }
  );

  const handleVerifyIntegral = () => {
    const res = verifyNumericAnswer(
      project.integralLab.studentIntegralAnswer,
      integralAnalysis.signedIntegral,
      { absTol: 0.15, relTol: 0.015 }
    );
    setIntegralFeedback(res.feedback);
    onUpdate((prev) => ({
      ...prev,
      integralLab: { ...prev.integralLab, verified: res.isCorrect },
    }));
  };

  const handleVerifyBetweenCurves = () => {
    if (!betweenAnalysis) return;
    const res = verifyNumericAnswer(
      project.integralLab.betweenCurves.studentAreaAnswer,
      betweenAnalysis.totalGeometricArea,
      { absTol: 0.2, relTol: 0.02 }
    );
    setBetweenFeedback(res.feedback);
    onUpdate((prev) => ({
      ...prev,
      integralLab: {
        ...prev.integralLab,
        betweenCurves: {
          ...prev.integralLab.betweenCurves,
          verified: res.isCorrect,
        },
      },
    }));
  };

  const handleDownloadPng = () => {
    const url = chartRef.current?.exportPng(2);
    if (!url) return;
    onCaptureSnapshot("integralChart", url);
    const aEl = document.createElement("a");
    aEl.href = url;
    aEl.download = `mdlab-integral-${subTab}.png`;
    aEl.click();
  };

  const handleProceed = () => {
    const url = chartRef.current?.exportPng(2);
    if (url) onCaptureSnapshot("integralChart", url);
    onNext();
  };

  const sliderStep = maxX - minX <= 10 ? 0.5 : 1;

  return (
    <div className="mx-auto grid max-w-[1440px] grid-cols-1 items-start gap-5 p-4 lg:grid-cols-12 lg:p-6">
      {/* 중앙 정적분 그래프 영역 (Stitch 스튜디오 카드) */}
      <div className="flex flex-col rounded-2xl border border-[#d5e2ec]/80 bg-white/95 p-5 shadow-xs lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5">
          <div className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-[#eef4fa] p-1">
            {[
              { id: "basic", label: "기본 · 구간 정적분" },
              { id: "compare", label: "추가 · 두 기간 누적·평균 비교" },
              { id: "between", label: "심화 · 두 함수 사이의 넓이" },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id as typeof subTab)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                  subTab === t.id
                    ? "bg-[#006b5f] text-white shadow-xs"
                    : "text-[#3f4850] hover:bg-white/80 hover:text-[#006b5f]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <Button type="button" variant="outline" size="sm" onClick={handleDownloadPng}>
            <Download className="h-3.5 w-3.5" />
            PNG
          </Button>
        </div>

        {/* 정적분 수식 자동 구성 */}
        <div className="mb-3.5 rounded-xl border border-[#4fdbc8]/55 bg-[#71f8e4]/18 px-4 py-2.5 text-center">
          <MathFormula latex={integralLatex} display />
        </div>

        <div className="relative flex-1 rounded-xl border border-slate-200 bg-white p-2">
          <EChartCanvas
            ref={chartRef}
            option={chartOption}
            height={430}
            ariaLabel="정적분 음영 그래프"
          />
        </div>

        {/* 규칙 기반 정적분 의미 귀띔 + 선택적 Gemini AI 맥락 귀띔 */}
        {primarySeries && integralGuide && (
          <InterpretationGuideBox
            stage="integral"
            integralGuide={integralGuide}
            aiContext={{
              stage: "integral",
              seriesName: primarySeries.name,
              comparisonName: comparisonSeries?.name,
              unit: primarySeries.unit || "값",
              timeUnitLabel: unitLabel,
              startDate: indexedPoints[0]?.date ?? "",
              endDate: indexedPoints[indexedPoints.length - 1]?.date ?? "",
              degree: project.modeling.degree,
              shapeSummary: `적분 구간 [${a.toFixed(1)}, ${b.toFixed(1)}] (${unitLabel}), 구간 길이 ${Math.abs(b - a).toFixed(1)}${unitLabel}`,
              extraNote: integralAnalysis.rootsInInterval.length > 0
                ? "구간 내에 x축 아래(음수) 영역이 포함됨"
                : comparisonSeries
                  ? `${comparisonSeries.name}과(와) 두 곡선 사이 넓이 비교 가능`
                  : undefined,
            }}
          />
        )}

        {/* 중요 개념 안내 배너 */}
        <div className="mt-2.5 space-y-2">
          {isTrendMetric && (
            <div className="flex items-start gap-2 rounded-lg border border-indigo-200 bg-indigo-50/70 px-3 py-2 text-xs text-indigo-950">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
              <span>
                <strong>누적 관심도 주의:</strong> 검색어 트렌드 그래프의 정적분값은 실제 &lsquo;검색 횟수의 총합&rsquo;이 아니라, 상대적 관심도(0~100)가 해당 기간 동안 얼마나 유지·축적되었는지 비교하는 <strong>누적 관심도 지표</strong>입니다.
              </span>
            </div>
          )}

          {integralAnalysis.rootsInInterval.length > 0 && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span>
                <strong>부호 있는 정적분 vs 기하학적 넓이:</strong> 구간 [{a.toFixed(1)}, {b.toFixed(1)}] 내부에서 그래프가 x축을 통과(x ≈{" "}
                {integralAnalysis.rootsInInterval.map((r) => r.toFixed(2)).join(", ")}
                )합니다. x축 아래(붉은 영역)는 정적분에서 음수(-)로 계산되므로 기하학적 넓이{" "}
                <MathFormula latex="\int_a^b |f(x)|\,dx" />와 구분해야 합니다.
              </span>
            </div>
          )}
        </div>
      </div>

      {/* 우측 정적분 계산 및 해석 패널 */}
      <div className="flex flex-col justify-between space-y-4 lg:col-span-5">
        {subTab === "basic" && (
          <div className="space-y-4">
            {/* 적분 구간 슬라이더 */}
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
              <h2 className="text-sm font-bold text-slate-900">
                적분 구간 [a, b] 설정 및 직접 계산
              </h2>
              <div className="space-y-2.5 rounded-lg bg-slate-50 p-3 text-xs">
                <div>
                  <div className="flex justify-between font-medium">
                    <span>시작점 a</span>
                    <span className="font-mono font-semibold text-teal-700">
                      a = {a.toFixed(1)} {unitLabel}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={minX}
                    max={maxX}
                    step={sliderStep}
                    value={a}
                    onChange={(e) =>
                      onUpdate((prev) => ({
                        ...prev,
                        integralLab: {
                          ...prev.integralLab,
                          a: Number(e.target.value),
                          verified: null,
                        },
                      }))
                    }
                    className="mt-1 w-full accent-teal-600"
                  />
                </div>
                <div>
                  <div className="flex justify-between font-medium">
                    <span>끝점 b</span>
                    <span className="font-mono font-semibold text-teal-700">
                      b = {b.toFixed(1)} {unitLabel}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={minX}
                    max={maxX}
                    step={sliderStep}
                    value={b}
                    onChange={(e) =>
                      onUpdate((prev) => ({
                        ...prev,
                        integralLab: {
                          ...prev.integralLab,
                          b: Number(e.target.value),
                          verified: null,
                        },
                      }))
                    }
                    className="mt-1 w-full accent-teal-600"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="integral-answer"
                  className="block text-xs font-semibold text-slate-700"
                >
                  직접 계산한 정적분값 (부호 포함)
                </label>
                <div className="mt-1.5 flex gap-2">
                  <Input
                    id="integral-answer"
                    className="font-mono text-sm"
                    placeholder="예: 126 또는 252/2"
                    value={project.integralLab.studentIntegralAnswer}
                    onChange={(e) =>
                      onUpdate((prev) => ({
                        ...prev,
                        integralLab: {
                          ...prev.integralLab,
                          studentIntegralAnswer: e.target.value,
                        },
                      }))
                    }
                  />
                  <Button type="button" variant="teal" onClick={handleVerifyIntegral}>
                    검산하기
                  </Button>
                </div>
              </div>

              {integralFeedback && (
                <div
                  className={`flex items-start gap-2 rounded-lg border p-2.5 text-xs ${
                    project.integralLab.verified
                      ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                      : "border-rose-200 bg-rose-50 text-rose-900"
                  }`}
                >
                  {project.integralLab.verified ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  ) : (
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                  )}
                  <span>{integralFeedback}</span>
                </div>
              )}

              {/* 검산 성공 후 정적분 vs 기하학적 넓이 vs 실제 데이터 합계 비교 */}
              {project.integralLab.verified && (
                <div className="grid grid-cols-3 gap-2 rounded-lg border border-emerald-200 bg-emerald-50/60 p-2.5 text-center text-[11px]">
                  <div>
                    <div className="text-slate-600">정적분값</div>
                    <div className="font-mono font-bold text-emerald-800">
                      {integralAnalysis.signedIntegral.toFixed(2)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-600">기하학적 넓이</div>
                    <div className="font-mono font-bold text-teal-800">
                      {integralAnalysis.geometricArea.toFixed(2)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-600">
                      실제 점 합계 ({discretePointsInRange.length}개)
                    </div>
                    <div className="font-mono font-bold text-slate-800">
                      {discreteSum.toFixed(2)}
                    </div>
                  </div>
                </div>
              )}

              {/* 단계별 힌트 */}
              <div className="space-y-1.5 border-t border-slate-100 pt-2">
                <button
                  type="button"
                  onClick={() =>
                    onUpdate((prev) => ({
                      ...prev,
                      integralLab: {
                        ...prev.integralLab,
                        hintLevel: Math.min(3, prev.integralLab.hintLevel + 1),
                      },
                    }))
                  }
                  className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline cursor-pointer"
                >
                  <Lightbulb className="h-3.5 w-3.5" />
                  단계별 힌트 보기 ({project.integralLab.hintLevel}/3)
                </button>
                {project.integralLab.hintLevel >= 1 && (
                  <div className="rounded-lg bg-amber-50 p-2.5 text-xs text-amber-900">
                    <strong>힌트 1:</strong> 부정적분 공식{" "}
                    <MathFormula latex="\int a x^n\,dx = \frac{a}{n+1}x^{n+1} + C" />로 원시함수 F(x)를 구한 뒤 F(b) − F(a)를 계산하세요.
                  </div>
                )}
                {project.integralLab.hintLevel >= 2 && (
                  <div className="rounded-lg bg-amber-50 p-2.5 text-xs text-amber-900 overflow-x-auto">
                    <strong>힌트 2 (원시함수 확인):</strong>{" "}
                    <MathFormula latex={antiderivLatex} />
                  </div>
                )}
                {project.integralLab.hintLevel >= 3 && (
                  <div className="rounded-lg bg-amber-50 p-2.5 text-xs text-amber-900">
                    <strong>힌트 3 (검산값):</strong>{" "}
                    <MathFormula
                      latex={`F(${b.toFixed(1)}) - F(${a.toFixed(1)}) \\approx ${integralAnalysis.signedIntegral.toFixed(2)}`}
                    />
                  </div>
                )}
              </div>
            </div>

            {/* 계산 과정 및 해석 작성란 */}
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-900">
                  정적분 계산 과정 작성 (보고서 자동 반영)
                </label>
                <Textarea
                  className="mt-1 min-h-[76px] font-mono text-xs"
                  placeholder="예: F(x) = -x^3 + 9x^2 + 3x 이므로 F(6) - F(0) = (-216 + 324 + 18) - 0 = 126"
                  value={project.integralLab.calculationProcess}
                  onChange={(e) =>
                    onUpdate((prev) => ({
                      ...prev,
                      integralLab: {
                        ...prev.integralLab,
                        calculationProcess: e.target.value,
                      },
                    }))
                  }
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-900">
                  정적분 결과·단위 해석 및 실제 데이터 합계와의 차이
                </label>
                <Textarea
                  className="mt-1 min-h-[82px] text-xs"
                  placeholder={`정적분값의 단위(${yUnit} × ${unitLabel})가 뜻하는 바와, 이산적인 실제 데이터 합계(${discreteSum.toFixed(1)})와 연속 정적분값이 왜 차이가 나는지 적어 보세요.`}
                  value={project.integralLab.interpretation}
                  onChange={(e) =>
                    onUpdate((prev) => ({
                      ...prev,
                      integralLab: {
                        ...prev.integralLab,
                        interpretation: e.target.value,
                      },
                    }))
                  }
                />
              </div>
            </div>
          </div>
        )}

        {/* 추가 탐구 1: 두 기간 누적 및 평균 관심도 비교 */}
        {subTab === "compare" && (
          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
              <h2 className="text-sm font-bold text-slate-900">
                두 기간의 누적량 및 평균값 비교
              </h2>
              <p className="text-xs text-slate-600">
                사건 발생 전후의 두 기간을 비교해 보세요. 두 기간의 길이가 다를 때는 정적분값을 구간 길이로 나눈{" "}
                <strong>평균값</strong>{" "}
                <MathFormula latex="\frac{1}{b-a}\int_a^b f(x)\,dx" />으로 비교해야 공정합니다.
              </p>

              <div className="space-y-2 rounded-lg bg-amber-50/70 p-3 text-xs">
                <div className="font-bold text-amber-900">비교 기간 2 [a₂, b₂] 설정</div>
                <div>
                  <div className="flex justify-between">
                    <span>a₂ = {a2.toFixed(1)}</span>
                    <span>b₂ = {b2.toFixed(1)}</span>
                  </div>
                  <div className="mt-1 grid grid-cols-2 gap-2">
                    <input
                      type="range"
                      min={minX}
                      max={maxX}
                      step={sliderStep}
                      value={a2}
                      onChange={(e) =>
                        onUpdate((prev) => ({
                          ...prev,
                          integralLab: {
                            ...prev.integralLab,
                            comparePeriod: {
                              ...prev.integralLab.comparePeriod,
                              enabled: true,
                              a2: Number(e.target.value),
                            },
                          },
                        }))
                      }
                      className="accent-amber-600"
                    />
                    <input
                      type="range"
                      min={minX}
                      max={maxX}
                      step={sliderStep}
                      value={b2}
                      onChange={(e) =>
                        onUpdate((prev) => ({
                          ...prev,
                          integralLab: {
                            ...prev.integralLab,
                            comparePeriod: {
                              ...prev.integralLab.comparePeriod,
                              enabled: true,
                              b2: Number(e.target.value),
                            },
                          },
                        }))
                      }
                      className="accent-amber-600"
                    />
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100">
                    <tr>
                      <th className="px-2.5 py-2">구간</th>
                      <th className="px-2.5 py-2">길이</th>
                      <th className="px-2.5 py-2">정적분값</th>
                      <th className="px-2.5 py-2">구간 평균값</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono">
                    <tr>
                      <td className="px-2.5 py-2 text-teal-700 font-semibold">
                        기간 1 [{a.toFixed(1)}, {b.toFixed(1)}]
                      </td>
                      <td className="px-2.5 py-2">{Math.abs(b - a).toFixed(1)}</td>
                      <td className="px-2.5 py-2">
                        {integralAnalysis.signedIntegral.toFixed(2)}
                      </td>
                      <td className="px-2.5 py-2 font-semibold">
                        {integralAnalysis.averageValue.toFixed(2)}
                      </td>
                    </tr>
                    <tr>
                      <td className="px-2.5 py-2 text-amber-700 font-semibold">
                        기간 2 [{a2.toFixed(1)}, {b2.toFixed(1)}]
                      </td>
                      <td className="px-2.5 py-2">{Math.abs(b2 - a2).toFixed(1)}</td>
                      <td className="px-2.5 py-2">
                        {compareAnalysis.signedIntegral.toFixed(2)}
                      </td>
                      <td className="px-2.5 py-2 font-semibold">
                        {compareAnalysis.averageValue.toFixed(2)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-900">
                  두 기간 비교 해석 작성
                </label>
                <Textarea
                  className="mt-1 min-h-[90px] text-xs"
                  placeholder="두 기간의 누적 지표와 평균 지표를 비교했을 때 어떤 특징이 드러나는지 작성하세요."
                  value={project.integralLab.comparePeriod.comparisonNote}
                  onChange={(e) =>
                    onUpdate((prev) => ({
                      ...prev,
                      integralLab: {
                        ...prev.integralLab,
                        comparePeriod: {
                          ...prev.integralLab.comparePeriod,
                          enabled: true,
                          comparisonNote: e.target.value,
                        },
                      },
                    }))
                  }
                />
              </div>
            </div>
          </div>
        )}

        {/* 추가 탐구 2: 두 함수 사이의 넓이 */}
        {subTab === "between" && (
          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
              <h2 className="text-sm font-bold text-slate-900">
                심화 · 두 함수 f(x), g(x) 사이의 넓이
              </h2>
              {!comparisonSeries || !comparisonCoeffs || !betweenAnalysis ? (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
                  두 함수 사이의 넓이를 탐구하려면 <strong>비교 계열</strong>이 필요합니다. 2단계에서 2개 이상의 계열이 포함된 데이터(예: &lsquo;전기차 vs 하이브리드&rsquo; 또는 &lsquo;독감 vs 예방접종&rsquo; 가상 데이터, 복수 열 CSV/네이버 트렌드)를 불러온 뒤 3단계에서 비교 계열을 선택해 주세요.
                </div>
              ) : (
                <>
                  <p className="text-xs text-slate-600">
                    두 곡선 사이의 넓이를 구할 때는 <strong>교점에서 위·아래 위치가 바뀌므로</strong> 교점을 기준으로 구간을 나누어{" "}
                    <MathFormula latex="\int_a^b |f(x) - g(x)|\,dx" />를 계산해야 합니다.
                  </p>

                  <div className="rounded-lg bg-slate-50 p-3 text-xs space-y-1.5">
                    <div>
                      <strong>탐색된 교점:</strong>{" "}
                      {betweenAnalysis.intersections.length > 0
                        ? betweenAnalysis.intersections
                            .map((pt) => `(${pt.x.toFixed(2)}, ${pt.y.toFixed(1)})`)
                            .join(", ")
                        : "선택 구간 내부에 교점이 없습니다."}
                    </div>
                    <div className="space-y-1 pt-1">
                      {betweenAnalysis.segments.map((seg, idx) => (
                        <div
                          key={idx}
                          className="flex justify-between rounded bg-white px-2 py-1 font-mono text-[11px]"
                        >
                          <span>
                            구간 {idx + 1}: [{seg.start.toFixed(2)}, {seg.end.toFixed(2)}]
                          </span>
                          <span className="text-indigo-700">
                            위쪽 함수: {seg.upper === "f" ? "f(x)" : seg.upper === "g" ? "g(x)" : "동일"}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      직접 계산한 두 함수 사이의 총 넓이
                    </label>
                    <div className="mt-1.5 flex gap-2">
                      <Input
                        className="font-mono text-sm"
                        placeholder="교점 분할 후 각 구간 넓이의 합"
                        value={project.integralLab.betweenCurves.studentAreaAnswer}
                        onChange={(e) =>
                          onUpdate((prev) => ({
                            ...prev,
                            integralLab: {
                              ...prev.integralLab,
                              betweenCurves: {
                                ...prev.integralLab.betweenCurves,
                                enabled: true,
                                studentAreaAnswer: e.target.value,
                              },
                            },
                          }))
                        }
                      />
                      <Button
                        type="button"
                        variant="teal"
                        onClick={handleVerifyBetweenCurves}
                      >
                        검산
                      </Button>
                    </div>
                  </div>

                  {betweenFeedback && (
                    <div
                      className={`rounded-lg border p-2.5 text-xs ${
                        project.integralLab.betweenCurves.verified
                          ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                          : "border-rose-200 bg-rose-50 text-rose-900"
                      }`}
                    >
                      {betweenFeedback}
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-bold text-slate-900">
                      교점 분할 및 넓이 해석 작성
                    </label>
                    <Textarea
                      className="mt-1 min-h-[82px] text-xs"
                      placeholder="교점 전후로 어떤 키워드의 관심도가 더 높았는지, 두 곡선 사이 넓이가 뜻하는 격차를 해석해 보세요."
                      value={project.integralLab.betweenCurves.note}
                      onChange={(e) =>
                        onUpdate((prev) => ({
                          ...prev,
                          integralLab: {
                            ...prev.integralLab,
                            betweenCurves: {
                              ...prev.integralLab.betweenCurves,
                              enabled: true,
                              note: e.target.value,
                            },
                          },
                        }))
                      }
                    />
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        <Button type="button" variant="gradient" size="lg" className="w-full" onClick={handleProceed}>
          다음: 탐구 결과 정리
          <ArrowRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
