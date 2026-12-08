"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  BookOpen,
  Check,
  FileJson,
  FolderOpen,
  GraduationCap,
  Home,
  Plus,
  Save,
} from "lucide-react";
import {
  createEmptyProject,
  exportProjectToJsonString,
  getActiveProjectId,
  loadProjectById,
  saveProject,
  validateProjectJson,
} from "@/lib/storage/projectStorage";
import { getSampleDatasetById } from "@/lib/data/sampleDatasets";
import { buildIndexedPoints } from "@/lib/data/timeAxis";
import {
  computeFitMetrics,
  fitPolynomialRegression,
} from "@/lib/math/regression";
import {
  analyzeAreaBetweenCurves,
  analyzeDefiniteIntegral,
  analyzePolynomialOnInterval,
} from "@/lib/math/calculus";
import type { InquiryProject, StepId } from "@/lib/data/types";
import { Step1Topic } from "./Step1Topic";
import { Step2Collect, type CollectorTabId } from "./Step2Collect";
import { Step3Visualize } from "./Step3Visualize";
import { Step4Modeling } from "./Step4Modeling";
import { Step5DerivativeLab } from "./Step5DerivativeLab";
import { Step6IntegralLab } from "./Step6IntegralLab";
import { Step7Summary } from "./Step7Summary";
import { Step8Report } from "./Step8Report";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/form-elements";

const STEPS: Array<{ id: StepId; short: string; label: string }> = [
  { id: "topic", short: "1", label: "탐구 주제 선정" },
  { id: "collect", short: "2", label: "실제 데이터 수집" },
  { id: "visualize", short: "3", label: "데이터 시각화" },
  { id: "modeling", short: "4", label: "다항함수 모델링" },
  { id: "derivative", short: "5", label: "미분 탐구" },
  { id: "integral", short: "6", label: "적분 탐구" },
  { id: "summary", short: "7", label: "탐구 결과 정리" },
  { id: "report", short: "8", label: "보고서 내보내기" },
];

const subscribeNoop = () => () => {};

function resolveInitialProjectFromQuery(
  searchParams: ReturnType<typeof useSearchParams>
): InquiryProject {
  const mode = searchParams.get("mode");
  const sampleId = searchParams.get("sample");
  const projectId = searchParams.get("project");
  const presetKeyword = searchParams.get("keyword");
  const presetField = searchParams.get("field");
  const sourceParam = searchParams.get("source");

  if (sampleId) {
    const sample = getSampleDatasetById(sampleId);
    if (sample) {
      const fresh = createEmptyProject({
        title: sample.title,
        careerField: sample.careerField,
        mainKeyword: sample.suggestedKeyword,
        researchQuestions:
          sample.suggestedQuestions.length > 0
            ? sample.suggestedQuestions
            : [""],
      });
      fresh.currentStep = "visualize";
      fresh.dataset = {
        source: {
          type: "sample",
          isSample: true,
          sourceLabel: "학습용 가상 데이터 (MDLAB 기본 제공)",
          description: sample.summary,
          collectedAt: new Date().toISOString(),
          allowCsvExport: true,
        },
        series: sample.series,
        primarySeriesId: sample.series[0]?.id ?? null,
        comparisonSeriesId: sample.series[1]?.id ?? null,
        newsArticles: sample.sampleNews,
        newsSearchQuery: sample.suggestedKeyword,
        newsTotalReported: null,
      };
      fresh.visualization.timeUnit = sample.recommendedTimeUnit;
      fresh.modeling.degree = sample.recommendedDegree;
      const pts = buildIndexedPoints(
        sample.series[0].points,
        sample.recommendedTimeUnit
      ).indexed;
      if (pts.length >= 2) {
        const minX = pts[0].x;
        const maxX = pts[pts.length - 1].x;
        fresh.derivativeLab.avgRate.x1 = minX;
        fresh.derivativeLab.avgRate.x2 = Number(((minX + maxX) / 2).toFixed(1));
        fresh.derivativeLab.instRate.x0 = Number(((minX + maxX) / 2).toFixed(1));
        fresh.integralLab.a = minX;
        fresh.integralLab.b = maxX;
        fresh.integralLab.comparePeriod.a2 = Number(
          ((minX + maxX) / 2).toFixed(1)
        );
        fresh.integralLab.comparePeriod.b2 = maxX;
      }
      saveProject(fresh);
      return fresh;
    }
  }

  if (mode === "new") {
    const fresh = createEmptyProject({
      careerField: presetField || "의학·보건",
      mainKeyword: presetKeyword || "",
      title: presetKeyword ? `${presetKeyword} 변화의 수학적 모델링 탐구` : "",
    });
    if (
      sourceParam === "worldbank" ||
      sourceParam === "naver" ||
      sourceParam === "upload"
    ) {
      fresh.currentStep = "collect";
    }
    saveProject(fresh);
    return fresh;
  }

  if (projectId) {
    const loaded = loadProjectById(projectId);
    if (loaded) return loaded;
  }

  const activeId = getActiveProjectId();
  if (activeId) {
    const loaded = loadProjectById(activeId);
    if (loaded) return loaded;
  }

  return createEmptyProject();
}

export function WorkspaceShell() {
  const searchParams = useSearchParams();
  const isClient = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false
  );

  if (!isClient) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-600">
        MDLAB 탐구 실험실을 준비하는 중입니다...
      </div>
    );
  }

  const queryKey = searchParams.toString();
  return <WorkspaceShellInner key={queryKey} searchParams={searchParams} />;
}

function WorkspaceShellInner({
  searchParams,
}: {
  searchParams: ReturnType<typeof useSearchParams>;
}) {
  const [project, setProject] = useState<InquiryProject>(() =>
    resolveInitialProjectFromQuery(searchParams)
  );
  const [saveNotice, setSaveNotice] = useState<string>("로컬 자동 저장 활성화");
  const importInputRef = useRef<HTMLInputElement | null>(null);

  // 변경 시 디바운스 자동 저장
  useEffect(() => {
    const timer = setTimeout(() => {
      const res = saveProject(project);
      if (res.ok) {
        const now = new Date();
        setSaveNotice(
          `자동 저장됨 (${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}:${String(now.getSeconds()).padStart(2, "0")})`
        );
      } else {
        setSaveNotice(res.error ?? "저장 오류");
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [project]);

  const handleUpdate = useCallback(
    (updater: (prev: InquiryProject) => InquiryProject) => {
      setProject((prev) => updater(prev));
    },
    []
  );

  const handleCaptureSnapshot = useCallback(
    (
      key: "rawChart" | "modelChart" | "derivativeChart" | "integralChart",
      dataUrl: string
    ) => {
      setProject((prev) => ({
        ...prev,
        report: {
          ...prev.report,
          chartSnapshots: {
            ...prev.report.chartSnapshots,
            [key]: dataUrl,
          },
        },
      }));
    },
    []
  );

  // 파생 수학 계산 (주 계열, 구간 인덱싱, 다항회귀, 미분, 정적분)
  const primarySeries = useMemo(
    () =>
      project.dataset.series.find(
        (s) => s.id === project.dataset.primarySeriesId
      ) ??
      project.dataset.series[0] ??
      null,
    [project.dataset.series, project.dataset.primarySeriesId]
  );

  const comparisonSeries = useMemo(
    () =>
      project.dataset.series.find(
        (s) =>
          s.id === project.dataset.comparisonSeriesId &&
          s.id !== primarySeries?.id
      ) ?? null,
    [project.dataset.series, project.dataset.comparisonSeriesId, primarySeries]
  );

  const indexedPoints = useMemo(() => {
    if (!primarySeries) return [];
    return buildIndexedPoints(
      primarySeries.points,
      project.visualization.timeUnit,
      project.visualization.rangeStartDate,
      project.visualization.rangeEndDate
    ).indexed;
  }, [
    primarySeries,
    project.visualization.timeUnit,
    project.visualization.rangeStartDate,
    project.visualization.rangeEndDate,
  ]);

  const comparisonPoints = useMemo(() => {
    if (!comparisonSeries) return [];
    return buildIndexedPoints(
      comparisonSeries.points,
      project.visualization.timeUnit,
      project.visualization.rangeStartDate,
      project.visualization.rangeEndDate
    ).indexed;
  }, [
    comparisonSeries,
    project.visualization.timeUnit,
    project.visualization.rangeStartDate,
    project.visualization.rangeEndDate,
  ]);

  const regression = useMemo(() => {
    if (indexedPoints.length < 2) return null;
    return fitPolynomialRegression(
      indexedPoints.map((p) => ({ x: p.x, y: p.y, label: p.date })),
      project.modeling.degree,
      {
        displayDecimals: project.modeling.displayDecimals,
        nonNegativeMetric: primarySeries?.nonNegative ?? true,
      }
    );
  }, [
    indexedPoints,
    project.modeling.degree,
    project.modeling.displayDecimals,
    primarySeries?.nonNegative,
  ]);

  const activeCoeffs = useMemo(() => {
    if (project.modeling.manualMode && project.modeling.manualCoeffs.length > 0) {
      return project.modeling.manualCoeffs;
    }
    if (regression && regression.ok) {
      return project.modeling.calculationMode === "exact"
        ? regression.exactCoeffs
        : regression.displayCoeffs;
    }
    return [];
  }, [
    project.modeling.manualMode,
    project.modeling.manualCoeffs,
    project.modeling.calculationMode,
    regression,
  ]);

  const comparisonCoeffs = useMemo(() => {
    if (!comparisonSeries || comparisonPoints.length < 2) return null;
    const fit = fitPolynomialRegression(
      comparisonPoints.map((p) => ({ x: p.x, y: p.y, label: p.date })),
      project.modeling.comparisonDegree,
      {
        displayDecimals: project.modeling.displayDecimals,
        nonNegativeMetric: comparisonSeries.nonNegative,
      }
    );
    if (!fit.ok) return null;
    return project.modeling.calculationMode === "exact"
      ? fit.exactCoeffs
      : fit.displayCoeffs;
  }, [
    comparisonSeries,
    comparisonPoints,
    project.modeling.comparisonDegree,
    project.modeling.displayDecimals,
    project.modeling.calculationMode,
  ]);

  const activeMetrics = useMemo(() => {
    if (indexedPoints.length < 2 || activeCoeffs.length === 0) return null;
    return computeFitMetrics(indexedPoints, activeCoeffs, activeCoeffs.length - 1);
  }, [indexedPoints, activeCoeffs]);

  const calculus = useMemo(() => {
    if (indexedPoints.length < 2 || activeCoeffs.length === 0) return null;
    return analyzePolynomialOnInterval(
      activeCoeffs,
      indexedPoints[0].x,
      indexedPoints[indexedPoints.length - 1].x
    );
  }, [indexedPoints, activeCoeffs]);

  const integralAnalysis = useMemo(() => {
    if (indexedPoints.length < 2 || activeCoeffs.length === 0) return null;
    return analyzeDefiniteIntegral(
      activeCoeffs,
      project.integralLab.a,
      project.integralLab.b
    );
  }, [indexedPoints, activeCoeffs, project.integralLab.a, project.integralLab.b]);

  const areaBetween = useMemo(() => {
    if (
      indexedPoints.length < 2 ||
      activeCoeffs.length === 0 ||
      !comparisonCoeffs
    ) {
      return null;
    }
    return analyzeAreaBetweenCurves(
      activeCoeffs,
      comparisonCoeffs,
      project.integralLab.a,
      project.integralLab.b
    );
  }, [
    indexedPoints,
    activeCoeffs,
    comparisonCoeffs,
    project.integralLab.a,
    project.integralLab.b,
  ]);

  const goToStep = (step: StepId) => {
    setProject((prev) => {
      const next = { ...prev, currentStep: step };
      // 미분/적분 단계 최초 진입 시 구간이 0~1 기본값이라면 실제 데이터 구간으로 편의 초기화
      if (
        (step === "derivative" || step === "integral") &&
        indexedPoints.length >= 2
      ) {
        const minX = indexedPoints[0].x;
        const maxX = indexedPoints[indexedPoints.length - 1].x;
        if (
          next.integralLab.b <= minX ||
          next.integralLab.b > maxX ||
          (next.integralLab.a === 0 && next.integralLab.b === 1 && maxX > 1)
        ) {
          next.integralLab = {
            ...next.integralLab,
            a: minX,
            b: maxX,
            comparePeriod: {
              ...next.integralLab.comparePeriod,
              a2: Number(((minX + maxX) / 2).toFixed(1)),
              b2: maxX,
            },
          };
        }
        if (
          next.derivativeLab.avgRate.x2 > maxX ||
          (next.derivativeLab.avgRate.x1 === 0 &&
            next.derivativeLab.avgRate.x2 === 1 &&
            maxX > 2)
        ) {
          next.derivativeLab = {
            ...next.derivativeLab,
            avgRate: {
              ...next.derivativeLab.avgRate,
              x1: minX,
              x2: Number(((minX + maxX) / 2).toFixed(1)),
            },
            instRate: {
              ...next.derivativeLab.instRate,
              x0: Number(((minX + maxX) / 2).toFixed(1)),
            },
          };
        }
      }
      return next;
    });
  };

  const handleImportProjectFile = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const validated = validateProjectJson(parsed);
      if (!validated.ok) {
        alert(validated.error);
        return;
      }
      setProject(validated.project);
      saveProject(validated.project);
    } catch {
      alert("탐구 프로젝트 JSON 파일을 읽지 못했습니다.");
    }
  };

  const handleExportProjectFile = () => {
    const json = exportProjectToJsonString(project);
    const blob = new Blob([json], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `mdlab-${project.topic.mainKeyword || "project"}.mdlab.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const sourceParam = searchParams.get("source");
  const initialCollectorTab: CollectorTabId | undefined =
    sourceParam === "worldbank" ||
    sourceParam === "naver" ||
    sourceParam === "upload" ||
    sourceParam === "news"
      ? sourceParam
      : undefined;

  const hasData = indexedPoints.length >= 2;
  const hasModel = activeCoeffs.length > 0;

  return (
    <div className="flex min-h-screen flex-col bg-[#f8fbfd] text-[#131b2e]">
      {/* 상단 고정 헤더 (Stitch 에어리 반투명 바 · 인쇄 시 숨김) */}
      <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-[#d5e2ec]/70 bg-white/85 px-4 backdrop-blur-md md:px-6">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/"
            className="flex items-center gap-2 font-bold tracking-tight text-[#131b2e] transition-colors hover:text-[#006194]"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-[#007bb9] to-[#006b5f] font-mono text-xs font-semibold text-white shadow-xs">
              ∫dx
            </span>
            <span className="text-base">MDLAB</span>
          </Link>
          <span className="hidden text-[#bfd0de] sm:inline">/</span>
          <span className="hidden truncate text-sm font-medium text-[#3f4850] sm:inline max-w-[280px]">
            {project.topic.title || project.topic.mainKeyword || "새 모델링 탐구"}
          </span>
          {project.dataset.source?.isSample && (
            <Badge variant="amber" className="hidden md:inline-flex">
              학습용 가상 데이터
            </Badge>
          )}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <span className="hidden items-center gap-1.5 rounded-full bg-[#71f8e4]/35 px-2.5 py-1 text-xs font-medium text-[#005048] xl:inline-flex">
            <span className="h-1.5 w-1.5 rounded-full bg-[#006b5f]" />
            <Save className="h-3 w-3 text-[#006b5f]" />
            {saveNotice}
          </span>

          <input
            ref={importInputRef}
            type="file"
            accept=".json,.mdlab.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleImportProjectFile(f);
            }}
          />
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => importInputRef.current?.click()}
            title="저장된 .mdlab.json 프로젝트 불러오기"
          >
            <FolderOpen className="h-4 w-4" />
            <span className="hidden md:inline">불러오기</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleExportProjectFile}
            title="현재 탐구를 .mdlab.json 파일로 저장"
          >
            <FileJson className="h-4 w-4" />
            <span className="hidden md:inline">파일 백업</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-[#006194] hover:bg-[#cce5ff]/40"
            onClick={() => {
              const fresh = createEmptyProject();
              setProject(fresh);
              saveProject(fresh);
            }}
          >
            <Plus className="h-4 w-4" />
            <span className="hidden sm:inline">새 탐구</span>
          </Button>
          <Button asChild variant="outline" size="sm" className="rounded-full bg-[#f4f8fc]/90">
            <Link href="/teacher">
              <GraduationCap className="h-4 w-4 text-[#006194]" />
              <span className="hidden sm:inline">활용 가이드</span>
            </Link>
          </Button>
        </div>
      </header>

      {/* 모바일·태블릿용 가로 단계 바 */}
      <nav
        aria-label="탐구 단계 이동 (모바일)"
        className="no-print flex gap-1.5 overflow-x-auto border-b border-[#d5e2ec]/70 bg-white/90 px-3 py-2 lg:hidden"
      >
        {STEPS.map((st) => {
          const active = project.currentStep === st.id;
          const locked =
            (["visualize", "modeling"].includes(st.id) && !hasData) ||
            (["derivative", "integral"].includes(st.id) && !hasModel);
          return (
            <button
              key={st.id}
              type="button"
              disabled={locked}
              onClick={() => goToStep(st.id)}
              className={`shrink-0 rounded-full border px-3 py-1 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-40 ${
                active
                  ? "border-[#006194] bg-[#006194] text-white"
                  : "border-[#d5e2ec] bg-[#f4f8fc] text-[#3f4850]"
              }`}
            >
              {st.short}. {st.label}
            </button>
          );
        })}
      </nav>

      {/* 본문 2단(좌측 8단계 네비게이션 + 우측 단계별 캔버스/분석 영역) */}
      <div className="ambient-daylight-wash flex flex-1">
        {/* 데스크톱 좌측 탐구 단계 사이드바 */}
        <aside
          aria-label="탐구 단계 목록"
          className="no-print hidden w-56 shrink-0 flex-col justify-between border-r border-[#d5e2ec]/70 bg-white/90 px-3 py-4 backdrop-blur-xs lg:sticky lg:top-14 lg:flex lg:h-[calc(100vh-56px)] lg:overflow-y-auto"
        >
          <div className="space-y-1">
            <div className="px-3 pb-2 pt-1 text-[11px] font-semibold uppercase tracking-wider text-[#6f7e8c]">
              탐구 단계
            </div>
            {STEPS.map((st) => {
              const active = project.currentStep === st.id;
              const locked =
                (["visualize", "modeling"].includes(st.id) && !hasData) ||
                (["derivative", "integral"].includes(st.id) && !hasModel);
              const done =
                (st.id === "topic" && Boolean(project.topic.title || project.topic.mainKeyword)) ||
                (st.id === "collect" && hasData) ||
                (st.id === "visualize" && hasData && project.currentStep !== "collect") ||
                (st.id === "modeling" && hasModel) ||
                (st.id === "derivative" &&
                  (project.derivativeLab.derivativeExpr.verified === true ||
                    project.derivativeLab.avgRate.verified === true)) ||
                (st.id === "integral" && project.integralLab.verified === true) ||
                (st.id === "summary" && Boolean(project.summary.conclusion.trim()));

              return (
                <button
                  key={st.id}
                  type="button"
                  disabled={locked}
                  onClick={() => goToStep(st.id)}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-45 ${
                    active
                      ? "bg-[#cce5ff]/65 text-[#004b73] font-semibold"
                      : "text-[#3f4850] hover:bg-[#f1f6fb]"
                  }`}
                >
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                      active
                        ? "bg-[#006194] text-white"
                        : done
                          ? "bg-[#71f8e4]/75 text-[#005048]"
                          : "bg-[#eaf1f8] text-[#5c6c7a]"
                    }`}
                  >
                    {done && !active ? <Check className="h-3 w-3" /> : st.short}
                  </span>
                  <span className="truncate">{st.label}</span>
                </button>
              );
            })}
          </div>

          <div className="space-y-3 border-t border-[#e2ebf2] px-2 pt-4 text-[11px] text-[#637280]">
            <p className="leading-relaxed">
              작업 내용은 브라우저에 자동 저장됩니다. 안전한 보관을 위해 상단 &lsquo;파일 백업&rsquo;을 권장합니다.
            </p>
            <div className="flex items-center justify-between pt-0.5">
              <Link
                href="/"
                className="inline-flex items-center gap-1 font-medium text-[#3f4850] transition-colors hover:text-[#006194]"
              >
                <Home className="h-3.5 w-3.5" />
                메인으로
              </Link>
              <Link
                href="/teacher#example-report"
                className="inline-flex items-center gap-1 font-medium text-[#006194] hover:underline"
              >
                <BookOpen className="h-3.5 w-3.5" />
                예시 보고서
              </Link>
            </div>
          </div>
        </aside>

        {/* 단계별 메인 컨텐츠 */}
        <main className="min-w-0 flex-1">
          {project.currentStep === "topic" && (
            <Step1Topic
              project={project}
              onUpdate={handleUpdate}
              onNext={() => goToStep("collect")}
            />
          )}
          {project.currentStep === "collect" && (
            <Step2Collect
              project={project}
              initialTab={initialCollectorTab}
              onUpdate={handleUpdate}
              onNext={() => goToStep("visualize")}
            />
          )}
          {project.currentStep === "visualize" && (
            <Step3Visualize
              project={project}
              onUpdate={handleUpdate}
              onCaptureSnapshot={handleCaptureSnapshot}
              onNext={() => goToStep("modeling")}
            />
          )}
          {project.currentStep === "modeling" && (
            <Step4Modeling
              project={project}
              primarySeries={primarySeries}
              comparisonSeries={comparisonSeries}
              indexedPoints={indexedPoints}
              comparisonPoints={comparisonPoints}
              regression={regression}
              activeCoeffs={activeCoeffs}
              comparisonCoeffs={comparisonCoeffs}
              onUpdate={handleUpdate}
              onCaptureSnapshot={handleCaptureSnapshot}
              onNext={() => goToStep("derivative")}
            />
          )}
          {project.currentStep === "derivative" && (
            <Step5DerivativeLab
              project={project}
              primarySeries={primarySeries}
              indexedPoints={indexedPoints}
              activeCoeffs={activeCoeffs}
              calculus={calculus}
              onUpdate={handleUpdate}
              onCaptureSnapshot={handleCaptureSnapshot}
              onNext={() => goToStep("integral")}
            />
          )}
          {project.currentStep === "integral" && (
            <Step6IntegralLab
              project={project}
              primarySeries={primarySeries}
              comparisonSeries={comparisonSeries}
              indexedPoints={indexedPoints}
              activeCoeffs={activeCoeffs}
              comparisonCoeffs={comparisonCoeffs}
              onUpdate={handleUpdate}
              onCaptureSnapshot={handleCaptureSnapshot}
              onNext={() => goToStep("summary")}
            />
          )}
          {project.currentStep === "summary" && (
            <Step7Summary
              project={project}
              primarySeries={primarySeries}
              comparisonSeries={comparisonSeries}
              regression={regression && regression.ok ? regression : null}
              calculus={calculus}
              integral={integralAnalysis}
              areaBetween={areaBetween}
              onUpdate={handleUpdate}
              onNext={() => goToStep("report")}
            />
          )}
          {project.currentStep === "report" && (
            <Step8Report
              project={project}
              primarySeries={primarySeries}
              indexedPoints={indexedPoints}
              activeCoeffs={activeCoeffs}
              activeMetrics={activeMetrics}
              calculus={calculus}
              integral={integralAnalysis}
              onUpdate={handleUpdate}
            />
          )}
        </main>
      </div>
    </div>
  );
}
