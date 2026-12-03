/**
 * Apache ECharts 옵션 빌더 모음 (Desmos / GeoGebra / Observable 스타일의 현대적 수리 실험실 팔레트)
 */

import type { EChartsCoreOption } from "echarts";
import { evaluatePolynomial } from "@/lib/math/polynomial";
import type {
  AreaBetweenCurvesAnalysis,
  CriticalPointInfo,
} from "@/lib/math/calculus";
import type {
  DataSeries,
  IndexedDataPoint,
  NewsArticle,
  TimeUnit,
} from "@/lib/data/types";
import { elapsedTimeBetween, getTimeUnitLabel } from "@/lib/data/timeAxis";

const COLORS = {
  indigo: "#4f46e5",
  indigoSoft: "rgba(79, 70, 229, 0.16)",
  teal: "#0d9488",
  tealSoft: "rgba(13, 148, 136, 0.22)",
  amber: "#d97706",
  rose: "#e11d48",
  roseSoft: "rgba(225, 29, 72, 0.18)",
  slate: "#334155",
  grid: "#e2e8f0",
  axis: "#94a3b8",
  extraSeries: ["#0d9488", "#d97706", "#7c3aed", "#e11d48"],
};

function sampleCurve(
  coeffs: readonly number[],
  minX: number,
  maxX: number,
  steps: number = 200
): Array<[number, number]> {
  if (maxX <= minX) {
    return [[minX, evaluatePolynomial(coeffs, minX)]];
  }
  const out: Array<[number, number]> = [];
  for (let i = 0; i <= steps; i++) {
    const x = minX + ((maxX - minX) * i) / steps;
    out.push([Number(x.toFixed(5)), Number(evaluatePolynomial(coeffs, x).toFixed(5))]);
  }
  return out;
}

/**
 * 3단계: 데이터 시각화 탐색용 차트 옵션
 */
export function buildExploreChartOption(params: {
  seriesList: DataSeries[];
  primarySeriesId: string | null;
  comparisonSeriesId: string | null;
  chartType: "line" | "scatter" | "both";
  timeUnit: TimeUnit;
  rangeStartDate: string | null;
  rangeEndDate: string | null;
  newsArticles: NewsArticle[];
  showNewsMarkers: boolean;
  brushEnabled: boolean;
}): EChartsCoreOption {
  const {
    seriesList,
    primarySeriesId,
    comparisonSeriesId,
    chartType,
    timeUnit,
    rangeStartDate,
    rangeEndDate,
    newsArticles,
    showNewsMarkers,
    brushEnabled,
  } = params;

  const primary =
    seriesList.find((s) => s.id === primarySeriesId) ?? seriesList[0];
  if (!primary || primary.points.length === 0) {
    return {
      title: {
        text: "표시할 데이터가 없습니다",
        left: "center",
        top: "middle",
        textStyle: { color: "#64748b", fontSize: 15, fontWeight: 500 },
      },
    };
  }

  const allSortedDates = Array.from(
    new Set(seriesList.flatMap((s) => s.points.map((p) => p.date)))
  ).sort();
  const baseDate = allSortedDates[0];
  const unitLabel = getTimeUnitLabel(timeUnit);

  const activeSeries = [
    primary,
    ...seriesList.filter((s) => s.id === comparisonSeriesId && s.id !== primary.id),
  ];

  const markAreaData: unknown[] = [];
  if (rangeStartDate && rangeEndDate) {
    const xStart = elapsedTimeBetween(baseDate, rangeStartDate, timeUnit);
    const xEnd = elapsedTimeBetween(baseDate, rangeEndDate, timeUnit);
    markAreaData.push([
      {
        name: "선택 분석 구간",
        xAxis: xStart,
        itemStyle: { color: "rgba(79, 70, 229, 0.08)" },
      },
      { xAxis: xEnd },
    ]);
  }

  const newsLines: unknown[] = [];
  if (showNewsMarkers) {
    const maxDate = allSortedDates[allSortedDates.length - 1];
    const seenDates = new Set<string>();
    for (const art of newsArticles.slice(0, 8)) {
      if (!art.pubDateIso) continue;
      if (art.pubDateIso < baseDate || art.pubDateIso > maxDate) continue;
      if (seenDates.has(art.pubDateIso)) continue;
      seenDates.add(art.pubDateIso);
      const xPos = elapsedTimeBetween(baseDate, art.pubDateIso, timeUnit);
      newsLines.push({
        xAxis: xPos,
        name: art.title.slice(0, 18),
        lineStyle: { color: COLORS.amber, type: "dashed", width: 1.5 },
        label: {
          formatter: `기사 (${art.pubDateIso.slice(5)})`,
          color: "#92400e",
          fontSize: 10,
          backgroundColor: "#fef3c7",
          padding: [2, 4],
          borderRadius: 3,
        },
      });
    }
  }

  const echartsSeries: unknown[] = activeSeries.map((s, idx) => {
    const color = idx === 0 ? COLORS.indigo : COLORS.extraSeries[(idx - 1) % COLORS.extraSeries.length];
    const data = [...s.points]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((p) => ({
        value: [elapsedTimeBetween(baseDate, p.date, timeUnit), p.value],
        date: p.date,
      }));

    const isScatterOnly = chartType === "scatter";
    return {
      name: s.name,
      type: isScatterOnly ? "scatter" : "line",
      data,
      showSymbol: chartType !== "line",
      symbolSize: isScatterOnly ? 9 : 7,
      smooth: false,
      lineStyle: { width: 2.5, color },
      itemStyle: { color },
      markArea:
        idx === 0 && markAreaData.length > 0
          ? {
              silent: true,
              label: {
                show: true,
                position: "insideTop",
                color: COLORS.indigo,
                fontSize: 11,
                fontWeight: 600,
              },
              data: markAreaData,
            }
          : undefined,
      markLine:
        idx === 0 && newsLines.length > 0
          ? {
              symbol: ["none", "none"],
              silent: false,
              data: newsLines,
            }
          : undefined,
    };
  });

  return {
    animationDuration: 300,
    backgroundColor: "#ffffff",
    tooltip: {
      trigger: "axis",
      axisPointer: { type: "cross" },
      formatter: (rawParams: unknown) => {
        const list = Array.isArray(rawParams) ? rawParams : [rawParams];
        if (list.length === 0) return "";
        const first = list[0] as {
          data?: { date?: string; value?: [number, number] };
        };
        const dateStr = first.data?.date ?? "";
        const xVal = first.data?.value?.[0];
        const lines = [
          `<div style="font-weight:600;margin-bottom:4px;color:#0f172a">${dateStr} (x = ${
            typeof xVal === "number" ? xVal.toFixed(1) : "-"
          }${unitLabel})</div>`,
        ];
        for (const item of list as Array<{
          seriesName?: string;
          color?: string;
          data?: { value?: [number, number] };
        }>) {
          const yVal = item.data?.value?.[1];
          lines.push(
            `<div style="display:flex;align-items:center;gap:6px;font-size:12px">` +
              `<span style="display:inline-block;width:8px;height:8px;border-radius:999px;background:${item.color}"></span>` +
              `<span>${item.seriesName}: <strong>${typeof yVal === "number" ? yVal.toFixed(2) : "-"}</strong></span></div>`
          );
        }
        return lines.join("");
      },
    },
    legend: {
      top: 4,
      left: 8,
      right: 8,
      type: "scroll",
      textStyle: { color: COLORS.slate, fontSize: 12 },
    },
    toolbox: { show: false },
    brush: brushEnabled
      ? {
          xAxisIndex: 0,
          brushType: "lineX",
          brushMode: "single",
          toolbox: [],
          outOfBrush: { colorAlpha: 0.3 },
          brushStyle: {
            borderWidth: 1.5,
            color: "rgba(79, 70, 229, 0.14)",
            borderColor: COLORS.indigo,
          },
        }
      : undefined,
    grid: { left: 56, right: 20, top: 74, bottom: 72 },
    xAxis: {
      type: "value",
      name: `경과 시간 x (${unitLabel})`,
      nameLocation: "middle",
      nameGap: 28,
      nameTextStyle: { color: COLORS.slate, fontSize: 12, fontWeight: 500 },
      splitLine: { lineStyle: { color: COLORS.grid } },
      axisLine: { lineStyle: { color: COLORS.axis } },
    },
    yAxis: {
      type: "value",
      name: primary.unit || "값",
      nameGap: 14,
      nameTextStyle: { color: COLORS.slate, fontSize: 11, align: "left" },
      splitLine: { lineStyle: { color: COLORS.grid } },
      axisLine: { lineStyle: { color: COLORS.axis } },
    },
    dataZoom: [
      { type: "inside", xAxisIndex: 0 },
      {
        type: "slider",
        xAxisIndex: 0,
        height: 22,
        bottom: 10,
        borderColor: "#cbd5e1",
        fillerColor: "rgba(79, 70, 229, 0.12)",
      },
    ],
    series: echartsSeries,
  };
}

/**
 * 4단계: 다항함수 모델링 차트 옵션 (산점도 + 근사곡선 + 선택적 잔차 표시 + 비교곡선)
 */
export function buildModelingChartOption(params: {
  points: IndexedDataPoint[];
  activeCoeffs: number[];
  seriesName: string;
  unit: string;
  timeUnit: TimeUnit;
  showResiduals: boolean;
  comparisonPoints?: IndexedDataPoint[];
  comparisonCoeffs?: number[] | null;
  comparisonName?: string;
  nonNegativeMetric: boolean;
}): EChartsCoreOption {
  const {
    points,
    activeCoeffs,
    seriesName,
    unit,
    timeUnit,
    showResiduals,
    comparisonPoints,
    comparisonCoeffs,
    comparisonName,
    nonNegativeMetric,
  } = params;

  if (points.length === 0) return {};
  const minX = points[0].x;
  const maxX = points[points.length - 1].x;
  const unitLabel = getTimeUnitLabel(timeUnit);

  const curveData = sampleCurve(activeCoeffs, minX, maxX, 220);

  const series: unknown[] = [
    {
      name: `${seriesName} (실제 데이터)`,
      type: "scatter",
      data: points.map((p) => ({
        value: [p.x, p.y],
        date: p.date,
        predicted: evaluatePolynomial(activeCoeffs, p.x),
      })),
      symbolSize: 8.5,
      itemStyle: {
        color: "#ffffff",
        borderColor: COLORS.indigo,
        borderWidth: 2.2,
      },
      z: 5,
    },
    {
      name: "근사 다항함수 f(x)",
      type: "line",
      data: curveData,
      showSymbol: false,
      smooth: false,
      lineStyle: { color: COLORS.indigo, width: 3 },
      itemStyle: { color: COLORS.indigo },
      markLine: nonNegativeMetric
        ? {
            silent: true,
            symbol: ["none", "none"],
            data: [
              {
                yAxis: 0,
                lineStyle: { color: "#94a3b8", type: "dashed", width: 1 },
                label: { formatter: "y = 0", position: "insideEndTop", fontSize: 10 },
              },
            ],
          }
        : undefined,
      z: 4,
    },
  ];

  // 잔차(실제값 - 근사값) 세그먼트 시각화
  if (showResiduals) {
    const residualCoords: Array<[number, number] | [null, null]> = [];
    for (const p of points) {
      const pred = evaluatePolynomial(activeCoeffs, p.x);
      residualCoords.push([p.x, p.y], [p.x, pred], [null, null]);
    }
    series.push({
      name: "잔차 (실제값 - 모델값)",
      type: "line",
      data: residualCoords,
      showSymbol: false,
      lineStyle: { color: COLORS.rose, width: 1.5, type: "dashed" },
      itemStyle: { color: COLORS.rose },
      silent: true,
      z: 3,
    });
  }

  if (comparisonPoints && comparisonCoeffs && comparisonName) {
    series.push(
      {
        name: `${comparisonName} (비교 데이터)`,
        type: "scatter",
        data: comparisonPoints.map((p) => ({ value: [p.x, p.y], date: p.date })),
        symbolSize: 7,
        itemStyle: {
          color: "#ffffff",
          borderColor: COLORS.teal,
          borderWidth: 2,
        },
        z: 4,
      },
      {
        name: `비교 함수 g(x)`,
        type: "line",
        data: sampleCurve(comparisonCoeffs, minX, maxX, 180),
        showSymbol: false,
        lineStyle: { color: COLORS.teal, width: 2.5, type: "dashed" },
        itemStyle: { color: COLORS.teal },
        z: 3,
      }
    );
  }

  return {
    animationDuration: 250,
    backgroundColor: "#ffffff",
    tooltip: {
      trigger: "item",
      formatter: (raw: unknown) => {
        const p = raw as {
          seriesName?: string;
          data?: { value?: [number, number]; date?: string; predicted?: number } | [number, number];
        };
        if (p.data && !Array.isArray(p.data) && p.data.value) {
          const [x, y] = p.data.value;
          const pred = p.data.predicted;
          const dateLine = p.data.date ? `<div>날짜: ${p.data.date}</div>` : "";
          const predLine =
            typeof pred === "number"
              ? `<div>근사값 f(x): <strong>${pred.toFixed(2)}</strong> (차이: ${(y - pred).toFixed(2)})</div>`
              : "";
          return `<div style="font-size:12px;line-height:1.5"><strong>${p.seriesName}</strong>${dateLine}<div>x = ${x.toFixed(2)}${unitLabel}, y = <strong>${y.toFixed(2)}</strong></div>${predLine}</div>`;
        }
        return "";
      },
    },
    legend: { top: 4, left: 8, right: 8, type: "scroll", textStyle: { color: COLORS.slate, fontSize: 12 } },
    grid: { left: 56, right: 24, top: 64, bottom: 52 },
    xAxis: {
      type: "value",
      min: minX,
      max: maxX,
      name: `경과 시간 x (${unitLabel}) — 분석 구간 외 외삽 제한`,
      nameLocation: "middle",
      nameGap: 30,
      nameTextStyle: { color: COLORS.slate, fontSize: 12 },
      splitLine: { lineStyle: { color: COLORS.grid } },
    },
    yAxis: {
      type: "value",
      name: unit || "y",
      nameGap: 14,
      nameTextStyle: { color: COLORS.slate, fontSize: 11, align: "left" },
      splitLine: { lineStyle: { color: COLORS.grid } },
    },
    series,
  };
}

/**
 * 5단계: 미분 탐구 실험실 차트 옵션 (탐구 A/B/C/D 지원)
 */
export function buildDerivativeChartOption(params: {
  mode: "avg" | "inst" | "deriv" | "maxrate";
  points: IndexedDataPoint[];
  coeffs: number[];
  derivativeCoeffs: number[];
  minX: number;
  maxX: number;
  timeUnit: TimeUnit;
  unit: string;
  // 탐구 A
  x1: number;
  x2: number;
  // 탐구 B
  x0: number;
  // 탐구 C & D
  showDerivativeCurve: boolean;
  criticalPoints: CriticalPointInfo[];
  revealCriticalMarkers: boolean;
}): EChartsCoreOption {
  const {
    mode,
    points,
    coeffs,
    derivativeCoeffs,
    minX,
    maxX,
    timeUnit,
    unit,
    x1,
    x2,
    x0,
    showDerivativeCurve,
    criticalPoints,
    revealCriticalMarkers,
  } = params;

  const unitLabel = getTimeUnitLabel(timeUnit);
  const fCurve = sampleCurve(coeffs, minX, maxX, 220);

  // 탐구 C / D: 상단 f(x), 하단 f'(x) 2단 그래프 (도함수 확인 후 또는 탐구 D에서 표시)
  if ((mode === "deriv" && showDerivativeCurve) || mode === "maxrate") {
    const dfCurve = sampleCurve(derivativeCoeffs, minX, maxX, 220);
    const critScatterF = revealCriticalMarkers
      ? criticalPoints.map((c) => ({
          value: [c.x, c.y],
          name:
            c.kind === "local_max"
              ? "극대"
              : c.kind === "local_min"
                ? "극소"
                : "정류점",
        }))
      : [];

    return {
      animationDuration: 220,
      backgroundColor: "#ffffff",
      tooltip: { trigger: "axis", axisPointer: { type: "cross" } },
      legend: { top: 4, left: 8, right: 8, type: "scroll", textStyle: { fontSize: 12, color: COLORS.slate } },
      axisPointer: { link: [{ xAxisIndex: "all" }] },
      grid: [
        { left: 58, right: 24, top: 64, height: "34%" },
        { left: 58, right: 24, top: "61%", height: "29%" },
      ],
      xAxis: [
        {
          type: "value",
          min: minX,
          max: maxX,
          gridIndex: 0,
          splitLine: { lineStyle: { color: COLORS.grid } },
        },
        {
          type: "value",
          min: minX,
          max: maxX,
          gridIndex: 1,
          name: `경과 시간 x (${unitLabel})`,
          nameLocation: "middle",
          nameGap: 26,
          splitLine: { lineStyle: { color: COLORS.grid } },
        },
      ],
      yAxis: [
        {
          type: "value",
          gridIndex: 0,
          name: `f(x) (${unit})`,
          nameGap: 14,
          nameTextStyle: { fontSize: 11, align: "left" },
          splitLine: { lineStyle: { color: COLORS.grid } },
        },
        {
          type: "value",
          gridIndex: 1,
          name: `f'(x) (${unit}/${unitLabel})`,
          nameGap: 14,
          nameTextStyle: { fontSize: 11, align: "left" },
          splitLine: { lineStyle: { color: COLORS.grid } },
        },
      ],
      series: [
        {
          name: "근사함수 f(x)",
          type: "line",
          xAxisIndex: 0,
          yAxisIndex: 0,
          data: fCurve,
          showSymbol: false,
          lineStyle: { color: COLORS.indigo, width: 2.8 },
          itemStyle: { color: COLORS.indigo },
        },
        ...(critScatterF.length > 0
          ? [
              {
                name: "극값 후보 (f'(x)=0)",
                type: "scatter",
                xAxisIndex: 0,
                yAxisIndex: 0,
                data: critScatterF,
                symbolSize: 11,
                itemStyle: { color: COLORS.rose },
                label: {
                  show: true,
                  formatter: (p: { data?: { name?: string; value?: [number, number] } }) =>
                    `${p.data?.name ?? ""} (${p.data?.value?.[0].toFixed(2)})`,
                  position: "top",
                  fontSize: 11,
                  color: COLORS.rose,
                },
              },
            ]
          : []),
        {
          name: "도함수 f'(x)",
          type: "line",
          xAxisIndex: 1,
          yAxisIndex: 1,
          data: dfCurve,
          showSymbol: false,
          lineStyle: { color: COLORS.teal, width: 2.6 },
          itemStyle: { color: COLORS.teal },
          markLine: {
            silent: true,
            symbol: ["none", "none"],
            data: [
              {
                yAxis: 0,
                lineStyle: { color: "#64748b", type: "dashed", width: 1.5 },
                label: { formatter: "f'(x) = 0", position: "insideEndTop", fontSize: 10 },
              },
            ],
          },
        },
      ],
    };
  }

  // 단일 그래프 (탐구 A: 할선 / 탐구 B: 접선 / 탐구 C: 도함수 미공개 상태)
  const series: unknown[] = [
    {
      name: "실제 데이터",
      type: "scatter",
      data: points.map((p) => [p.x, p.y]),
      symbolSize: 6.5,
      itemStyle: { color: "rgba(148, 163, 184, 0.55)" },
      z: 2,
    },
    {
      name: "근사함수 f(x)",
      type: "line",
      data: fCurve,
      showSymbol: false,
      lineStyle: { color: COLORS.indigo, width: 3 },
      itemStyle: { color: COLORS.indigo },
      z: 3,
    },
  ];

  if (mode === "avg") {
    const y1 = evaluatePolynomial(coeffs, x1);
    const y2 = evaluatePolynomial(coeffs, x2);
    // 할선 연장선
    const span = Math.max(0.5, maxX - minX);
    const slope = Math.abs(x2 - x1) > 1e-9 ? (y2 - y1) / (x2 - x1) : 0;
    const extLo = Math.max(minX, Math.min(x1, x2) - span * 0.08);
    const extHi = Math.min(maxX, Math.max(x1, x2) + span * 0.08);

    series.push(
      {
        name: "할선 (두 점을 잇는 직선)",
        type: "line",
        data: [
          [extLo, y1 + slope * (extLo - x1)],
          [extHi, y1 + slope * (extHi - x1)],
        ],
        showSymbol: false,
        lineStyle: { color: COLORS.teal, width: 2.5, type: "dashed" },
        itemStyle: { color: COLORS.teal },
        z: 4,
      },
      {
        name: "Δx, Δy 변화량",
        type: "line",
        data: [
          [x1, y1],
          [x2, y1],
          [x2, y2],
        ],
        showSymbol: false,
        lineStyle: { color: COLORS.amber, width: 1.5, type: "dotted" },
        silent: true,
        z: 3,
      },
      {
        name: "선택한 두 점",
        type: "scatter",
        data: [
          { value: [x1, y1], label: { show: true, formatter: `P(${x1.toFixed(1)}, ${y1.toFixed(1)})`, position: "top" } },
          { value: [x2, y2], label: { show: true, formatter: `Q(${x2.toFixed(1)}, ${y2.toFixed(1)})`, position: "top" } },
        ],
        symbolSize: 12,
        itemStyle: { color: COLORS.teal, borderColor: "#ffffff", borderWidth: 2 },
        z: 6,
      }
    );
  } else if (mode === "inst") {
    const y0 = evaluatePolynomial(coeffs, x0);
    const slope = evaluatePolynomial(derivativeCoeffs, x0);
    const span = Math.max(1, maxX - minX);
    const halfTangent = span * 0.22;
    const tLo = Math.max(minX, x0 - halfTangent);
    const tHi = Math.min(maxX, x0 + halfTangent);

    series.push(
      {
        name: "접선",
        type: "line",
        data: [
          [tLo, y0 + slope * (tLo - x0)],
          [tHi, y0 + slope * (tHi - x0)],
        ],
        showSymbol: false,
        lineStyle: { color: COLORS.rose, width: 2.6 },
        itemStyle: { color: COLORS.rose },
        z: 5,
      },
      {
        name: "접점",
        type: "scatter",
        data: [
          {
            value: [x0, y0],
            label: {
              show: true,
              formatter: `(${x0.toFixed(1)}, ${y0.toFixed(1)})`,
              position: "top",
              color: COLORS.rose,
              fontWeight: 600,
            },
          },
        ],
        symbolSize: 12,
        itemStyle: { color: COLORS.rose, borderColor: "#ffffff", borderWidth: 2 },
        z: 6,
      }
    );
  }

  return {
    animationDuration: 180,
    backgroundColor: "#ffffff",
    tooltip: { trigger: "axis", axisPointer: { type: "cross" } },
    legend: { top: 4, left: 8, right: 8, type: "scroll", textStyle: { fontSize: 12, color: COLORS.slate } },
    grid: { left: 58, right: 24, top: 64, bottom: 50 },
    xAxis: {
      type: "value",
      min: minX,
      max: maxX,
      name: `경과 시간 x (${unitLabel})`,
      nameLocation: "middle",
      nameGap: 28,
      splitLine: { lineStyle: { color: COLORS.grid } },
    },
    yAxis: {
      type: "value",
      name: unit || "y",
      nameGap: 14,
      nameTextStyle: { fontSize: 11, align: "left" },
      splitLine: { lineStyle: { color: COLORS.grid } },
    },
    series,
  };
}

/**
 * 6단계: 정적분 탐구 실험실 차트 옵션 (단일 구간 / 두 기간 비교 / 두 함수 사이의 넓이)
 */
export function buildIntegralChartOption(params: {
  coeffs: number[];
  minX: number;
  maxX: number;
  a: number;
  b: number;
  timeUnit: TimeUnit;
  unit: string;
  comparePeriod?: { enabled: boolean; a2: number; b2: number };
  betweenCurves?: {
    enabled: boolean;
    gCoeffs: number[];
    gName: string;
    analysis: AreaBetweenCurvesAnalysis | null;
  };
  fName: string;
}): EChartsCoreOption {
  const {
    coeffs,
    minX,
    maxX,
    a,
    b,
    timeUnit,
    unit,
    comparePeriod,
    betweenCurves,
    fName,
  } = params;

  const unitLabel = getTimeUnitLabel(timeUnit);
  const fullCurve = sampleCurve(coeffs, minX, maxX, 220);

  const lo = Math.min(a, b);
  const hi = Math.max(a, b);

  // 두 함수 사이의 넓이 모드
  if (betweenCurves?.enabled && betweenCurves.gCoeffs.length > 0) {
    const gFull = sampleCurve(betweenCurves.gCoeffs, minX, maxX, 220);
    const shadeSteps = 140;
    const upperBoundSeries: Array<[number, number]> = [];
    const lowerBoundSeries: Array<[number, number]> = [];

    for (let i = 0; i <= shadeSteps; i++) {
      const x = lo + ((hi - lo) * i) / shadeSteps;
      const yf = evaluatePolynomial(coeffs, x);
      const yg = evaluatePolynomial(betweenCurves.gCoeffs, x);
      upperBoundSeries.push([x, Math.max(yf, yg)]);
      lowerBoundSeries.push([x, Math.min(yf, yg)]);
    }

    const intersections = betweenCurves.analysis?.intersections ?? [];

    return {
      animationDuration: 220,
      backgroundColor: "#ffffff",
      tooltip: { trigger: "axis", axisPointer: { type: "cross" } },
      legend: { top: 4, left: 8, right: 8, type: "scroll", textStyle: { fontSize: 12, color: COLORS.slate } },
      grid: { left: 58, right: 24, top: 64, bottom: 52 },
      xAxis: {
        type: "value",
        min: minX,
        max: maxX,
        name: `경과 시간 x (${unitLabel})`,
        nameLocation: "middle",
        nameGap: 28,
        splitLine: { lineStyle: { color: COLORS.grid } },
      },
      yAxis: {
        type: "value",
        name: unit || "y",
        nameGap: 14,
        nameTextStyle: { fontSize: 11, align: "left" },
        splitLine: { lineStyle: { color: COLORS.grid } },
      },
      series: [
        {
          name: `f(x) — ${fName}`,
          type: "line",
          data: fullCurve,
          showSymbol: false,
          lineStyle: { color: COLORS.indigo, width: 3 },
          itemStyle: { color: COLORS.indigo },
          z: 5,
        },
        {
          name: `g(x) — ${betweenCurves.gName}`,
          type: "line",
          data: gFull,
          showSymbol: false,
          lineStyle: { color: COLORS.teal, width: 2.8, type: "dashed" },
          itemStyle: { color: COLORS.teal },
          z: 5,
        },
        // 두 함수 사이 영역을 시각적 폴리곤으로 채우기 위해 custom 시리즈 사용
        {
          name: "두 함수 사이의 넓이",
          type: "custom",
          silent: true,
          z: 2,
          renderItem: (_params: unknown, api: { coord: (val: [number, number]) => [number, number] }) => {
            if (upperBoundSeries.length < 2) return null;
            const pts: Array<[number, number]> = [
              ...upperBoundSeries.map((pt) => api.coord(pt)),
              ...[...lowerBoundSeries].reverse().map((pt) => api.coord(pt)),
            ];
            return {
              type: "polygon",
              shape: { points: pts },
              style: {
                fill: "rgba(13, 148, 136, 0.22)",
                stroke: "rgba(13, 148, 136, 0.45)",
                lineWidth: 1,
              },
            };
          },
          data: [0],
        },
        ...(intersections.length > 0
          ? [
              {
                name: "교점 (구간 분할 기준)",
                type: "scatter",
                data: intersections.map((pt) => ({
                  value: [pt.x, pt.y],
                  label: {
                    show: true,
                    formatter: `교점 (${pt.x.toFixed(2)}, ${pt.y.toFixed(1)})`,
                    position: "top",
                    color: COLORS.rose,
                    fontSize: 11,
                  },
                })),
                symbolSize: 11,
                itemStyle: { color: COLORS.rose, borderColor: "#fff", borderWidth: 2 },
                z: 7,
              },
            ]
          : []),
      ],
    };
  }

  // 단일 함수 정적분: 양수 영역(청록)과 음수 영역(장미색)을 분리 음영 표시
  const posShade: Array<[number, number]> = [];
  const negShade: Array<[number, number]> = [];
  const steps = 140;
  for (let i = 0; i <= steps; i++) {
    const x = lo + ((hi - lo) * i) / steps;
    const y = evaluatePolynomial(coeffs, x);
    posShade.push([x, y >= 0 ? y : 0]);
    negShade.push([x, y < 0 ? y : 0]);
  }

  const series: unknown[] = [
    {
      name: "근사함수 f(x)",
      type: "line",
      data: fullCurve,
      showSymbol: false,
      lineStyle: { color: COLORS.indigo, width: 3 },
      itemStyle: { color: COLORS.indigo },
      markLine: {
        silent: true,
        symbol: ["none", "none"],
        data: [
          { yAxis: 0, lineStyle: { color: "#64748b", width: 1.2 } },
          {
            xAxis: lo,
            lineStyle: { color: COLORS.teal, type: "dashed", width: 1.5 },
            label: { formatter: `a = ${lo.toFixed(1)}`, position: "insideEndTop" },
          },
          {
            xAxis: hi,
            lineStyle: { color: COLORS.teal, type: "dashed", width: 1.5 },
            label: { formatter: `b = ${hi.toFixed(1)}`, position: "insideEndTop" },
          },
        ],
      },
      z: 5,
    },
    {
      name: "양(+)의 정적분 영역",
      type: "line",
      data: posShade,
      showSymbol: false,
      lineStyle: { width: 0 },
      areaStyle: { color: COLORS.tealSoft },
      itemStyle: { color: COLORS.teal },
      silent: true,
      z: 2,
    },
  ];

  const hasNeg = negShade.some((pt) => pt[1] < -1e-6);
  if (hasNeg) {
    series.push({
      name: "음(-)의 정적분 영역",
      type: "line",
      data: negShade,
      showSymbol: false,
      lineStyle: { width: 0 },
      areaStyle: { color: COLORS.roseSoft },
      itemStyle: { color: COLORS.rose },
      silent: true,
      z: 2,
    });
  }

  if (comparePeriod?.enabled) {
    const lo2 = Math.min(comparePeriod.a2, comparePeriod.b2);
    const hi2 = Math.max(comparePeriod.a2, comparePeriod.b2);
    const period2Shade = sampleCurve(coeffs, lo2, hi2, 100);
    series.push({
      name: `비교 기간 [${lo2.toFixed(1)}, ${hi2.toFixed(1)}]`,
      type: "line",
      data: period2Shade,
      showSymbol: false,
      lineStyle: { color: COLORS.amber, width: 2, type: "dotted" },
      areaStyle: { color: "rgba(217, 119, 6, 0.16)" },
      itemStyle: { color: COLORS.amber },
      silent: true,
      z: 3,
    });
  }

  return {
    animationDuration: 200,
    backgroundColor: "#ffffff",
    tooltip: { trigger: "axis", axisPointer: { type: "cross" } },
    legend: { top: 4, left: 8, right: 8, type: "scroll", textStyle: { fontSize: 12, color: COLORS.slate } },
    grid: { left: 58, right: 24, top: 64, bottom: 52 },
    xAxis: {
      type: "value",
      min: minX,
      max: maxX,
      name: `경과 시간 x (${unitLabel})`,
      nameLocation: "middle",
      nameGap: 28,
      splitLine: { lineStyle: { color: COLORS.grid } },
    },
    yAxis: {
      type: "value",
      name: unit || "y",
      nameGap: 14,
      nameTextStyle: { fontSize: 11, align: "left" },
      splitLine: { lineStyle: { color: COLORS.grid } },
    },
    series,
  };
}
