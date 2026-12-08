"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Download,
  HelpCircle,
  Lightbulb,
  XCircle,
} from "lucide-react";
import {
  EChartCanvas,
  type EChartCanvasHandle,
} from "@/components/charts/EChartCanvas";
import { MathFormula } from "@/components/math/MathFormula";
import { InterpretationGuideBox } from "@/components/workspace/InterpretationGuideBox";
import { buildDerivativeChartOption } from "@/lib/charts/chartOptions";
import { buildDerivativeMeaningGuide } from "@/lib/math/interpretationGuide";
import {
  averageRateOfChange,
  type IntervalCalculusAnalysis,
} from "@/lib/math/calculus";
import {
  parsePolynomialExpression,
  verifyNumericAnswer,
  verifyPolynomialEquivalence,
} from "@/lib/math/parser";
import {
  evaluatePolynomial,
  formatPolynomialLatex,
} from "@/lib/math/polynomial";
import { addElapsedTimeToDate, getTimeUnitLabel } from "@/lib/data/timeAxis";
import type {
  DataSeries,
  IndexedDataPoint,
  InquiryProject,
} from "@/lib/data/types";
import { Button } from "@/components/ui/button";
import { Badge, Input, Textarea } from "@/components/ui/form-elements";

interface Step5DerivativeLabProps {
  project: InquiryProject;
  primarySeries: DataSeries | null;
  indexedPoints: IndexedDataPoint[];
  activeCoeffs: number[];
  calculus: IntervalCalculusAnalysis | null;
  onUpdate: (updater: (prev: InquiryProject) => InquiryProject) => void;
  onCaptureSnapshot: (key: "derivativeChart", dataUrl: string) => void;
  onNext: () => void;
}

export function Step5DerivativeLab({
  project,
  primarySeries,
  indexedPoints,
  activeCoeffs,
  calculus,
  onUpdate,
  onCaptureSnapshot,
  onNext,
}: Step5DerivativeLabProps) {
  const chartRef = useRef<EChartCanvasHandle | null>(null);
  const [labTab, setLabTab] = useState<"avg" | "inst" | "deriv" | "maxrate">("avg");
  const [avgFeedback, setAvgFeedback] = useState<string | null>(null);
  const [instFeedback, setInstFeedback] = useState<string | null>(null);
  const [derivFeedback, setDerivFeedback] = useState<string | null>(null);
  const [maxRateFeedback, setMaxRateFeedback] = useState<string | null>(null);

  const minX = indexedPoints[0]?.x ?? 0;
  const maxX = indexedPoints[indexedPoints.length - 1]?.x ?? 6;
  const baseDate = indexedPoints[0]?.date ?? null;
  const unitLabel = getTimeUnitLabel(project.visualization.timeUnit);
  const yUnit = primarySeries?.unit ?? "값";

  // 안전하게 구간 내로 보정된 좌표
  const rawX1 = project.derivativeLab.avgRate.x1;
  const x1 = Math.max(minX, Math.min(maxX, rawX1));
  const rawX2 =
    Math.abs(project.derivativeLab.avgRate.x2 - x1) < 1e-6
      ? Math.min(maxX, x1 + Math.max(1, (maxX - minX) / 3))
      : project.derivativeLab.avgRate.x2;
  const x2 = Math.max(minX, Math.min(maxX, rawX2));
  const x0 = Math.max(minX, Math.min(maxX, project.derivativeLab.instRate.x0));

  const y1 = evaluatePolynomial(activeCoeffs, x1);
  const y2 = evaluatePolynomial(activeCoeffs, x2);
  const y0 = evaluatePolynomial(activeCoeffs, x0);

  const derivCoeffs = useMemo(
    () => calculus?.derivativeCoeffs ?? [0],
    [calculus]
  );

  // 학생이 입력한 도함수 수식 실시간 KaTeX 미리보기
  const studentDerivPreview = useMemo(() => {
    const raw = project.derivativeLab.derivativeExpr.studentInput.trim();
    if (!raw) return null;
    return parsePolynomialExpression(raw);
  }, [project.derivativeLab.derivativeExpr.studentInput]);

  // 도함수 그래프는 학생이 도함수를 맞혔거나 3단계 힌트를 모두 열었을 때(또는 탐구 D에서) 표시
  const showDerivativeCurve =
    project.derivativeLab.derivativeExpr.verified === true ||
    project.derivativeLab.derivativeExpr.hintLevel >= 3;

  const chartOption = useMemo(
    () =>
      buildDerivativeChartOption({
        mode: labTab,
        points: indexedPoints,
        coeffs: activeCoeffs,
        derivativeCoeffs: derivCoeffs,
        minX,
        maxX,
        timeUnit: project.visualization.timeUnit,
        unit: yUnit,
        x1,
        x2,
        x0,
        showDerivativeCurve,
        criticalPoints: calculus?.criticalPoints ?? [],
        revealCriticalMarkers:
          showDerivativeCurve ||
          project.derivativeLab.maxChangeRate.studentMaxXVerified === true,
      }),
    [
      labTab,
      indexedPoints,
      activeCoeffs,
      derivCoeffs,
      minX,
      maxX,
      project.visualization.timeUnit,
      yUnit,
      x1,
      x2,
      x0,
      showDerivativeCurve,
      calculus?.criticalPoints,
      project.derivativeLab.maxChangeRate.studentMaxXVerified,
    ]
  );

  const fLatex = formatPolynomialLatex(activeCoeffs, {
    fnName: "f",
    maxDecimals:
      project.modeling.calculationMode === "exact"
        ? 6
        : project.modeling.displayDecimals,
  });

  const derivativeGuide = useMemo(() => {
    if (!primarySeries) return undefined;
    return buildDerivativeMeaningGuide({
      series: primarySeries,
      timeUnit: project.visualization.timeUnit,
    });
  }, [primarySeries, project.visualization.timeUnit]);

  const shapeSummary = useMemo(() => {
    if (!calculus) return "변화 추세 분석 중";
    const segments = calculus.monotonicIntervals.map((iv) =>
      iv.behavior === "increasing"
        ? "증가"
        : iv.behavior === "decreasing"
          ? "감소"
          : "일정"
    );
    return `구간 내 변화 패턴: ${segments.join(" → ")}`;
  }, [calculus]);

  // 탐구 A 검증
  const handleVerifyAvgRate = () => {
    if (Math.abs(x2 - x1) < 1e-9) {
      setAvgFeedback("서로 다른 두 시점 x₁, x₂를 선택해 주세요.");
      return;
    }
    const expected = averageRateOfChange(activeCoeffs, x1, x2);
    const res = verifyNumericAnswer(
      project.derivativeLab.avgRate.studentAnswer,
      expected
    );
    setAvgFeedback(res.feedback);
    onUpdate((prev) => ({
      ...prev,
      derivativeLab: {
        ...prev.derivativeLab,
        avgRate: { ...prev.derivativeLab.avgRate, verified: res.isCorrect },
      },
    }));
  };

  // 탐구 B 검증
  const handleVerifyInstRate = () => {
    const expected = evaluatePolynomial(derivCoeffs, x0);
    const res = verifyNumericAnswer(
      project.derivativeLab.instRate.studentAnswer,
      expected
    );
    setInstFeedback(res.feedback);
    onUpdate((prev) => ({
      ...prev,
      derivativeLab: {
        ...prev.derivativeLab,
        instRate: { ...prev.derivativeLab.instRate, verified: res.isCorrect },
      },
    }));
  };

  // 탐구 C 검증 (도함수 다항식 동치)
  const handleVerifyDerivative = () => {
    const res = verifyPolynomialEquivalence(
      project.derivativeLab.derivativeExpr.studentInput,
      derivCoeffs
    );
    setDerivFeedback(res.feedback);
    onUpdate((prev) => ({
      ...prev,
      derivativeLab: {
        ...prev.derivativeLab,
        derivativeExpr: {
          ...prev.derivativeLab.derivativeExpr,
          verified: res.isEquivalent,
        },
      },
    }));
  };

  // 탐구 D 검증 (최댓값 시점 vs 증가속도 최대 시점)
  const handleVerifyMaxChangeRate = () => {
    if (!calculus) return;
    const maxCandidates = calculus.globalMax.allLocations;
    const fastCandidates = calculus.fastestIncrease.allLocations;

    const maxChecks = maxCandidates.map((loc) =>
      verifyNumericAnswer(project.derivativeLab.maxChangeRate.studentMaxX, loc, {
        absTol: 0.15,
        relTol: 0.03,
      })
    );
    const maxOk = maxChecks.some((c) => c.isCorrect);

    const fastChecks = fastCandidates.map((loc) =>
      verifyNumericAnswer(
        project.derivativeLab.maxChangeRate.studentFastestX,
        loc,
        { absTol: 0.15, relTol: 0.03 }
      )
    );
    const fastOk = fastChecks.some((c) => c.isCorrect);

    if (maxOk && fastOk) {
      setMaxRateFeedback(
        "두 시점을 모두 정확하게 구분했습니다! 함숫값이 최대인 시점과 접선의 기울기가 최대인 시점의 차이를 아래에 정리해 보세요."
      );
    } else if (maxOk && !fastOk) {
      setMaxRateFeedback(
        "함숫값 최대 시점은 정확합니다! 하지만 가장 빠르게 증가하는 시점(f'(x)의 최댓값 위치)을 다시 확인해 보세요. 구간의 양 끝점도 후보가 될 수 있습니다."
      );
    } else if (!maxOk && fastOk) {
      setMaxRateFeedback(
        "가장 빠르게 증가하는 시점은 정확합니다! 함숫값 f(x) 자체가 가장 큰 시점(극댓값과 양 끝점 비교)을 다시 확인해 보세요."
      );
    } else {
      setMaxRateFeedback(
        "두 시점을 다시 확인해 보세요. f(x)의 최댓값은 위 그래프에서, f'(x)의 최댓값은 아래 도함수 그래프에서 극값과 양 끝점을 함께 비교해야 합니다."
      );
    }

    onUpdate((prev) => ({
      ...prev,
      derivativeLab: {
        ...prev.derivativeLab,
        maxChangeRate: {
          ...prev.derivativeLab.maxChangeRate,
          studentMaxXVerified: maxOk,
          studentFastestXVerified: fastOk,
        },
      },
    }));
  };

  const handleDownloadPng = () => {
    const url = chartRef.current?.exportPng(2);
    if (!url) return;
    onCaptureSnapshot("derivativeChart", url);
    const a = document.createElement("a");
    a.href = url;
    a.download = `mdlab-derivative-${labTab}.png`;
    a.click();
  };

  const handleProceed = () => {
    const url = chartRef.current?.exportPng(2);
    if (url) onCaptureSnapshot("derivativeChart", url);
    onNext();
  };

  if (!calculus || indexedPoints.length < 2) {
    return (
      <div className="p-8 text-center text-sm text-slate-600">
        먼저 3단계에서 다항함수 모델을 확정해 주세요.
      </div>
    );
  }

  const sliderStep = maxX - minX <= 10 ? 0.5 : 1;

  return (
    <div className="mx-auto grid max-w-[1440px] grid-cols-1 items-start gap-5 p-4 lg:grid-cols-12 lg:p-6">
      {/* 중앙 대형 인터랙티브 그래프 (Stitch 스튜디오 카드) */}
      <div className="flex flex-col rounded-2xl border border-[#d5e2ec]/80 bg-white/95 p-5 shadow-xs lg:col-span-7 xl:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5">
          <div className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-[#eef4fa] p-1">
            {[
              { id: "avg", label: "탐구 A · 평균변화율" },
              { id: "inst", label: "탐구 B · 순간변화율" },
              { id: "deriv", label: "탐구 C · 도함수와 증감" },
              { id: "maxrate", label: "탐구 D · 변화 속도 최댓값" },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setLabTab(t.id as typeof labTab)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                  labTab === t.id
                    ? "bg-[#006194] text-white shadow-xs"
                    : "text-[#3f4850] hover:bg-white/80 hover:text-[#006194]"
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

        {/* 기준 함수 수식 배너 */}
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#b8dfff]/70 bg-[#cce5ff]/25 px-4 py-2.5 text-xs">
          <div className="overflow-x-auto">
            <MathFormula latex={fLatex} />
          </div>
          <span className="font-mono text-[#3f4850]">
            구간 [{minX.toFixed(1)}, {maxX.toFixed(1)}] ({unitLabel})
          </span>
        </div>

        <div className="relative flex-1 rounded-xl border border-slate-200 bg-white p-2">
          <EChartCanvas
            ref={chartRef}
            option={chartOption}
            height={440}
            ariaLabel="미분 탐구 실험실 그래프"
          />
        </div>

        {/* 규칙 기반 미분 의미 귀띔 + 선택적 Gemini AI 맥락 귀띔 */}
        {primarySeries && derivativeGuide && (
          <InterpretationGuideBox
            stage="derivative"
            derivativeGuide={derivativeGuide}
            aiContext={{
              stage: "derivative",
              seriesName: primarySeries.name,
              unit: primarySeries.unit || "값",
              timeUnitLabel: unitLabel,
              startDate: indexedPoints[0]?.date ?? "",
              endDate: indexedPoints[indexedPoints.length - 1]?.date ?? "",
              degree: project.modeling.degree,
              shapeSummary,
            }}
          />
        )}
      </div>

      {/* 우측 탐구 활동 패널 */}
      <div className="flex flex-col justify-between space-y-4 lg:col-span-5 xl:col-span-5">
        {/* 탐구 A: 평균변화율 */}
        {labTab === "avg" && (
          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">
                  탐구 A. 두 시점 사이의 평균변화율
                </h2>
                <Badge variant="teal">할선의 기울기</Badge>
              </div>
              <p className="text-xs text-slate-600">
                아래 슬라이더로 두 시점 P, Q를 선택하면 그래프에 할선이 표시됩니다. 두 점의 좌표를 보고 평균변화율을 직접 계산해 보세요.
              </p>

              <div className="grid gap-3 rounded-lg bg-slate-50 p-3 text-xs">
                <div>
                  <div className="flex justify-between font-medium">
                    <span>첫 번째 시점 x₁</span>
                    <span className="font-mono text-indigo-700">
                      x₁ = {x1.toFixed(1)}{unitLabel}
                      {baseDate &&
                        ` (${addElapsedTimeToDate(baseDate, x1, project.visualization.timeUnit)})`}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={minX}
                    max={maxX}
                    step={sliderStep}
                    value={x1}
                    onChange={(e) =>
                      onUpdate((prev) => ({
                        ...prev,
                        derivativeLab: {
                          ...prev.derivativeLab,
                          avgRate: {
                            ...prev.derivativeLab.avgRate,
                            x1: Number(e.target.value),
                            verified: null,
                          },
                        },
                      }))
                    }
                    className="mt-1 w-full accent-indigo-600"
                  />
                </div>
                <div>
                  <div className="flex justify-between font-medium">
                    <span>두 번째 시점 x₂</span>
                    <span className="font-mono text-teal-700">
                      x₂ = {x2.toFixed(1)}{unitLabel}
                      {baseDate &&
                        ` (${addElapsedTimeToDate(baseDate, x2, project.visualization.timeUnit)})`}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={minX}
                    max={maxX}
                    step={sliderStep}
                    value={x2}
                    onChange={(e) =>
                      onUpdate((prev) => ({
                        ...prev,
                        derivativeLab: {
                          ...prev.derivativeLab,
                          avgRate: {
                            ...prev.derivativeLab.avgRate,
                            x2: Number(e.target.value),
                            verified: null,
                          },
                        },
                      }))
                    }
                    className="mt-1 w-full accent-teal-600"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2 border-t border-slate-200 pt-2 text-center font-mono text-[11px]">
                  <div>
                    <div className="text-slate-500">P(x₁, f(x₁))</div>
                    <div className="font-semibold">
                      ({x1.toFixed(1)}, {y1.toFixed(2)})
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Q(x₂, f(x₂))</div>
                    <div className="font-semibold">
                      ({x2.toFixed(1)}, {y2.toFixed(2)})
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">시간 간격 Δx</div>
                    <div className="font-semibold">
                      {(x2 - x1).toFixed(1)} {unitLabel}
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  직접 계산한 평균변화율 ({yUnit}/{unitLabel})
                </label>
                <div className="mt-1.5 flex gap-2">
                  <Input
                    placeholder="예: 3.5 또는 7/2"
                    value={project.derivativeLab.avgRate.studentAnswer}
                    onChange={(e) =>
                      onUpdate((prev) => ({
                        ...prev,
                        derivativeLab: {
                          ...prev.derivativeLab,
                          avgRate: {
                            ...prev.derivativeLab.avgRate,
                            studentAnswer: e.target.value,
                          },
                        },
                      }))
                    }
                  />
                  <Button type="button" onClick={handleVerifyAvgRate}>
                    검산하기
                  </Button>
                </div>
              </div>

              {avgFeedback && (
                <div
                  className={`flex items-start gap-2 rounded-lg border p-2.5 text-xs ${
                    project.derivativeLab.avgRate.verified
                      ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                      : "border-rose-200 bg-rose-50 text-rose-900"
                  }`}
                >
                  {project.derivativeLab.avgRate.verified ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  ) : (
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                  )}
                  <span>{avgFeedback}</span>
                </div>
              )}

              {/* 단계별 힌트 */}
              <div className="space-y-1.5 border-t border-slate-100 pt-2">
                <button
                  type="button"
                  onClick={() =>
                    onUpdate((prev) => ({
                      ...prev,
                      derivativeLab: {
                        ...prev.derivativeLab,
                        avgRate: {
                          ...prev.derivativeLab.avgRate,
                          hintLevel: Math.min(2, prev.derivativeLab.avgRate.hintLevel + 1),
                        },
                      },
                    }))
                  }
                  className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline cursor-pointer"
                >
                  <Lightbulb className="h-3.5 w-3.5" />
                  단계별 힌트 보기 ({project.derivativeLab.avgRate.hintLevel}/2)
                </button>
                {project.derivativeLab.avgRate.hintLevel >= 1 && (
                  <div className="rounded-lg bg-amber-50 p-2.5 text-xs text-amber-900">
                    <strong>힌트 1:</strong> 평균변화율 공식은{" "}
                    <MathFormula latex="\frac{f(x_2)-f(x_1)}{x_2-x_1}" /> 입니다.
                  </div>
                )}
                {project.derivativeLab.avgRate.hintLevel >= 2 && (
                  <div className="rounded-lg bg-amber-50 p-2.5 text-xs text-amber-900">
                    <strong>힌트 2:</strong>{" "}
                    <MathFormula
                      latex={`\\frac{${y2.toFixed(2)} - (${y1.toFixed(2)})}{${x2.toFixed(1)} - ${x1.toFixed(1)}} = \\frac{${(y2 - y1).toFixed(2)}}{${(x2 - x1).toFixed(1)}}`}
                    />{" "}
                    을 계산해 보세요.
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
              <label className="block text-sm font-bold text-slate-900">
                실제 현상에서 이 평균변화율의 의미 작성
              </label>
              <Textarea
                className="min-h-[90px] text-xs"
                placeholder={`예: ${x1.toFixed(0)}${unitLabel}부터 ${x2.toFixed(0)}${unitLabel}까지 하루 평균 ${yUnit}가 얼마나 증가/감소했는지 서술하세요.`}
                value={project.derivativeLab.avgRate.interpretation}
                onChange={(e) =>
                  onUpdate((prev) => ({
                    ...prev,
                    derivativeLab: {
                      ...prev.derivativeLab,
                      avgRate: {
                        ...prev.derivativeLab.avgRate,
                        interpretation: e.target.value,
                      },
                    },
                  }))
                }
              />
            </div>
          </div>
        )}

        {/* 탐구 B: 순간변화율 */}
        {labTab === "inst" && (
          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">
                  탐구 B. 특정 시점의 순간변화율과 접선
                </h2>
                <Badge variant="rose">접선의 기울기</Badge>
              </div>
              <p className="text-xs text-slate-600">
                슬라이더를 움직이며 곡선 위의 접선이 어떻게 기울어지는지 관찰하고, 선택한 시점 x₀에서의 순간변화율 f&apos;(x₀)을 계산해 보세요.
              </p>

              <div className="rounded-lg bg-slate-50 p-3 text-xs space-y-2">
                <div className="flex justify-between font-medium">
                  <span>관찰 시점 x₀</span>
                  <span className="font-mono font-semibold text-rose-700">
                    x₀ = {x0.toFixed(1)}{unitLabel} · f(x₀) = {y0.toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min={minX}
                  max={maxX}
                  step={sliderStep}
                  value={x0}
                  onChange={(e) =>
                    onUpdate((prev) => ({
                      ...prev,
                      derivativeLab: {
                        ...prev.derivativeLab,
                        instRate: {
                          ...prev.derivativeLab.instRate,
                          x0: Number(e.target.value),
                          verified: null,
                        },
                      },
                    }))
                  }
                  className="w-full accent-rose-600"
                />
                {baseDate && (
                  <div className="text-[11px] text-slate-500">
                    대응 날짜:{" "}
                    {addElapsedTimeToDate(baseDate, x0, project.visualization.timeUnit)}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  직접 계산한 순간변화율 f&apos;({x0.toFixed(1)}) ({yUnit}/{unitLabel})
                </label>
                <div className="mt-1.5 flex gap-2">
                  <Input
                    placeholder="도함수 f'(x)에 x₀을 대입한 값"
                    value={project.derivativeLab.instRate.studentAnswer}
                    onChange={(e) =>
                      onUpdate((prev) => ({
                        ...prev,
                        derivativeLab: {
                          ...prev.derivativeLab,
                          instRate: {
                            ...prev.derivativeLab.instRate,
                            studentAnswer: e.target.value,
                          },
                        },
                      }))
                    }
                  />
                  <Button type="button" onClick={handleVerifyInstRate}>
                    검산하기
                  </Button>
                </div>
              </div>

              {instFeedback && (
                <div
                  className={`flex items-start gap-2 rounded-lg border p-2.5 text-xs ${
                    project.derivativeLab.instRate.verified
                      ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                      : "border-rose-200 bg-rose-50 text-rose-900"
                  }`}
                >
                  {project.derivativeLab.instRate.verified ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  ) : (
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                  )}
                  <span>{instFeedback}</span>
                </div>
              )}

              <div className="space-y-1.5 border-t border-slate-100 pt-2">
                <button
                  type="button"
                  onClick={() =>
                    onUpdate((prev) => ({
                      ...prev,
                      derivativeLab: {
                        ...prev.derivativeLab,
                        instRate: {
                          ...prev.derivativeLab.instRate,
                          hintLevel: Math.min(2, prev.derivativeLab.instRate.hintLevel + 1),
                        },
                      },
                    }))
                  }
                  className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline cursor-pointer"
                >
                  <Lightbulb className="h-3.5 w-3.5" />
                  단계별 힌트 보기 ({project.derivativeLab.instRate.hintLevel}/2)
                </button>
                {project.derivativeLab.instRate.hintLevel >= 1 && (
                  <div className="rounded-lg bg-amber-50 p-2.5 text-xs text-amber-900">
                    <strong>힌트 1:</strong> 먼저 탐구 C에서 다항함수 f(x)의 각 항을 미분하여 도함수 f&apos;(x)를 구한 뒤 x = {x0.toFixed(1)}을 대입하세요.
                  </div>
                )}
                {project.derivativeLab.instRate.hintLevel >= 2 && (
                  <div className="rounded-lg bg-amber-50 p-2.5 text-xs text-amber-900">
                    <strong>힌트 2:</strong> 접선이 오른쪽 위로 향하면 양수(+), 수평이면 0, 오른쪽 아래로 향하면 음수(-)입니다. 현재 x₀ = {x0.toFixed(1)}에서의 부호는{" "}
                    <strong>
                      {evaluatePolynomial(derivCoeffs, x0) > 1e-6
                        ? "양수(+)"
                        : evaluatePolynomial(derivCoeffs, x0) < -1e-6
                          ? "음수(-)"
                          : "0"}
                    </strong>
                    입니다.
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
              <label className="block text-sm font-bold text-slate-900">
                순간변화율의 단위와 현상적 의미 해석
              </label>
              <Textarea
                className="min-h-[90px] text-xs"
                placeholder={`단위(${yUnit}/${unitLabel})를 포함하여, x₀ 시점의 접선 기울기가 양수·0·음수일 때 실제 현상이 어떤 상태인지 작성해 보세요.`}
                value={project.derivativeLab.instRate.unitAndMeaning}
                onChange={(e) =>
                  onUpdate((prev) => ({
                    ...prev,
                    derivativeLab: {
                      ...prev.derivativeLab,
                      instRate: {
                        ...prev.derivativeLab.instRate,
                        unitAndMeaning: e.target.value,
                      },
                    },
                  }))
                }
              />
            </div>
          </div>
        )}

        {/* 탐구 C: 도함수와 증가·감소 */}
        {labTab === "deriv" && (
          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">
                  탐구 C. 도함수 f&apos;(x) 직접 구하기
                </h2>
                <Badge variant="indigo">수학적 동치 검증</Badge>
              </div>
              <p className="text-xs text-slate-600">
                위 근사함수 <MathFormula latex="f(x)" />를 미분하여 도함수{" "}
                <MathFormula latex="f'(x)" />를 직접 입력하세요. 항의 순서가 다르거나 인수분해된 식(예: <code>-6(x-3)</code>)도 수학적으로 동치이면 정답으로 인정됩니다.
              </p>

              <div>
                <label
                  htmlFor="deriv-input"
                  className="block text-xs font-semibold text-slate-700"
                >
                  도함수 f&apos;(x) 입력
                </label>
                <div className="mt-1.5 flex gap-2">
                  <Input
                    id="deriv-input"
                    className="font-mono text-sm"
                    placeholder="예: -6x + 18 또는 -0.15x^2 + 3.2x - 1.4"
                    value={project.derivativeLab.derivativeExpr.studentInput}
                    onChange={(e) =>
                      onUpdate((prev) => ({
                        ...prev,
                        derivativeLab: {
                          ...prev.derivativeLab,
                          derivativeExpr: {
                            ...prev.derivativeLab.derivativeExpr,
                            studentInput: e.target.value,
                            verified: null,
                          },
                        },
                      }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleVerifyDerivative();
                      }
                    }}
                  />
                  <Button type="button" onClick={handleVerifyDerivative}>
                    확인
                  </Button>
                </div>

                {/* 실시간 수식 미리보기 */}
                {studentDerivPreview && (
                  <div className="mt-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                    <span className="text-slate-500">입력 수식 미리보기: </span>
                    {studentDerivPreview.ok ? (
                      <MathFormula
                        latex={`f'(x) = ${studentDerivPreview.latex}`}
                        className="ml-1 font-semibold text-slate-900"
                      />
                    ) : (
                      <span className="text-rose-600">
                        {studentDerivPreview.error}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {derivFeedback && (
                <div
                  className={`flex items-start gap-2 rounded-lg border p-2.5 text-xs ${
                    project.derivativeLab.derivativeExpr.verified
                      ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                      : "border-rose-200 bg-rose-50 text-rose-900"
                  }`}
                >
                  {project.derivativeLab.derivativeExpr.verified ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  ) : (
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                  )}
                  <span>{derivFeedback}</span>
                </div>
              )}

              {/* 3단계 점진적 힌트 */}
              <div className="space-y-1.5 border-t border-slate-100 pt-2">
                <button
                  type="button"
                  onClick={() =>
                    onUpdate((prev) => ({
                      ...prev,
                      derivativeLab: {
                        ...prev.derivativeLab,
                        derivativeExpr: {
                          ...prev.derivativeLab.derivativeExpr,
                          hintLevel: Math.min(
                            3,
                            prev.derivativeLab.derivativeExpr.hintLevel + 1
                          ),
                        },
                      },
                    }))
                  }
                  className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline cursor-pointer"
                >
                  <Lightbulb className="h-3.5 w-3.5" />
                  단계별 힌트 보기 ({project.derivativeLab.derivativeExpr.hintLevel}/3)
                </button>
                {project.derivativeLab.derivativeExpr.hintLevel >= 1 && (
                  <div className="rounded-lg bg-amber-50 p-2.5 text-xs text-amber-900">
                    <strong>힌트 1 (미분 공식):</strong>{" "}
                    <MathFormula latex="(a x^n)' = a n x^{n-1}" />, 상수항을 미분하면 0이 됩니다.
                  </div>
                )}
                {project.derivativeLab.derivativeExpr.hintLevel >= 2 && (
                  <div className="rounded-lg bg-amber-50 p-2.5 text-xs text-amber-900">
                    <strong>힌트 2 (차수 안내):</strong> f(x)가{" "}
                    {activeCoeffs.length - 1}차 다항식이므로 도함수 f&apos;(x)는{" "}
                    {Math.max(0, activeCoeffs.length - 2)}차 다항식입니다. 각 항의 계수에 지수를 곱해 보세요.
                  </div>
                )}
                {project.derivativeLab.derivativeExpr.hintLevel >= 3 && (
                  <div className="rounded-lg bg-amber-50 p-2.5 text-xs text-amber-900">
                    <strong>힌트 3 (검산용 도함수 확인):</strong>{" "}
                    <MathFormula
                      latex={formatPolynomialLatex(derivCoeffs, {
                        fnName: "f'",
                        maxDecimals: project.modeling.displayDecimals,
                      })}
                    />
                    <div className="mt-1 text-[11px]">
                      이제 왼쪽 그래프 아래에 f&apos;(x) 그래프가 함께 표시됩니다!
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-900">
                  증가 구간과 감소 구간 작성 (f&apos;(x)의 부호 이용)
                </label>
                <Textarea
                  className="mt-1 min-h-[72px] text-xs"
                  placeholder="예: f'(x) > 0 인 구간 0 ≤ x < 3 에서 증가하고, f'(x) < 0 인 구간 3 < x ≤ 6 에서 감소한다."
                  value={project.derivativeLab.derivativeExpr.monotonicityNote}
                  onChange={(e) =>
                    onUpdate((prev) => ({
                      ...prev,
                      derivativeLab: {
                        ...prev.derivativeLab,
                        derivativeExpr: {
                          ...prev.derivativeLab.derivativeExpr,
                          monotonicityNote: e.target.value,
                        },
                      },
                    }))
                  }
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-900">
                  극대·극소가 나타나는 시점 분석
                </label>
                <Textarea
                  className="mt-1 min-h-[72px] text-xs"
                  placeholder="f'(x) = 0 의 좌우에서 부호가 어떻게 바뀌는지와 그 시점이 실제 날짜로 언제인지 적어 보세요."
                  value={project.derivativeLab.derivativeExpr.extremaNote}
                  onChange={(e) =>
                    onUpdate((prev) => ({
                      ...prev,
                      derivativeLab: {
                        ...prev.derivativeLab,
                        derivativeExpr: {
                          ...prev.derivativeLab.derivativeExpr,
                          extremaNote: e.target.value,
                        },
                      },
                    }))
                  }
                />
              </div>
            </div>
          </div>
        )}

        {/* 탐구 D: 변화 속도의 최댓값 */}
        {labTab === "maxrate" && (
          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">
                  탐구 D. 관심도 최댓값 vs 증가 속도 최댓값
                </h2>
                <Badge variant="amber">끝점 고려 필수</Badge>
              </div>
              <div className="flex items-start gap-2 rounded-lg border border-indigo-200 bg-indigo-50/70 p-2.5 text-xs text-indigo-950">
                <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                <div>
                  닫힌구간 [{minX.toFixed(1)}, {maxX.toFixed(1)}]에서 최댓값을 찾을 때는 내부의 극값뿐만 아니라 <strong>구간의 양 끝점(x = {minX.toFixed(1)}, x = {maxX.toFixed(1)})</strong>도 반드시 함께 비교해야 합니다.
                </div>
              </div>

              <div className="grid gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    1) 값 f(x) 자체가 가장 높은 시점 x ({unitLabel})
                  </label>
                  <Input
                    className="mt-1 font-mono text-sm"
                    placeholder={`구간 [${minX.toFixed(1)}, ${maxX.toFixed(1)}] 내의 x값`}
                    value={project.derivativeLab.maxChangeRate.studentMaxX}
                    onChange={(e) =>
                      onUpdate((prev) => ({
                        ...prev,
                        derivativeLab: {
                          ...prev.derivativeLab,
                          maxChangeRate: {
                            ...prev.derivativeLab.maxChangeRate,
                            studentMaxX: e.target.value,
                            studentMaxXVerified: null,
                          },
                        },
                      }))
                    }
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    2) 가장 빠르게 증가하는 시점 x (f&apos;(x)가 최대인 x, {unitLabel})
                  </label>
                  <Input
                    className="mt-1 font-mono text-sm"
                    placeholder={`구간 [${minX.toFixed(1)}, ${maxX.toFixed(1)}] 내의 x값`}
                    value={project.derivativeLab.maxChangeRate.studentFastestX}
                    onChange={(e) =>
                      onUpdate((prev) => ({
                        ...prev,
                        derivativeLab: {
                          ...prev.derivativeLab,
                          maxChangeRate: {
                            ...prev.derivativeLab.maxChangeRate,
                            studentFastestX: e.target.value,
                            studentFastestXVerified: null,
                          },
                        },
                      }))
                    }
                  />
                </div>
                <Button type="button" onClick={handleVerifyMaxChangeRate}>
                  두 시점 비교 검산하기
                </Button>
              </div>

              {maxRateFeedback && (
                <div
                  className={`rounded-lg border p-2.5 text-xs ${
                    project.derivativeLab.maxChangeRate.studentMaxXVerified &&
                    project.derivativeLab.maxChangeRate.studentFastestXVerified
                      ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                      : "border-amber-200 bg-amber-50 text-amber-900"
                  }`}
                >
                  {maxRateFeedback}
                </div>
              )}

              <div className="space-y-1.5 border-t border-slate-100 pt-2">
                <button
                  type="button"
                  onClick={() =>
                    onUpdate((prev) => ({
                      ...prev,
                      derivativeLab: {
                        ...prev.derivativeLab,
                        maxChangeRate: {
                          ...prev.derivativeLab.maxChangeRate,
                          hintLevel: Math.min(
                            2,
                            prev.derivativeLab.maxChangeRate.hintLevel + 1
                          ),
                        },
                      },
                    }))
                  }
                  className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline cursor-pointer"
                >
                  <Lightbulb className="h-3.5 w-3.5" />
                  단계별 힌트 보기 ({project.derivativeLab.maxChangeRate.hintLevel}/2)
                </button>
                {project.derivativeLab.maxChangeRate.hintLevel >= 1 && (
                  <div className="rounded-lg bg-amber-50 p-2.5 text-xs text-amber-900">
                    <strong>힌트 1:</strong> 위쪽 그래프(f(x))에서 가장 높은 곳과 아래쪽 그래프(f&apos;(x))에서 가장 높은 곳의 x좌표를 각각 비교해 보세요. 이차함수의 경우 f&apos;(x)는 직선이므로 양 끝점 중 하나에서 증가 속도가 최대가 됩니다!
                  </div>
                )}
                {project.derivativeLab.maxChangeRate.hintLevel >= 2 && (
                  <div className="rounded-lg bg-amber-50 p-2.5 text-xs text-amber-900">
                    <strong>힌트 2:</strong> f(x)의 최댓값 후보는 끝점 x={minX.toFixed(1)}, x={maxX.toFixed(1)} 및 내부 임계점{" "}
                    {calculus.criticalPoints.length > 0
                      ? calculus.criticalPoints.map((c) => `x≈${c.x.toFixed(2)}`).join(", ")
                      : "(없음)"}
                    입니다.
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
              <label className="block text-sm font-bold text-slate-900">
                두 시점의 차이 해석 (직접 작성)
              </label>
              <Textarea
                className="min-h-[92px] text-xs"
                placeholder="왜 '값이 가장 큰 시점'과 '가장 빠르게 증가하는 시점'이 서로 다르게 나타나는지, 그리고 실제 현상에서는 어떤 의미가 있는지 작성해 보세요."
                value={project.derivativeLab.maxChangeRate.distinctionNote}
                onChange={(e) =>
                  onUpdate((prev) => ({
                    ...prev,
                    derivativeLab: {
                      ...prev.derivativeLab,
                      maxChangeRate: {
                        ...prev.derivativeLab.maxChangeRate,
                        distinctionNote: e.target.value,
                      },
                    },
                  }))
                }
              />
            </div>
          </div>
        )}

        <Button type="button" variant="gradient" size="lg" className="w-full" onClick={handleProceed}>
          다음: 정적분 탐구 실험실
          <ArrowRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
