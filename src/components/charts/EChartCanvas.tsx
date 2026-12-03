"use client";

import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
} from "react";
import * as echarts from "echarts";
import type { ECharts, EChartsCoreOption } from "echarts";
import { cn } from "@/lib/utils";

export interface EChartCanvasHandle {
  exportPng: (pixelRatio?: number) => string | null;
  resetZoom: () => void;
  getInstance: () => ECharts | null;
}

interface EChartCanvasProps {
  option: EChartsCoreOption;
  className?: string;
  height?: number | string;
  /** X축 구간 브러시(드래그) 선택 완료 시 호출 */
  onBrushRangeSelect?: (range: [number, number]) => void;
  /** 데이터 점 클릭 시 호출 */
  onPointClick?: (params: {
    seriesName?: string;
    dataIndex: number;
    value: unknown;
  }) => void;
  ariaLabel?: string;
}

export const EChartCanvas = forwardRef<EChartCanvasHandle, EChartCanvasProps>(
  function EChartCanvas(
    {
      option,
      className,
      height = 500,
      onBrushRangeSelect,
      onPointClick,
      ariaLabel = "인터랙티브 수학 데이터 그래프",
    },
    ref
  ) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const chartRef = useRef<ECharts | null>(null);
    const onBrushRef = useRef(onBrushRangeSelect);
    const onClickRef = useRef(onPointClick);

    useEffect(() => {
      onBrushRef.current = onBrushRangeSelect;
      onClickRef.current = onPointClick;
    }, [onBrushRangeSelect, onPointClick]);

    useImperativeHandle(ref, () => ({
      exportPng(pixelRatio = 2) {
        if (!chartRef.current) return null;
        try {
          return chartRef.current.getDataURL({
            type: "png",
            pixelRatio,
            backgroundColor: "#ffffff",
            excludeComponents: ["toolbox", "dataZoom"],
          });
        } catch {
          return null;
        }
      },
      resetZoom() {
        if (!chartRef.current) return;
        chartRef.current.dispatchAction({
          type: "dataZoom",
          start: 0,
          end: 100,
        });
      },
      getInstance() {
        return chartRef.current;
      },
    }));

    useEffect(() => {
      const el = containerRef.current;
      if (!el) return;

      const chart = echarts.init(el, undefined, { renderer: "canvas" });
      chartRef.current = chart;

      const handleClick = (params: unknown) => {
        const p = params as {
          seriesName?: string;
          dataIndex?: number;
          value?: unknown;
        };
        if (typeof p.dataIndex === "number" && onClickRef.current) {
          onClickRef.current({
            seriesName: p.seriesName,
            dataIndex: p.dataIndex,
            value: p.value,
          });
        }
      };

      const handleBrushEnd = (params: unknown) => {
        const p = params as {
          areas?: Array<{ coordRange?: [number, number] | number[] }>;
        };
        const area = p.areas?.[0];
        if (
          area?.coordRange &&
          Array.isArray(area.coordRange) &&
          area.coordRange.length === 2 &&
          typeof area.coordRange[0] === "number" &&
          typeof area.coordRange[1] === "number" &&
          onBrushRef.current
        ) {
          const [s, e] = area.coordRange;
          onBrushRef.current(s <= e ? [s, e] : [e, s]);
        }
      };

      chart.on("click", handleClick);
      chart.on("brushEnd", handleBrushEnd);

      const resizeObserver = new ResizeObserver(() => {
        chart.resize();
      });
      resizeObserver.observe(el);

      return () => {
        resizeObserver.disconnect();
        chart.off("click", handleClick);
        chart.off("brushEnd", handleBrushEnd);
        chart.dispose();
        chartRef.current = null;
      };
    }, []);

    useEffect(() => {
      if (!chartRef.current) return;
      chartRef.current.setOption(option, { notMerge: true, lazyUpdate: false });
      // 드래그 구간 선택이 활성화된 경우 별도 툴박스 클릭 없이 바로 X축 브러시 커서 활성화
      const hasBrush = Boolean((option as { brush?: unknown }).brush);
      try {
        chartRef.current.dispatchAction({
          type: "takeGlobalCursor",
          key: "brush",
          brushOption: hasBrush
            ? { brushType: "lineX", brushMode: "single" }
            : { brushType: false },
        });
      } catch {
        // brush 컴포넌트가 없는 차트 옵션에서는 무시
      }
    }, [option]);

    return (
      <div
        ref={containerRef}
        role="img"
        aria-label={ariaLabel}
        className={cn("w-full select-none", className)}
        style={{ height: typeof height === "number" ? `${height}px` : height }}
      />
    );
  }
);
