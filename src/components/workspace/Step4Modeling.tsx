"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Download,
  Info,
  SlidersHorizontal,
} from "lucide-react";
import {
  EChartCanvas,
  type EChartCanvasHandle,
} from "@/components/charts/EChartCanvas";
import { MathFormula } from "@/components/math/MathFormula";
import { buildModelingChartOption } from "@/lib/charts/chartOptions";
import {
  computeFitMetrics,
  fitPolynomialRegression,
  type PolynomialRegressionResult,
} from "@/lib/math/regression";
import {
  evaluatePolynomial,
  formatPolynomialLatex,
} from "@/lib/math/polynomial";
import { getTimeUnitLabel } from "@/lib/data/timeAxis";
import type {
  DataSeries,
  IndexedDataPoint,
  InquiryProject,
} from "@/lib/data/types";
import { Button } from "@/components/ui/button";
import { Badge, Input, Textarea } from "@/components/ui/form-elements";

interface Step4ModelingProps {
  project: InquiryProject;
  primarySeries: DataSeries | null;
  comparisonSeries: DataSeries | null;
  indexedPoints: IndexedDataPoint[];
  comparisonPoints: IndexedDataPoint[];
  regression: PolynomialRegressionResult | null;
  activeCoeffs: number[];
  comparisonCoeffs: number[] | null;
  onUpdate: (updater: (prev: InquiryProject) => InquiryProject) => void;
  onCaptureSnapshot: (key: "modelChart", dataUrl: string) => void;
  onNext: () => void;
}

const DEGREE_OPTIONS: Array<{ deg: 1 | 2 | 3 | 4; label: string; tag?: string }> = [
  { deg: 1, label: "일차함수" },
  { deg: 2, label: "이차함수" },
  { deg: 3, label: "삼차함수" },
  { deg: 4, label: "사차함수", tag: "심화" },
];

export function Step4Modeling({
  project,
  primarySeries,
  comparisonSeries,
  indexedPoints,
  comparisonPoints,
  regression,
  activeCoeffs,
  comparisonCoeffs,
  onUpdate,
  onCaptureSnapshot,
  onNext,
}: Step4ModelingProps) {
  const chartRef = useRef<EChartCanvasHandle | null>(null);
  const [showResiduals, setShowResiduals] = useState(false);
  const [showMetricsGuide, setShowMetricsGuide] = useState(false);

  // 모든 차수(1~4) 요약 비교표 계산
  const degreeComparison = useMemo(() => {
    if (indexedPoints.length < 2) return [];
    return DEGREE_OPTIONS.map((opt) => {
      const res = fitPolynomialRegression(indexedPoints, opt.deg, {
        displayDecimals: project.modeling.displayDecimals,
        nonNegativeMetric: primarySeries?.nonNegative ?? true,
      });
      return { ...opt, result: res };
    });
  }, [indexedPoints, project.modeling.displayDecimals, primarySeries?.nonNegative]);

  // 현재 활성 계수(자동 또는 수동)의 적합도 지표
  const activeMetrics = useMemo(() => {
    if (indexedPoints.length < 2 || activeCoeffs.length === 0) return null;
    return computeFitMetrics(indexedPoints, activeCoeffs, activeCoeffs.length - 1);
  }, [indexedPoints, activeCoeffs]);

  const activeHasNegative = useMemo(() => {
    if (indexedPoints.length < 2 || activeCoeffs.length === 0) return false;
    const minX = indexedPoints[0].x;
    const maxX = indexedPoints[indexedPoints.length - 1].x;
    for (let i = 0; i <= 100; i++) {
      const x = minX + ((maxX - minX) * i) / 100;
      if (evaluatePolynomial(activeCoeffs, x) < -1e-6) return true;
    }
    return false;
  }, [indexedPoints, activeCoeffs]);

  const chartOption = useMemo(
    () =>
      buildModelingChartOption({
        points: indexedPoints,
        activeCoeffs,
        seriesName: primarySeries?.name ?? "데이터",
        unit: primarySeries?.unit ?? "값",
        timeUnit: project.visualization.timeUnit,
        showResiduals,
        comparisonPoints: comparisonSeries ? comparisonPoints : undefined,
        comparisonCoeffs: comparisonSeries ? comparisonCoeffs : null,
        comparisonName: comparisonSeries?.name,
        nonNegativeMetric: primarySeries?.nonNegative ?? true,
      }),
    [
      indexedPoints,
      activeCoeffs,
      primarySeries,
      project.visualization.timeUnit,
      showResiduals,
      comparisonSeries,
      comparisonPoints,
      comparisonCoeffs,
    ]
  );

  const toggleManualMode = () => {
    if (!project.modeling.manualMode) {
      const seedCoeffs =
        regression && regression.ok
          ? [...regression.displayCoeffs]
          : new Array(project.modeling.degree + 1).fill(0);
      onUpdate((prev) => ({
        ...prev,
        modeling: {
          ...prev.modeling,
          manualMode: true,
          manualCoeffs: seedCoeffs,
        },
      }));
    } else {
      onUpdate((prev) => ({
        ...prev,
        modeling: { ...prev.modeling, manualMode: false },
      }));
    }
  };

  const updateManualCoeff = (degIndex: number, value: number) => {
    if (!Number.isFinite(value)) return;
    onUpdate((prev) => {
      const next = [...prev.modeling.manualCoeffs];
      while (next.length <= degIndex) next.push(0);
      next[degIndex] = value;
      return {
        ...prev,
        modeling: { ...prev.modeling, manualCoeffs: next },
      };
    });
  };

  const handleDownloadPng = () => {
    const url = chartRef.current?.exportPng(2);
    if (!url) return;
    onCaptureSnapshot("modelChart", url);
    const a = document.createElement("a");
    a.href = url;
    a.download = `mdlab-modeling-deg${project.modeling.degree}.png`;
    a.click();
  };

  const handleProceed = () => {
    const url = chartRef.current?.exportPng(2);
    if (url) onCaptureSnapshot("modelChart", url);
    onNext();
  };

  if (!primarySeries || indexedPoints.length < 2) {
    return (
      <div className="p-8 text-center text-sm text-slate-600">
        모델링할 데이터가 부족합니다. 2~3단계에서 2개 이상의 데이터를 선택해 주세요.
      </div>
    );
  }

  const unitLabel = getTimeUnitLabel(project.visualization.timeUnit);
  const minX = indexedPoints[0].x;
  const maxX = indexedPoints[indexedPoints.length - 1].x;
  const formulaLatex = formatPolynomialLatex(activeCoeffs, {
    fnName: "f",
    maxDecimals:
      project.modeling.calculationMode === "exact"
        ? 6
        : project.modeling.displayDecimals,
  });

  return (
    <div className="mx-auto grid max-w-[1440px] grid-cols-1 items-start gap-5 p-4 lg:grid-cols-12 lg:p-6">
      {/* 중앙 그래프 영역 (Stitch 밝은 스튜디오 카드) */}
      <div className="flex flex-col rounded-2xl border border-[#d5e2ec]/80 bg-white/95 p-5 shadow-xs lg:col-span-7 xl:col-span-8">
        {/* 차수 선택 탭 & 도구 바 */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5">
          <div className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-[#eef4fa] p-1">
            {DEGREE_OPTIONS.map((opt) => {
              const selected =
                !project.modeling.manualMode &&
                project.modeling.degree === opt.deg;
              return (
                <button
                  key={opt.deg}
                  type="button"
                  onClick={() =>
                    onUpdate((prev) => ({
                      ...prev,
                      modeling: {
                        ...prev.modeling,
                        degree: opt.deg,
                        manualMode: false,
                      },
                    }))
                  }
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                    selected
                      ? "bg-[#006194] text-white shadow-xs"
                      : "text-[#3f4850] hover:bg-white/80 hover:text-[#006194]"
                  }`}
                >
                  {opt.label}
                  {opt.tag && (
                    <span
                      className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                        selected
                          ? "bg-white/20 text-white"
                          : "bg-[#71f8e4]/45 text-[#005048]"
                      }`}
                    >
                      {opt.tag}
                    </span>
                  )}
                </button>
              );
            })}
            <button
              type="button"
              onClick={toggleManualMode}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                project.modeling.manualMode
                  ? "bg-[#006b5f] text-white shadow-xs"
                  : "text-[#3f4850] hover:bg-white/80 hover:text-[#006b5f]"
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              수동 모델링
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant={showResiduals ? "secondary" : "outline"}
              size="sm"
              onClick={() => setShowResiduals((v) => !v)}
            >
              {showResiduals ? "오차선 숨기기" : "실제값과의 차이(잔차) 보기"}
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={handleDownloadPng}>
              <Download className="h-3.5 w-3.5" />
              PNG
            </Button>
          </div>
        </div>

        {/* 회귀 오류 메시지 (데이터 부족 / 중복 x 등) */}
        {!project.modeling.manualMode && regression && !regression.ok ? (
          <div
            role="alert"
            className="flex flex-1 flex-col items-center justify-center rounded-xl border border-rose-200 bg-rose-50 p-8 text-center"
          >
            <AlertTriangle className="h-8 w-8 text-rose-600" />
            <h2 className="mt-3 text-base font-bold text-rose-900">
              {project.modeling.degree}차 다항함수를 계산할 수 없습니다
            </h2>
            <p className="mt-1.5 max-w-md text-sm text-rose-800">
              {regression.message}
            </p>
            <p className="mt-2 text-xs text-rose-700">
              더 낮은 차수(일차·이차)를 선택하거나 3단계에서 분석 구간을 넓혀 주세요.
            </p>
          </div>
        ) : (
          <div className="relative flex-1 rounded-xl border border-slate-200 bg-white p-2">
            <EChartCanvas
              ref={chartRef}
              option={chartOption}
              height={470}
              ariaLabel="다항함수 근사 모델링 그래프"
            />
          </div>
        )}

        {/* 분석 구간 및 주의 경고 */}
        <div className="mt-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-700">
            <div>
              <strong>분석 구간:</strong>{" "}
              <span className="font-mono font-semibold text-indigo-700">
                {minX.toFixed(1)} ≤ x ≤ {maxX.toFixed(1)} ({unitLabel})
              </span>{" "}
              · ({indexedPoints[0].date} ~{" "}
              {indexedPoints[indexedPoints.length - 1].date}, {indexedPoints.length}개 점)
            </div>
            <span className="text-slate-500">
              분석 구간 밖의 무리한 예측(외삽)은 제한됩니다.
            </span>
          </div>

          {primarySeries.nonNegative && activeHasNegative && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div>
                <strong>음수 예측 경고:</strong> 이 지표는 음수가 나올 수 없는 값이지만 현재 근사 다항함수가 분석 구간 내에서 음수(0 미만)를 예측합니다. 다른 차수를 비교하거나 분석 구간을 조정해 검토해 보세요.
              </div>
            </div>
          )}

          {regression &&
            regression.ok &&
            regression.warnings.map((w, i) => (
              <div
                key={i}
                className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700"
              >
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-600" />
                <span>{w}</span>
              </div>
            ))}
        </div>

        {/* 차수별 요약 비교표 */}
        <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100 text-slate-700">
              <tr>
                <th className="px-3 py-2">차수 비교</th>
                <th className="px-3 py-2">결정계수 R² (참고)</th>
                <th className="px-3 py-2">평균 오차 RMSE (참고)</th>
                <th className="px-3 py-2">최대 오차 지점</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {degreeComparison.map((item) => {
                const isCur =
                  !project.modeling.manualMode &&
                  project.modeling.degree === item.deg;
                return (
                  <tr
                    key={item.deg}
                    onClick={() =>
                      onUpdate((prev) => ({
                        ...prev,
                        modeling: {
                          ...prev.modeling,
                          degree: item.deg,
                          manualMode: false,
                        },
                      }))
                    }
                    className={`cursor-pointer transition-colors ${
                      isCur ? "bg-indigo-50/80 font-semibold" : "hover:bg-slate-50"
                    }`}
                  >
                    <td className="px-3 py-1.5">
                      {item.label}
                      {item.tag && (
                        <Badge variant="teal" className="ml-1.5 text-[10px]">
                          {item.tag}
                        </Badge>
                      )}
                    </td>
                    {item.result.ok ? (
                      <>
                        <td className="px-3 py-1.5 font-mono">
                          {item.result.metrics.rSquared.toFixed(4)}
                        </td>
                        <td className="px-3 py-1.5 font-mono">
                          {item.result.metrics.rmse.toFixed(2)}
                        </td>
                        <td className="px-3 py-1.5 text-slate-600">
                          {item.result.metrics.maxResidual.label ||
                            `x=${item.result.metrics.maxResidual.x.toFixed(1)}`}{" "}
                          (차이 {item.result.metrics.maxResidual.absResidual.toFixed(1)})
                        </td>
                      </>
                    ) : (
                      <td colSpan={3} className="px-3 py-1.5 text-rose-600">
                        계산 불가 (데이터 부족)
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* 우측 수식·수동 조절·선택 이유 패널 */}
      <div className="flex flex-col justify-between space-y-4 lg:col-span-5 xl:col-span-4">
        <div className="space-y-4">
          {/* 근사 다항함수 수식 카드 */}
          <div className="rounded-xl border border-indigo-200 bg-white p-4 shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900">
                {project.modeling.manualMode
                  ? "수동 조절 중인 다항함수"
                  : `선택한 ${project.modeling.degree}차 근사함수`}
              </h2>
              {project.dataset.source?.isSample && (
                <Badge variant="amber">가상 데이터</Badge>
              )}
            </div>

            <div className="mt-2.5 rounded-lg bg-slate-50 px-3 py-2.5 text-center text-slate-900">
              <MathFormula latex={formulaLatex} display />
            </div>

            {/* 반올림 자릿수 및 검증 기준 정밀도 일관성 선택 */}
            {!project.modeling.manualMode && (
              <div className="mt-3 space-y-2 border-t border-slate-100 pt-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-slate-700">계수 반올림 자리</span>
                  <div className="flex gap-1">
                    {([2, 3, 4] as const).map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() =>
                          onUpdate((prev) => ({
                            ...prev,
                            modeling: { ...prev.modeling, displayDecimals: d },
                          }))
                        }
                        className={`rounded border px-2 py-0.5 font-mono cursor-pointer ${
                          project.modeling.displayDecimals === d
                            ? "border-indigo-600 bg-indigo-600 text-white"
                            : "border-slate-200 bg-white text-slate-600"
                        }`}
                      >
                        소수 {d}자리
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <span className="font-medium text-slate-700">검산 기준</span>
                  <div className="flex gap-1">
                    {[
                      { id: "rounded", label: "표시된 반올림 식" },
                      { id: "exact", label: "고정밀 원식" },
                    ].map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() =>
                          onUpdate((prev) => ({
                            ...prev,
                            modeling: {
                              ...prev.modeling,
                              calculationMode: m.id as "rounded" | "exact",
                            },
                          }))
                        }
                        className={`rounded border px-2 py-0.5 cursor-pointer ${
                          project.modeling.calculationMode === m.id
                            ? "border-teal-600 bg-teal-600 text-white"
                            : "border-slate-200 bg-white text-slate-600"
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>
                <p className="text-[11px] text-slate-500">
                  &lsquo;표시된 반올림 식&rsquo;을 선택하면 화면의 식을 그대로 손으로 미분·적분했을 때 정답 검증이 일관되게 적용됩니다.
                </p>
              </div>
            )}

            {/* 수동 모델링 계수 조절기 */}
            {project.modeling.manualMode && (
              <div className="mt-3 space-y-2.5 border-t border-slate-200 pt-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-teal-800">
                    계수 직접 수정 (그래프 실시간 반영)
                  </span>
                  <button
                    type="button"
                    className="text-[11px] font-medium text-indigo-600 hover:underline cursor-pointer"
                    onClick={() => {
                      if (regression && regression.ok) {
                        onUpdate((prev) => ({
                          ...prev,
                          modeling: {
                            ...prev.modeling,
                            manualCoeffs: [...regression.displayCoeffs],
                          },
                        }));
                      }
                    }}
                  >
                    자동 회귀 계수로 초기화
                  </button>
                </div>
                {[...activeCoeffs]
                  .map((val, degIdx) => ({ val, degIdx }))
                  .reverse()
                  .map(({ val, degIdx }) => {
                    const step =
                      degIdx >= 3 ? 0.001 : degIdx === 2 ? 0.01 : 0.1;
                    const range =
                      Math.max(Math.abs(val) * 2.5, degIdx === 0 ? 50 : degIdx === 1 ? 10 : 1);
                    return (
                      <div key={degIdx} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-mono font-semibold text-slate-700">
                            {degIdx === 0
                              ? "상수항"
                              : degIdx === 1
                                ? "x 계수"
                                : `x^${degIdx} 계수`}
                          </span>
                          <Input
                            type="number"
                            step={step}
                            value={val}
                            onChange={(e) =>
                              updateManualCoeff(degIdx, Number(e.target.value))
                            }
                            className="h-7 w-28 text-right font-mono text-xs"
                          />
                        </div>
                        <input
                          type="range"
                          min={Number((val - range).toFixed(4))}
                          max={Number((val + range).toFixed(4))}
                          step={step}
                          value={val}
                          onChange={(e) =>
                            updateManualCoeff(degIdx, Number(e.target.value))
                          }
                          className="w-full accent-teal-600"
                        />
                      </div>
                    );
                  })}
              </div>
            )}
          </div>

          {/* 적합도 참고 지표 + 과적합 주의 안내 */}
          {activeMetrics && (
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-900">
                  모델 적합도 참고 지표
                </h3>
                <button
                  type="button"
                  onClick={() => setShowMetricsGuide((v) => !v)}
                  className="text-[11px] font-medium text-indigo-600 hover:underline cursor-pointer"
                >
                  {showMetricsGuide ? "설명 접기" : "지표 뜻 보기"}
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2.5 text-center">
                <div className="rounded-lg bg-slate-50 p-2.5">
                  <div className="text-[11px] text-slate-500">설명력 (R²)</div>
                  <div className="mt-0.5 font-mono text-base font-bold text-indigo-700">
                    {activeMetrics.rSquared.toFixed(4)}
                  </div>
                </div>
                <div className="rounded-lg bg-slate-50 p-2.5">
                  <div className="text-[11px] text-slate-500">평균 오차 (RMSE)</div>
                  <div className="mt-0.5 font-mono text-base font-bold text-slate-800">
                    {activeMetrics.rmse.toFixed(2)}
                  </div>
                </div>
              </div>
              {showMetricsGuide && (
                <div className="space-y-1.5 rounded-lg bg-indigo-50/60 p-2.5 text-[11px] leading-relaxed text-slate-700">
                  <p>
                    <strong>R² (결정계수, 0~1):</strong> 1에 가까울수록 근사 곡선이 실제 데이터 점들의 변동을 잘 따라간다는 참고 지표입니다.
                  </p>
                  <p>
                    <strong>RMSE (평균 제곱근 오차):</strong> 실제 데이터와 근사 곡선 사이의 평균적인 세로 거리를 원래 단위로 나타냅니다. 작을수록 점에 가깝습니다.
                  </p>
                </div>
              )}
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-[11px] leading-relaxed text-slate-600">
                <strong>주의:</strong> 차수가 높아질수록 R²는 보통 커지지만, <strong>높은 차수가 항상 좋은 모델은 아닙니다.</strong> 데이터 끝부분이 과도하게 출렁이거나 해석이 복잡해질 수 있으므로 그래프의 모양과 수학적 설명력을 함께 비교해 선택하세요.
              </div>
            </div>
          )}

          {/* 비교 시리즈 차수 선택 (있을 때만) */}
          {comparisonSeries && (
            <div className="rounded-xl border border-teal-200 bg-teal-50/50 p-3.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-teal-900">
                  비교 함수 g(x): {comparisonSeries.name}
                </span>
                <select
                  className="rounded border border-teal-300 bg-white px-2 py-0.5 text-xs"
                  value={project.modeling.comparisonDegree}
                  onChange={(e) =>
                    onUpdate((prev) => ({
                      ...prev,
                      modeling: {
                        ...prev.modeling,
                        comparisonDegree: Number(e.target.value) as 1 | 2 | 3 | 4,
                      },
                    }))
                  }
                >
                  <option value={1}>1차</option>
                  <option value={2}>2차</option>
                  <option value={3}>3차</option>
                  <option value={4}>4차</option>
                </select>
              </div>
              {comparisonCoeffs && (
                <div className="mt-1.5 overflow-x-auto text-teal-950">
                  <MathFormula
                    latex={formatPolynomialLatex(comparisonCoeffs, {
                      fnName: "g",
                      maxDecimals: project.modeling.displayDecimals,
                    })}
                  />
                </div>
              )}
            </div>
          )}

          {/* 학생 직접 작성: 모델 선택 이유 */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
            <label
              htmlFor="model-reason"
              className="block text-sm font-bold text-slate-900"
            >
              이 다항함수를 선택한 이유 (보고서 자동 반영)
            </label>
            <Textarea
              id="model-reason"
              className="min-h-[96px] text-xs"
              placeholder="일차·이차·삼차(·사차) 그래프를 비교했을 때 왜 이 함수가 실제 현상의 증가·감소 특징을 가장 잘 설명한다고 판단했는지 직접 적어 보세요."
              value={project.modeling.selectionReason}
              onChange={(e) =>
                onUpdate((prev) => ({
                  ...prev,
                  modeling: { ...prev.modeling, selectionReason: e.target.value },
                }))
              }
            />
          </div>
        </div>

        <Button
          type="button"
          variant="gradient"
          size="lg"
          className="w-full"
          disabled={!project.modeling.manualMode && (!regression || !regression.ok)}
          onClick={handleProceed}
        >
          다음: 미분 탐구 실험실
          <ArrowRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
