"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Download,
  MousePointerClick,
  RotateCcw,
  Table2,
} from "lucide-react";
import {
  EChartCanvas,
  type EChartCanvasHandle,
} from "@/components/charts/EChartCanvas";
import { buildExploreChartOption } from "@/lib/charts/chartOptions";
import {
  addElapsedTimeToDate,
  buildIndexedPoints,
  getTimeUnitLabel,
} from "@/lib/data/timeAxis";
import type { InquiryProject, TimeUnit } from "@/lib/data/types";
import { Button } from "@/components/ui/button";
import { Badge, Textarea } from "@/components/ui/form-elements";

interface Step3VisualizeProps {
  project: InquiryProject;
  onUpdate: (updater: (prev: InquiryProject) => InquiryProject) => void;
  onCaptureSnapshot: (key: "rawChart", dataUrl: string) => void;
  onNext: () => void;
}

export function Step3Visualize({
  project,
  onUpdate,
  onCaptureSnapshot,
  onNext,
}: Step3VisualizeProps) {
  const chartRef = useRef<EChartCanvasHandle | null>(null);
  const [showTable, setShowTable] = useState(false);
  const [showNewsMarkers, setShowNewsMarkers] = useState(true);
  const [brushEnabled, setBrushEnabled] = useState(true);

  const primarySeries = useMemo(
    () =>
      project.dataset.series.find(
        (s) => s.id === project.dataset.primarySeriesId
      ) ?? project.dataset.series[0],
    [project.dataset.series, project.dataset.primarySeriesId]
  );

  const sortedPoints = useMemo(() => {
    if (!primarySeries) return [];
    return [...primarySeries.points].sort((a, b) => a.date.localeCompare(b.date));
  }, [primarySeries]);

  const firstDate = sortedPoints[0]?.date ?? "";
  const lastDate = sortedPoints[sortedPoints.length - 1]?.date ?? "";

  const { indexed, baseDate, hasIrregularGaps } = useMemo(() => {
    if (!primarySeries) {
      return { indexed: [], baseDate: null, hasIrregularGaps: false };
    }
    return buildIndexedPoints(
      primarySeries.points,
      project.visualization.timeUnit,
      project.visualization.rangeStartDate,
      project.visualization.rangeEndDate
    );
  }, [
    primarySeries,
    project.visualization.timeUnit,
    project.visualization.rangeStartDate,
    project.visualization.rangeEndDate,
  ]);

  const chartOption = useMemo(
    () =>
      buildExploreChartOption({
        seriesList: project.dataset.series,
        primarySeriesId: project.dataset.primarySeriesId,
        comparisonSeriesId: project.dataset.comparisonSeriesId,
        chartType: project.visualization.chartType,
        timeUnit: project.visualization.timeUnit,
        rangeStartDate: project.visualization.rangeStartDate,
        rangeEndDate: project.visualization.rangeEndDate,
        newsArticles: project.dataset.newsArticles,
        showNewsMarkers,
        brushEnabled,
      }),
    [
      project.dataset.series,
      project.dataset.primarySeriesId,
      project.dataset.comparisonSeriesId,
      project.visualization.chartType,
      project.visualization.timeUnit,
      project.visualization.rangeStartDate,
      project.visualization.rangeEndDate,
      project.dataset.newsArticles,
      showNewsMarkers,
      brushEnabled,
    ]
  );

  const handleBrushRangeSelect = ([xStart, xEnd]: [number, number]) => {
    if (!firstDate) return;
    const startIso = addElapsedTimeToDate(
      firstDate,
      Math.max(0, xStart),
      project.visualization.timeUnit
    );
    const endIso = addElapsedTimeToDate(
      firstDate,
      Math.max(0, xEnd),
      project.visualization.timeUnit
    );
    onUpdate((prev) => ({
      ...prev,
      visualization: {
        ...prev.visualization,
        rangeStartDate: startIso < firstDate ? firstDate : startIso,
        rangeEndDate: endIso > lastDate ? lastDate : endIso,
      },
    }));
  };

  const handleDownloadPng = () => {
    const url = chartRef.current?.exportPng(2);
    if (!url) return;
    onCaptureSnapshot("rawChart", url);
    const a = document.createElement("a");
    a.href = url;
    a.download = `mdlab-data-graph-${project.topic.mainKeyword || "chart"}.png`;
    a.click();
  };

  const handleProceed = () => {
    const url = chartRef.current?.exportPng(2);
    if (url) onCaptureSnapshot("rawChart", url);
    onNext();
  };

  if (!primarySeries) {
    return (
      <div className="p-8 text-center text-sm text-slate-600">
        먼저 2단계에서 데이터를 불러와 주세요.
      </div>
    );
  }

  const unitLabel = getTimeUnitLabel(project.visualization.timeUnit);

  return (
    <div className="mx-auto grid max-w-[1440px] grid-cols-1 items-start gap-5 p-4 lg:grid-cols-12 lg:p-6">
      {/* 중앙 대형 인터랙티브 그래프 영역 (Stitch 스튜디오 카드) */}
      <div className="flex flex-col rounded-2xl border border-[#d5e2ec]/80 bg-white/95 p-5 shadow-xs lg:col-span-8">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-base font-bold text-slate-900">
              {primarySeries.name}
            </h1>
            {project.dataset.source?.isSample && (
              <Badge variant="amber">학습용 가상 데이터</Badge>
            )}
            <Badge variant="indigo">
              선택 구간 데이터 {indexed.length}개 / 전체 {sortedPoints.length}개
            </Badge>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              type="button"
              variant={brushEnabled ? "default" : "outline"}
              size="sm"
              onClick={() => setBrushEnabled((v) => !v)}
            >
              <MousePointerClick className="h-3.5 w-3.5" />
              {brushEnabled ? "드래그 구간 선택 켜짐" : "드래그 구간 선택"}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => chartRef.current?.resetZoom()}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              확대 초기화
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={handleDownloadPng}>
              <Download className="h-3.5 w-3.5" />
              PNG 저장
            </Button>
          </div>
        </div>

        {/* 그래프 본체 */}
        <div className="relative flex-1 rounded-xl border border-slate-200 bg-white p-2">
          <EChartCanvas
            ref={chartRef}
            option={chartOption}
            height={490}
            onBrushRangeSelect={brushEnabled ? handleBrushRangeSelect : undefined}
            ariaLabel={`${primarySeries.name} 시계열 그래프`}
          />
        </div>

        {/* 독립변수 x 정의 안내 */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-700">
          <div>
            <strong>독립변수 x 정의:</strong> 분석 시작일(
            <span className="font-mono font-semibold text-indigo-700">
              {baseDate ?? firstDate}
            </span>
            )을 <span className="font-mono font-semibold">x = 0</span>으로 둔 경과 시간(단위:{" "}
            <strong>{unitLabel}</strong>)
            {hasIrregularGaps && (
              <span className="ml-2 font-medium text-amber-700">
                · 날짜 간격이 불규칙하여 실제 경과 시간을 좌표에 반영했습니다.
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setShowTable((v) => !v)}
            className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:underline cursor-pointer"
          >
            <Table2 className="h-3.5 w-3.5" />
            {showTable ? "원본 데이터 표 닫기" : "원본 데이터 표 보기"}
          </button>
        </div>

        {showTable && (
          <div className="mt-3 max-h-60 overflow-auto rounded-lg border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-slate-100 text-slate-700">
                <tr>
                  <th className="px-3 py-2">#</th>
                  <th className="px-3 py-2">날짜</th>
                  <th className="px-3 py-2">경과 시간 x ({unitLabel})</th>
                  <th className="px-3 py-2">{primarySeries.name}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono">
                {indexed.map((pt) => (
                  <tr key={`${pt.date}-${pt.index}`}>
                    <td className="px-3 py-1.5 text-slate-400">{pt.index + 1}</td>
                    <td className="px-3 py-1.5">{pt.date}</td>
                    <td className="px-3 py-1.5 text-indigo-700">{pt.x.toFixed(2)}</td>
                    <td className="px-3 py-1.5 font-semibold">{pt.y.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 우측 설정 및 관찰 패널 */}
      <div className="flex flex-col justify-between space-y-4 lg:col-span-4">
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
            <h2 className="text-sm font-bold text-slate-900">그래프 표시 설정</h2>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                그래프 유형
              </label>
              <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                {[
                  { id: "both", label: "선 + 점" },
                  { id: "line", label: "꺾은선" },
                  { id: "scatter", label: "산점도" },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      onUpdate((prev) => ({
                        ...prev,
                        visualization: {
                          ...prev.visualization,
                          chartType: opt.id as "line" | "scatter" | "both",
                        },
                      }))
                    }
                    className={`rounded-lg border py-1.5 text-xs font-medium cursor-pointer ${
                      project.visualization.chartType === opt.id
                        ? "border-indigo-600 bg-indigo-600 text-white"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                시간 변수 x 단위
              </label>
              <div className="mt-1.5 grid grid-cols-4 gap-1.5">
                {(["day", "week", "month", "year"] as TimeUnit[]).map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() =>
                      onUpdate((prev) => ({
                        ...prev,
                        visualization: { ...prev.visualization, timeUnit: u },
                      }))
                    }
                    className={`rounded-lg border py-1.5 text-xs font-medium cursor-pointer ${
                      project.visualization.timeUnit === u
                        ? "border-teal-600 bg-teal-600 text-white"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {getTimeUnitLabel(u)}
                  </button>
                ))}
              </div>
            </div>

            {project.dataset.series.length > 1 && (
              <div className="grid grid-cols-2 gap-2 pt-1">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    주 분석 계열
                  </label>
                  <select
                    className="mt-1 h-8 w-full rounded-md border border-slate-300 bg-white px-2 text-xs"
                    value={project.dataset.primarySeriesId ?? ""}
                    onChange={(e) =>
                      onUpdate((prev) => ({
                        ...prev,
                        dataset: { ...prev.dataset, primarySeriesId: e.target.value },
                      }))
                    }
                  >
                    {project.dataset.series.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    비교 계열
                  </label>
                  <select
                    className="mt-1 h-8 w-full rounded-md border border-slate-300 bg-white px-2 text-xs"
                    value={project.dataset.comparisonSeriesId ?? ""}
                    onChange={(e) =>
                      onUpdate((prev) => ({
                        ...prev,
                        dataset: {
                          ...prev.dataset,
                          comparisonSeriesId: e.target.value || null,
                        },
                      }))
                    }
                  >
                    <option value="">비교 안 함</option>
                    {project.dataset.series
                      .filter((s) => s.id !== project.dataset.primarySeriesId)
                      .map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                  </select>
                </div>
              </div>
            )}

            {project.dataset.newsArticles.length > 0 && (
              <label className="flex items-center gap-2 pt-1 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={showNewsMarkers}
                  onChange={(e) => setShowNewsMarkers(e.target.checked)}
                />
                그래프에 관련 뉴스 시점 표시선 보이기
              </label>
            )}
          </div>

          {/* 분석 구간 직접 선택 */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">
                분석 구간 선택
              </h2>
              <button
                type="button"
                className="text-xs font-medium text-indigo-600 hover:underline cursor-pointer"
                onClick={() =>
                  onUpdate((prev) => ({
                    ...prev,
                    visualization: {
                      ...prev.visualization,
                      rangeStartDate: null,
                      rangeEndDate: null,
                    },
                  }))
                }
              >
                전체 기간으로 복원
              </button>
            </div>
            <p className="text-xs text-slate-500">
              그래프를 마우스로 드래그하거나 아래 날짜를 골라 다항함수로 근사할 특정 구간만 선택할 수 있습니다.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-medium text-slate-600">
                  구간 시작일
                </label>
                <input
                  type="date"
                  min={firstDate}
                  max={lastDate}
                  value={project.visualization.rangeStartDate ?? firstDate}
                  onChange={(e) =>
                    onUpdate((prev) => ({
                      ...prev,
                      visualization: {
                        ...prev.visualization,
                        rangeStartDate: e.target.value || null,
                      },
                    }))
                  }
                  className="mt-1 h-8 w-full rounded-md border border-slate-300 px-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600">
                  구간 종료일
                </label>
                <input
                  type="date"
                  min={firstDate}
                  max={lastDate}
                  value={project.visualization.rangeEndDate ?? lastDate}
                  onChange={(e) =>
                    onUpdate((prev) => ({
                      ...prev,
                      visualization: {
                        ...prev.visualization,
                        rangeEndDate: e.target.value || null,
                      },
                    }))
                  }
                  className="mt-1 h-8 w-full rounded-md border border-slate-300 px-2 text-xs"
                />
              </div>
            </div>
            {indexed.length < 3 && (
              <div className="flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 p-2 text-xs text-amber-800">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                선택 구간에 데이터가 {indexed.length}개뿐입니다. 다항회귀를 위해 최소 3개 이상 선택하세요.
              </div>
            )}
          </div>

          {/* 학생 관찰 메모 */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
            <label
              htmlFor="viz-note"
              className="block text-sm font-bold text-slate-900"
            >
              데이터 모양 관찰 메모
            </label>
            <Textarea
              id="viz-note"
              className="min-h-[90px] text-xs"
              placeholder="그래프에서 값이 크게 오르내리는 시점, 봉우리(극대) 개수, 대칭성 등을 관찰해 적어 보세요."
              value={project.visualization.observationNote}
              onChange={(e) =>
                onUpdate((prev) => ({
                  ...prev,
                  visualization: {
                    ...prev.visualization,
                    observationNote: e.target.value,
                  },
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
          disabled={indexed.length < 2}
          onClick={handleProceed}
        >
          다음: 다항함수 모델링 ({indexed.length}개 데이터)
          <ArrowRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
