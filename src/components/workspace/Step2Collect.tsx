"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Database,
  FileSpreadsheet,
  FlaskConical,
  Globe2,
  Search,
  Upload,
} from "lucide-react";
import {
  getOwidChartBySlug,
  OWID_CURATED_CHARTS,
  OWID_ENTITIES,
  OWID_ENTITY_KO_MAP,
  type OwidCategory,
  type OwidChartSpec,
} from "@/lib/data/owidCatalog";
import {
  getSampleDatasetById,
  SAMPLE_DATASETS,
  type SampleDatasetDefinition,
} from "@/lib/data/sampleDatasets";
import {
  WORLD_BANK_COUNTRIES,
  WORLD_BANK_INDICATORS,
  type WorldBankCategory,
  type WorldBankIndicatorSpec,
} from "@/lib/data/worldBankCatalog";
import {
  buildSeriesFromTable,
  parseDelimitedText,
  parseXlsxInput,
  type DuplicateDateStrategy,
  type MissingValueStrategy,
  type RawTablePreview,
  type RowIssue,
} from "@/lib/data/tabularParser";
import { detectRecommendedTimeUnit } from "@/lib/data/timeAxis";
import type {
  DataSeries,
  InquiryProject,
  NewsArticle,
  TimeUnit,
} from "@/lib/data/types";
import { Button } from "@/components/ui/button";
import { Badge, Input, Textarea } from "@/components/ui/form-elements";

export type CollectorTabId = "worldbank" | "owid" | "upload";

interface Step2CollectProps {
  project: InquiryProject;
  initialTab?: CollectorTabId;
  onUpdate: (updater: (prev: InquiryProject) => InquiryProject) => void;
  onNext: () => void;
}

const WB_CATEGORIES: Array<"전체" | WorldBankCategory> = [
  "전체",
  "인구·사회",
  "의학·보건",
  "경제·경영",
  "환경·에너지",
  "과학·기술",
];

const OWID_CATEGORIES: Array<"전체" | OwidCategory> = [
  "전체",
  "에너지·기후",
  "기술·AI·우주",
  "교통·산업",
  "보건·인구",
];

export function Step2Collect({
  project,
  initialTab,
  onUpdate,
  onNext,
}: Step2CollectProps) {
  const [activeTab, setActiveTab] = useState<CollectorTabId>(
    initialTab ?? "worldbank"
  );
  const [showExampleDrawer, setShowExampleDrawer] = useState(false);

  // 1. World Bank 실제 통계 상태 (API 키 불필요 · WDI 전체 한글/영문 자유 검색)
  const [wbCategory, setWbCategory] = useState<"전체" | WorldBankCategory>("전체");
  const [wbIndicatorId, setWbIndicatorId] = useState<string>("SP.DYN.TFRT.IN");
  const [wbSelectedLabel, setWbSelectedLabel] = useState<string>("합계출산율");
  const [wbSearchQuery, setWbSearchQuery] = useState<string>(
    project.topic.mainKeyword || ""
  );
  const [wbSearchLoading, setWbSearchLoading] = useState<boolean>(false);
  const [wbSearchError, setWbSearchError] = useState<string | null>(null);
  const [wbSearchMeta, setWbSearchMeta] = useState<{
    query: string;
    translatedQuery: string;
    usedAutoTranslation: boolean;
    catalogSize: number;
    totalMatches: number;
  } | null>(null);
  const [wbSearchResults, setWbSearchResults] = useState<
    Array<{
      id: string;
      labelKo: string;
      nameEn: string;
      unitHint: string;
      topic: string;
      note: string;
      isCurated: boolean;
    }>
  >([]);
  const [wbPrimaryCountry, setWbPrimaryCountry] = useState<string>("KOR");
  const [wbCompareCountry, setWbCompareCountry] = useState<string>("JPN");
  const [wbStartYear, setWbStartYear] = useState<number>(2000);
  const [wbEndYear, setWbEndYear] = useState<number>(2024);
  const [wbLoading, setWbLoading] = useState(false);
  const [wbError, setWbError] = useState<string | null>(null);

  // 2. Our World in Data (OWID) 공식 공개 차트 상태 (API 키 불필요 · 한글/영문 자유 검색)
  const [owidCategory, setOwidCategory] = useState<"전체" | OwidCategory>("전체");
  const [owidSlug, setOwidSlug] = useState<string>("electric-car-sales");
  const [owidSelectedLabel, setOwidSelectedLabel] =
    useState<string>("연간 전기차 판매 대수");
  const [owidSearchQuery, setOwidSearchQuery] = useState<string>("");
  const [owidSearchLoading, setOwidSearchLoading] = useState<boolean>(false);
  const [owidSearchError, setOwidSearchError] = useState<string | null>(null);
  const [owidSearchMeta, setOwidSearchMeta] = useState<{
    query: string;
    translatedQuery: string;
    usedAutoTranslation: boolean;
    totalMatches: number;
  } | null>(null);
  const [owidSearchResults, setOwidSearchResults] = useState<
    Array<{
      slug: string;
      labelKo: string;
      titleEn: string;
      subtitle: string;
      unitHint: string;
      availableEntities: string[];
      isCurated: boolean;
    }>
  >([]);
  const [owidPrimaryEntity, setOwidPrimaryEntity] = useState<string>("World");
  const [owidCompareEntity, setOwidCompareEntity] = useState<string>("China");
  const [owidStartYear, setOwidStartYear] = useState<number>(2012);
  const [owidEndYear, setOwidEndYear] = useState<number>(2024);
  const [owidColumn, setOwidColumn] = useState<string>("");
  const [owidAvailableColumns, setOwidAvailableColumns] = useState<
    Array<{ key: string; title: string; unit: string; shortUnit: string }>
  >([]);
  const [owidAvailableEntities, setOwidAvailableEntities] = useState<string[]>(
    []
  );
  const [owidLoading, setOwidLoading] = useState<boolean>(false);
  const [owidError, setOwidError] = useState<string | null>(null);

  // 3. CSV / XLSX / 붙여넣기 상태
  const [pastedText, setPastedText] = useState("");
  const [uploadedFileName, setUploadedFileName] = useState<string>("");
  const [uploadedBuffer, setUploadedBuffer] = useState<ArrayBuffer | null>(null);
  const [rawTable, setRawTable] = useState<RawTablePreview | null>(null);
  const [dateColIndex, setDateColIndex] = useState<number>(0);
  const [valueColIndices, setValueColIndices] = useState<number[]>([]);
  const [missingStrategy, setMissingStrategy] =
    useState<MissingValueStrategy>("drop");
  const [duplicateStrategy, setDuplicateStrategy] =
    useState<DuplicateDateStrategy>("average");
  const [customUnit, setCustomUnit] = useState("관측값");
  const [nonNegative, setNonNegative] = useState(true);
  const [parseIssues, setParseIssues] = useState<RowIssue[]>([]);
  const [uploadStatusMsg, setUploadStatusMsg] = useState<string | null>(null);

  const filteredWbIndicators = useMemo(() => {
    if (wbCategory === "전체") return WORLD_BANK_INDICATORS;
    return WORLD_BANK_INDICATORS.filter((i) => i.category === wbCategory);
  }, [wbCategory]);

  const selectedWbSpec: WorldBankIndicatorSpec | undefined = useMemo(
    () => WORLD_BANK_INDICATORS.find((i) => i.id === wbIndicatorId),
    [wbIndicatorId]
  );

  const filteredOwidCharts = useMemo(() => {
    if (owidCategory === "전체") return OWID_CURATED_CHARTS;
    return OWID_CURATED_CHARTS.filter((c) => c.category === owidCategory);
  }, [owidCategory]);

  const selectedOwidSpec: OwidChartSpec | undefined = useMemo(
    () => getOwidChartBySlug(owidSlug),
    [owidSlug]
  );

  const applyDatasetToProject = (params: {
    series: DataSeries[];
    source: InquiryProject["dataset"]["source"];
    recommendedTimeUnit?: TimeUnit;
    recommendedDegree?: 1 | 2 | 3 | 4;
    newsArticles?: NewsArticle[];
    autoTitle?: string;
    autoCareer?: string;
    autoKeyword?: string;
    autoQuestion?: string;
  }) => {
    const primary = params.series[0];
    const comparison = params.series[1] ?? null;
    const unit =
      params.recommendedTimeUnit ??
      (primary ? detectRecommendedTimeUnit(primary.points) : "day");

    onUpdate((prev) => ({
      ...prev,
      topic: {
        ...prev.topic,
        title: prev.topic.title || params.autoTitle || prev.topic.title,
        careerField:
          prev.topic.title === "" && params.autoCareer
            ? params.autoCareer
            : prev.topic.careerField,
        mainKeyword:
          prev.topic.mainKeyword || params.autoKeyword || primary?.name || "",
        researchQuestions:
          params.autoQuestion &&
          prev.topic.researchQuestions.length === 1 &&
          prev.topic.researchQuestions[0].trim() === ""
            ? [params.autoQuestion]
            : prev.topic.researchQuestions,
      },
      dataset: {
        ...prev.dataset,
        source: params.source,
        series: params.series,
        primarySeriesId: primary?.id ?? null,
        comparisonSeriesId: comparison?.id ?? null,
        newsArticles: params.newsArticles ?? prev.dataset.newsArticles,
      },
      visualization: {
        ...prev.visualization,
        timeUnit: unit,
        rangeStartDate: null,
        rangeEndDate: null,
      },
      modeling: {
        ...prev.modeling,
        degree: params.recommendedDegree ?? prev.modeling.degree,
        manualMode: false,
      },
    }));
  };

  // World Bank WDI 전체 지표 한글/영문 자유 검색
  const handleSearchWorldBank = async (overrideQuery?: string) => {
    const q = (overrideQuery ?? wbSearchQuery).trim();
    if (!q) {
      setWbSearchMeta(null);
      setWbSearchResults([]);
      setWbSearchError(null);
      return;
    }
    setWbSearchError(null);
    setWbSearchLoading(true);
    try {
      const res = await fetch(
        `/api/worldbank/search?q=${encodeURIComponent(q)}`
      );
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setWbSearchError(json.message || "지표 검색에 실패했습니다.");
        return;
      }
      const data = json.data as {
        query: string;
        translatedQuery: string;
        usedAutoTranslation: boolean;
        catalogSize: number;
        totalMatches: number;
        results: typeof wbSearchResults;
      };
      setWbSearchMeta({
        query: data.query,
        translatedQuery: data.translatedQuery,
        usedAutoTranslation: data.usedAutoTranslation,
        catalogSize: data.catalogSize,
        totalMatches: data.totalMatches,
      });
      setWbSearchResults(data.results);
      if (data.results.length > 0) {
        setWbIndicatorId(data.results[0].id);
        setWbSelectedLabel(data.results[0].labelKo);
      }
    } catch {
      setWbSearchError("지표 검색 중 네트워크 오류가 발생했습니다.");
    } finally {
      setWbSearchLoading(false);
    }
  };

  // World Bank 실제 통계 API 호출
  const handleFetchWorldBank = async () => {
    setWbError(null);
    if (wbStartYear >= wbEndYear) {
      setWbError("시작 연도는 종료 연도보다 이전이어야 합니다.");
      return;
    }

    const countries = [
      wbPrimaryCountry,
      ...(wbCompareCountry && wbCompareCountry !== wbPrimaryCountry
        ? [wbCompareCountry]
        : []),
    ];

    setWbLoading(true);
    try {
      const qs = new URLSearchParams({
        indicator: wbIndicatorId,
        countries: countries.join(","),
        startYear: String(wbStartYear),
        endYear: String(wbEndYear),
      });
      if (wbSelectedLabel.trim()) {
        qs.set("label", wbSelectedLabel.trim());
      }
      const res = await fetch(`/api/worldbank?${qs.toString()}`);
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setWbError(
          json.message || "World Bank 통계를 불러오지 못했습니다. 연도 범위를 확인해 주세요."
        );
        return;
      }

      const data = json.data as {
        indicatorId: string;
        indicatorLabel: string;
        unit: string;
        startYear: number;
        endYear: number;
        countries: Array<{ code: string; name: string }>;
        series: DataSeries[];
      };

      const countryNames = data.countries.map((c) => c.name).join(" vs ");
      applyDatasetToProject({
        series: data.series,
        source: {
          type: "world_bank",
          isSample: false,
          sourceLabel: "World Bank Open Data API v2 (세계은행 공식 통계)",
          description: `${countryNames}의 ${data.indicatorLabel} (${data.startYear}~${data.endYear}년, 단위: ${data.unit})`,
          collectedAt: new Date().toISOString(),
          allowCsvExport: true,
          worldBankQuery: {
            indicatorId: data.indicatorId,
            indicatorLabel: data.indicatorLabel,
            countries: data.countries,
            startYear: data.startYear,
            endYear: data.endYear,
          },
        },
        recommendedTimeUnit: "year",
        recommendedDegree: 3,
        autoTitle: `${countryNames} ${data.indicatorLabel} 변화의 수학적 모델링 탐구`,
        autoCareer: selectedWbSpec?.category,
        autoKeyword: data.indicatorLabel,
        autoQuestion: selectedWbSpec?.sampleQuestion,
      });
    } catch {
      setWbError(
        "World Bank 서버에 연결하지 못했습니다. 네트워크를 확인하거나 CSV 업로드 탭을 이용해 주세요."
      );
    } finally {
      setWbLoading(false);
    }
  };

  // Our World in Data 전체 차트 한글/영문 자유 검색
  const handleSearchOwid = async (overrideQuery?: string) => {
    const q = (overrideQuery ?? owidSearchQuery).trim();
    if (!q) {
      setOwidSearchResults([]);
      setOwidSearchMeta(null);
      setOwidSearchError(null);
      return;
    }
    setOwidSearchError(null);
    setOwidSearchLoading(true);
    try {
      const res = await fetch(
        `/api/owid/search?q=${encodeURIComponent(q)}&limit=15`
      );
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setOwidSearchError(
          json.message || "OWID 차트 검색에 실패했습니다."
        );
        return;
      }
      const data = json.data as {
        query: string;
        translatedQuery: string;
        usedAutoTranslation: boolean;
        totalMatches: number;
        results: Array<{
          slug: string;
          labelKo: string;
          titleEn: string;
          subtitle: string;
          unitHint: string;
          availableEntities: string[];
          isCurated: boolean;
        }>;
      };
      setOwidSearchMeta({
        query: data.query,
        translatedQuery: data.translatedQuery,
        usedAutoTranslation: data.usedAutoTranslation,
        totalMatches: data.totalMatches,
      });
      setOwidSearchResults(data.results);
      if (data.results.length > 0) {
        const first = data.results[0];
        setOwidSlug(first.slug);
        setOwidSelectedLabel(first.labelKo);
        setOwidColumn("");
        setOwidAvailableColumns([]);
        setOwidAvailableEntities(first.availableEntities);
        const curated = getOwidChartBySlug(first.slug);
        if (curated) {
          setOwidPrimaryEntity(curated.defaultPrimaryEntity);
          setOwidCompareEntity(curated.defaultCompareEntity);
          setOwidStartYear(curated.defaultStartYear);
          setOwidEndYear(curated.defaultEndYear);
        } else {
          setOwidPrimaryEntity("AUTO");
          setOwidCompareEntity("");
          setOwidStartYear(2000);
          setOwidEndYear(2025);
        }
      }
    } catch {
      setOwidSearchError(
        "네트워크 오류로 OWID 검색에 실패했습니다. 아래 추천 차트를 선택해 보세요."
      );
    } finally {
      setOwidSearchLoading(false);
    }
  };

  // Our World in Data 실제 차트 데이터 불러오기 (API 키 불필요)
  const handleFetchOwid = async (opts?: {
    overrideEntities?: string[];
    overrideColumn?: string;
  }) => {
    setOwidError(null);
    setOwidLoading(true);
    try {
      const entities = opts?.overrideEntities ?? [
        owidPrimaryEntity,
        ...(owidCompareEntity && owidCompareEntity !== owidPrimaryEntity
          ? [owidCompareEntity]
          : []),
      ];
      const col = opts?.overrideColumn ?? owidColumn;
      const qs = new URLSearchParams({
        slug: owidSlug,
        entities: entities.join(","),
        startYear: String(owidStartYear),
        endYear: String(owidEndYear),
        ...(col ? { column: col } : {}),
      });
      const res = await fetch(`/api/owid?${qs.toString()}`);
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setOwidError(
          json.message || "Our World in Data 차트를 불러오지 못했습니다."
        );
        if (Array.isArray(json.availableEntities)) {
          setOwidAvailableEntities(json.availableEntities as string[]);
        }
        return;
      }

      const data = json.data as {
        slug: string;
        title: string;
        titleEn: string;
        subtitle: string;
        columnKey: string;
        columnTitle: string;
        availableColumns: Array<{
          key: string;
          title: string;
          unit: string;
          shortUnit: string;
        }>;
        availableEntities: string[];
        resolvedEntities: string[];
        unit: string;
        scaleNote?: string;
        timeUnit: TimeUnit;
        startYear: number;
        endYear: number;
        series: DataSeries[];
      };

      setOwidColumn(data.columnKey);
      setOwidAvailableColumns(data.availableColumns);
      setOwidAvailableEntities(data.availableEntities);

      const entityLabels = data.resolvedEntities.map(
        (e) => OWID_ENTITY_KO_MAP[e] ?? e
      );
      const entityTitle = entityLabels.join(" vs ");

      applyDatasetToProject({
        series: data.series,
        source: {
          type: "owid",
          isSample: false,
          sourceLabel: "Our World in Data (공식 공개 데이터)",
          description: `${entityTitle} · ${data.title} (${data.startYear}~${data.endYear}년, 단위: ${data.unit})${data.scaleNote ? ` — ${data.scaleNote}` : ""}`,
          collectedAt: new Date().toISOString(),
          allowCsvExport: true,
          owidQuery: {
            slug: data.slug,
            title: data.title,
            entities: entityLabels,
            startYear: data.startYear,
            endYear: data.endYear,
            column: data.columnKey,
          },
        },
        recommendedTimeUnit: data.timeUnit,
        recommendedDegree: 3,
        autoTitle: `${entityTitle} ${data.title} 변화의 수학적 모델링 탐구`,
        autoCareer: selectedOwidSpec?.category,
        autoKeyword: data.title,
        autoQuestion: selectedOwidSpec?.sampleQuestion,
      });
    } catch {
      setOwidError(
        "Our World in Data 서버에 연결하지 못했습니다. 네트워크를 확인하거나 CSV 업로드 탭을 이용해 주세요."
      );
    } finally {
      setOwidLoading(false);
    }
  };

  // CSV / XLSX 파일 업로드 처리
  const handleFileUpload = async (file: File) => {
    setUploadStatusMsg(null);
    setParseIssues([]);
    setUploadedFileName(file.name);
    const lower = file.name.toLowerCase();

    try {
      if (lower.endsWith(".xlsx")) {
        const buf = await file.arrayBuffer();
        setUploadedBuffer(buf);
        const preview = await parseXlsxInput(buf);
        setRawTable(preview);
        setDateColIndex(preview.detectedDateColumn);
        setValueColIndices(preview.detectedNumericColumns.slice(0, 3));
        setUploadStatusMsg(
          `'${file.name}' (시트: ${preview.selectedSheet ?? "기본"})에서 ${preview.rows.length}행을 불러왔습니다.`
        );
      } else {
        setUploadedBuffer(null);
        const text = await file.text();
        const preview = parseDelimitedText(text);
        setRawTable(preview);
        setDateColIndex(preview.detectedDateColumn);
        setValueColIndices(preview.detectedNumericColumns.slice(0, 3));
        setUploadStatusMsg(
          `'${file.name}'에서 ${preview.rows.length}행을 인식했습니다. 열을 확인하고 [데이터 적용]을 누르세요.`
        );
      }
    } catch {
      setUploadStatusMsg(
        "파일을 읽는 중 오류가 발생했습니다. CSV(UTF-8) 또는 표준 XLSX 형식인지 확인해 주세요."
      );
    }
  };

  const handleSheetChange = async (sheetName: string) => {
    if (!uploadedBuffer) return;
    try {
      const preview = await parseXlsxInput(uploadedBuffer, sheetName);
      setRawTable(preview);
      setDateColIndex(preview.detectedDateColumn);
      setValueColIndices(preview.detectedNumericColumns.slice(0, 3));
    } catch {
      setUploadStatusMsg("선택한 시트를 불러오지 못했습니다.");
    }
  };

  const handleParsePasted = () => {
    setUploadStatusMsg(null);
    setParseIssues([]);
    setUploadedFileName("붙여넣기 데이터");
    setUploadedBuffer(null);
    const preview = parseDelimitedText(pastedText);
    if (preview.rows.length === 0) {
      setUploadStatusMsg("인식된 행이 없습니다. 날짜 열과 수치 열이 포함된 표를 붙여 넣어 주세요.");
      return;
    }
    setRawTable(preview);
    setDateColIndex(preview.detectedDateColumn);
    setValueColIndices(preview.detectedNumericColumns.slice(0, 3));
    setUploadStatusMsg(`붙여넣기 표에서 ${preview.rows.length}행을 인식했습니다.`);
  };

  const handleApplyTabularData = () => {
    if (!rawTable) return;
    const built = buildSeriesFromTable(rawTable, {
      dateColumnIndex: dateColIndex,
      valueColumnIndices: valueColIndices,
      missingStrategy,
      duplicateStrategy,
      unit: customUnit.trim() || "관측값",
      nonNegative,
    });
    setParseIssues(built.issues);
    if (!built.ok || built.series.length === 0) {
      setUploadStatusMsg(
        "유효한 시계열 데이터(최소 2개 이상)를 구성하지 못했습니다. 오류 행 안내를 확인해 주세요."
      );
      return;
    }
    const isXlsx = uploadedFileName.toLowerCase().endsWith(".xlsx");
    applyDatasetToProject({
      series: built.series,
      source: {
        type:
          uploadedFileName === "붙여넣기 데이터"
            ? "paste"
            : isXlsx
              ? "xlsx"
              : "csv",
        isSample: false,
        sourceLabel:
          uploadedFileName === "붙여넣기 데이터"
            ? "스프레드시트 직접 붙여넣기 데이터"
            : `사용자 업로드 파일 (${uploadedFileName})`,
        description: `총 ${built.totalRows}행 중 유효 ${built.validRowCount}개 시점 반영`,
        collectedAt: new Date().toISOString(),
        allowCsvExport: true,
        fileName: uploadedFileName,
      },
    });
    setUploadStatusMsg(
      `데이터 적용 완료! ${built.series.length}개 계열, ${built.validRowCount}개 시점이 프로젝트에 저장되었습니다.`
    );
  };

  // 체험 예시 데이터 로드 (보조용)
  const handleSelectExample = (sample: SampleDatasetDefinition) => {
    applyDatasetToProject({
      series: sample.series,
      source: {
        type: "sample",
        isSample: true,
        sourceLabel: "학습용 가상 데이터 (체험 예시)",
        description: sample.summary,
        collectedAt: new Date().toISOString(),
        allowCsvExport: true,
      },
      recommendedTimeUnit: sample.recommendedTimeUnit,
      recommendedDegree: sample.recommendedDegree,
      newsArticles: sample.sampleNews,
      autoTitle: sample.title,
      autoCareer: sample.careerField,
      autoKeyword: sample.suggestedKeyword,
    });
    setShowExampleDrawer(false);
  };

  const hasDataset =
    project.dataset.series.length > 0 &&
    (project.dataset.series[0]?.points.length ?? 0) >= 2;
  const benchmarkSample = getSampleDatasetById("sample-calculus-benchmark");

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 md:p-6">
      {/* 상단 제목 */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#d5e2ec]/80 pb-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#006194]">
            <Database className="h-4 w-4" />
            Step 1 · 실제 데이터 수집
          </div>
          <h1 className="mt-1 text-2xl font-bold text-[#131b2e]">
            실제 시계열 데이터 자유롭게 찾기
          </h1>
          <p className="mt-1 text-sm text-[#3f4850]">
            관심 있는 데이터를 먼저 자유롭게 찾아 그래프와 미분·적분으로 분석한 뒤, 후반 단계에서 보고서 주제와 동기를 정리할 수 있습니다.
          </p>
        </div>
        <Button onClick={onNext} variant="gradient" size="lg" disabled={!hasDataset}>
          다음: 데이터 시각화
          <ArrowRight className="h-4 w-4" />
        </Button>
      </div>

      {/* 현재 적용된 데이터 요약 배너 */}
      {hasDataset && project.dataset.source && (
        <div
          className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
            project.dataset.source.isSample
              ? "border-amber-300 bg-amber-50 text-amber-950"
              : "border-emerald-200 bg-emerald-50 text-emerald-950"
          }`}
        >
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-5 w-5 shrink-0" />
            <div>
              <span className="font-semibold">
                적용됨: {project.dataset.series.map((s) => s.name).join(" vs ")}
              </span>
              <span className="ml-2 text-xs opacity-80">
                ({project.dataset.series[0]?.points.length}개 시점 ·{" "}
                {project.dataset.source.sourceLabel})
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {project.dataset.source.isSample && (
              <Badge variant="amber">학습용 가상 데이터</Badge>
            )}
            <Button type="button" size="sm" variant="teal" onClick={onNext}>
              바로 그래프 보기
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      )}

      {/* 수집 방식 탭 (Stitch 세그먼트 필 레일) */}
      <div className="inline-flex flex-wrap gap-1 rounded-2xl bg-[#eef4fa] p-1.5">
        {[
          {
            id: "worldbank",
            label: "World Bank 통계",
            icon: Globe2,
          },
          {
            id: "owid",
            label: "Our World in Data",
            icon: BarChart3,
          },
          {
            id: "upload",
            label: "CSV · 엑셀 업로드",
            icon: FileSpreadsheet,
          },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as CollectorTabId)}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition-all cursor-pointer ${
                active
                  ? "bg-[#006194] text-white shadow-xs"
                  : "text-[#3f4850] hover:bg-white/85 hover:text-[#006194]"
              }`}
            >
              <Icon className="h-4 w-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* 탭 1: World Bank 실제 통계 (한글·영문 자유 검색 + 인기 추천 지표) */}
      {activeTab === "worldbank" && (
        <div className="space-y-5 rounded-2xl border border-[#d5e2ec]/80 bg-white/95 p-6 shadow-xs">
          {/* 한글/영문 자유 검색창 */}
          <div className="space-y-2.5">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                World Bank 전체 통계 검색 (한글 · 영어 지원)
              </h2>
              <p className="text-xs text-slate-500">
                한글로 주제를 입력하면 자동으로 영문 통계 지표로 번역해 약 1,460개 World Bank 공식 지표에서 검색합니다.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <Input
                id="wb-search-input"
                className="flex-1 min-w-[240px]"
                placeholder="예: 청년 실업, 병상, 자살률, 미세먼지, 항공, 특허, 국방비, tourism..."
                value={wbSearchQuery}
                onChange={(e) => setWbSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleSearchWorldBank();
                  }
                }}
              />
              <Button
                type="button"
                onClick={() => handleSearchWorldBank()}
                disabled={wbSearchLoading}
              >
                <Search className="h-4 w-4" />
                {wbSearchLoading ? "검색 중..." : "지표 검색"}
              </Button>
              {wbSearchMeta && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setWbSearchQuery("");
                    setWbSearchMeta(null);
                    setWbSearchResults([]);
                    setWbSearchError(null);
                  }}
                >
                  초기화
                </Button>
              )}
            </div>

            {/* 자유 검색 예시 칩 */}
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-slate-400">검색 예시:</span>
              {["청년 실업", "병상", "미세먼지", "항공", "특허", "국방비", "자살률"].map(
                (ex) => (
                  <button
                    key={ex}
                    type="button"
                    onClick={() => {
                      setWbSearchQuery(ex);
                      handleSearchWorldBank(ex);
                    }}
                    className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-700 hover:bg-indigo-100 hover:text-indigo-800 cursor-pointer"
                  >
                    {ex}
                  </button>
                )
              )}
            </div>

            {wbSearchError && (
              <div
                role="alert"
                className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
              >
                {wbSearchError}
              </div>
            )}
          </div>

          {/* 검색 결과 목록 */}
          {wbSearchMeta ? (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
                <div>
                  <strong>&ldquo;{wbSearchMeta.query}&rdquo;</strong>
                  {wbSearchMeta.usedAutoTranslation &&
                    wbSearchMeta.translatedQuery.toLowerCase() !==
                      wbSearchMeta.query.toLowerCase() && (
                      <span className="ml-1.5 text-indigo-700">
                        → 자동 번역: <strong>{wbSearchMeta.translatedQuery}</strong>
                      </span>
                    )}
                </div>
                <span>
                  {wbSearchMeta.catalogSize.toLocaleString()}개 지표 중{" "}
                  <strong>{wbSearchMeta.totalMatches}건</strong> 발견
                </span>
              </div>

              {wbSearchResults.length === 0 ? (
                <div className="rounded-xl border border-slate-200 p-6 text-center text-xs text-slate-500">
                  일치하는 지표가 없습니다. 더 일반적인 단어(예: 실업, 에너지, 교육, 의료, 무역)나 영문 단어로 다시 검색해 보세요.
                </div>
              ) : (
                <div className="grid max-h-[320px] gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                  {wbSearchResults.map((item) => {
                    const selected = wbIndicatorId === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setWbIndicatorId(item.id);
                          setWbSelectedLabel(item.labelKo);
                        }}
                        className={`rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                          selected
                            ? "border-indigo-600 bg-indigo-50/60 ring-1 ring-indigo-600"
                            : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-xs font-bold text-slate-900 leading-snug">
                            {item.labelKo}
                          </span>
                          <Badge variant={selected ? "indigo" : "default"} className="shrink-0 text-[10px]">
                            {item.unitHint}
                          </Badge>
                        </div>
                        {item.nameEn !== item.labelKo && (
                          <div className="mt-1 truncate text-[11px] text-slate-500">
                            {item.nameEn}
                          </div>
                        )}
                        <div className="mt-1 font-mono text-[10px] text-slate-400">
                          {item.id} · {item.topic}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            /* 검색 전: 인기 추천 지표 (카테고리 필터) */
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-500">
                  자주 쓰는 대표 지표 (위 검색창에서 어떤 주제든 자유롭게 찾을 수 있습니다)
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {WB_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setWbCategory(cat)}
                      className={`rounded-full border px-2.5 py-1 text-xs font-medium cursor-pointer ${
                        wbCategory === cat
                          ? "border-indigo-600 bg-indigo-600 text-white"
                          : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {filteredWbIndicators.map((ind) => {
                  const selected = wbIndicatorId === ind.id;
                  return (
                    <button
                      key={ind.id}
                      type="button"
                      onClick={() => {
                        setWbIndicatorId(ind.id);
                        setWbSelectedLabel(ind.label);
                      }}
                      className={`rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                        selected
                          ? "border-indigo-600 bg-indigo-50/60 ring-1 ring-indigo-600"
                          : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-slate-900">
                          {ind.label}
                        </span>
                        <Badge variant={selected ? "indigo" : "default"}>
                          {ind.unit}
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs text-slate-500 line-clamp-2">
                        {ind.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 현재 선택된 지표 + 국가 및 연도 선택 바 */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <span className="text-slate-500">선택된 지표: </span>
                <strong className="text-slate-900">{wbSelectedLabel}</strong>
                <span className="ml-1.5 font-mono text-slate-400">
                  ({wbIndicatorId})
                </span>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label
                  htmlFor="wb-primary-country"
                  className="block text-xs font-semibold text-slate-700"
                >
                  주 분석 국가
                </label>
                <select
                  id="wb-primary-country"
                  className="mt-1 flex h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
                  value={wbPrimaryCountry}
                  onChange={(e) => setWbPrimaryCountry(e.target.value)}
                >
                  {WORLD_BANK_COUNTRIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.name} ({c.code})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="wb-compare-country"
                  className="block text-xs font-semibold text-slate-700"
                >
                  비교 국가 (선택)
                </label>
                <select
                  id="wb-compare-country"
                  className="mt-1 flex h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
                  value={wbCompareCountry}
                  onChange={(e) => setWbCompareCountry(e.target.value)}
                >
                  <option value="">비교 안 함 (단일 국가)</option>
                  {WORLD_BANK_COUNTRIES.filter(
                    (c) => c.code !== wbPrimaryCountry
                  ).map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.name} ({c.code})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="wb-start-year"
                  className="block text-xs font-semibold text-slate-700"
                >
                  시작 연도
                </label>
                <Input
                  id="wb-start-year"
                  type="number"
                  min={1960}
                  max={2024}
                  className="mt-1 h-9 text-xs font-mono"
                  value={wbStartYear}
                  onChange={(e) => setWbStartYear(Number(e.target.value))}
                />
              </div>

              <div>
                <label
                  htmlFor="wb-end-year"
                  className="block text-xs font-semibold text-slate-700"
                >
                  종료 연도
                </label>
                <Input
                  id="wb-end-year"
                  type="number"
                  min={1965}
                  max={2025}
                  className="mt-1 h-9 text-xs font-mono"
                  value={wbEndYear}
                  onChange={(e) => setWbEndYear(Number(e.target.value))}
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-slate-500">빠른 기간:</span>
              {[
                { label: "2000~2024", s: 2000, e: 2024 },
                { label: "1990~2024", s: 1990, e: 2024 },
                { label: "1970~2024", s: 1970, e: 2024 },
              ].map((p) => (
                <Button
                  key={p.label}
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setWbStartYear(p.s);
                    setWbEndYear(p.e);
                  }}
                >
                  {p.label}
                </Button>
              ))}
            </div>

            <Button
              type="button"
              size="lg"
              onClick={handleFetchWorldBank}
              disabled={wbLoading}
            >
              <Globe2 className="h-4 w-4" />
              {wbLoading ? "통계 불러오는 중..." : "선택한 지표 데이터 불러오기"}
            </Button>
          </div>

          {wbError && (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
            >
              {wbError}
            </div>
          )}
        </div>
      )}

      {/* 탭 2: Our World in Data 공식 공개 데이터 (API 키 불필요 · 한글/영문 자유 검색) */}
      {activeTab === "owid" && (
        <div className="space-y-5 rounded-2xl border border-[#d5e2ec]/80 bg-white/95 p-6 shadow-xs">
          {/* 한글/영문 자유 검색창 */}
          <div className="space-y-2.5">
            <div>
              <h2 className="text-base font-bold text-[#131b2e]">
                Our World in Data 전체 차트 검색 (한글 · 영어 지원)
              </h2>
              <p className="text-xs text-[#5a6875]">
                전기차·태양광·AI 투자·우주 발사·CO₂ 배출량·지구 기온 등 실제 단위가 살아있는 최신 과학·에너지·사회 데이터를 API 키 없이 바로 검색합니다.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <Input
                id="owid-search-input"
                className="flex-1 min-w-[240px]"
                placeholder="예: 전기차, 태양광, 인공지능, 우주, 이산화탄소, 기온, 원자력, solar, nuclear..."
                value={owidSearchQuery}
                onChange={(e) => setOwidSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleSearchOwid();
                  }
                }}
              />
              <Button
                type="button"
                onClick={() => handleSearchOwid()}
                disabled={owidSearchLoading}
              >
                <Search className="h-4 w-4" />
                {owidSearchLoading ? "검색 중..." : "차트 검색"}
              </Button>
              {owidSearchMeta && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setOwidSearchQuery("");
                    setOwidSearchMeta(null);
                    setOwidSearchResults([]);
                    setOwidSearchError(null);
                  }}
                >
                  초기화
                </Button>
              )}
            </div>

            {/* 빠른 검색어 예시 */}
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-[#6f7e8c]">검색 예시:</span>
              {["전기차", "태양광", "인공지능", "우주", "이산화탄소", "기온", "원자력", "기대수명"].map(
                (kw) => (
                  <button
                    key={kw}
                    type="button"
                    onClick={() => {
                      setOwidSearchQuery(kw);
                      handleSearchOwid(kw);
                    }}
                    className="rounded-lg border border-[#d5e2ec] bg-[#f4f8fc] px-2.5 py-0.5 text-[11px] font-medium text-[#3f4850] transition-colors hover:border-[#006194] hover:bg-[#cce5ff]/40 hover:text-[#004b73] cursor-pointer"
                  >
                    {kw}
                  </button>
                )
              )}
            </div>

            {owidSearchError && (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-800"
              >
                {owidSearchError}
              </div>
            )}

            {/* OWID 검색 결과 목록 */}
            {owidSearchMeta && (
              <div className="space-y-2.5 pt-1">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#eef5fb] px-3.5 py-2 text-xs text-[#3f4850]">
                  <div>
                    <strong className="text-[#131b2e]">
                      &ldquo;{owidSearchMeta.query}&rdquo;
                    </strong>
                    {owidSearchMeta.usedAutoTranslation && (
                      <span className="ml-1.5 text-[#006194]">
                        → 자동 번역:{" "}
                        <strong className="font-mono">
                          {owidSearchMeta.translatedQuery}
                        </strong>
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] text-[#5a6875]">
                    검색 결과{" "}
                    <strong>
                      {owidSearchMeta.totalMatches.toLocaleString()}건
                    </strong>
                  </span>
                </div>

                {owidSearchResults.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[#c5d6e5] p-5 text-center text-xs text-[#5a6875]">
                    일치하는 차트가 없습니다. 더 일반적인 단어(예: 태양광, 전기차, 탄소, 에너지, 우주)나 영문 단어로 다시 검색해 보세요.
                  </div>
                ) : (
                  <div className="grid max-h-[300px] gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                    {owidSearchResults.map((hit) => {
                      const active = owidSlug === hit.slug;
                      return (
                        <button
                          key={hit.slug}
                          type="button"
                          onClick={() => {
                            setOwidSlug(hit.slug);
                            setOwidSelectedLabel(hit.labelKo);
                            setOwidColumn("");
                            setOwidAvailableColumns([]);
                            setOwidAvailableEntities(hit.availableEntities);
                            const curated = getOwidChartBySlug(hit.slug);
                            if (curated) {
                              setOwidPrimaryEntity(curated.defaultPrimaryEntity);
                              setOwidCompareEntity(curated.defaultCompareEntity);
                              setOwidStartYear(curated.defaultStartYear);
                              setOwidEndYear(curated.defaultEndYear);
                            } else {
                              setOwidPrimaryEntity("AUTO");
                              setOwidCompareEntity("");
                            }
                          }}
                          className={`rounded-xl border p-3 text-left transition-all cursor-pointer ${
                            active
                              ? "border-[#006194] bg-[#cce5ff]/25 ring-1 ring-[#006194]"
                              : "border-[#d5e2ec] bg-white hover:border-[#87c8fa] hover:bg-[#f4f8fc]"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-xs font-bold leading-snug text-[#131b2e]">
                              {hit.labelKo}
                            </span>
                            {hit.unitHint && (
                              <Badge variant="indigo" className="shrink-0 text-[10px]">
                                {hit.unitHint}
                              </Badge>
                            )}
                          </div>
                          {hit.titleEn !== hit.labelKo && (
                            <p className="mt-0.5 line-clamp-1 text-[11px] text-[#5a6875]">
                              {hit.titleEn}
                            </p>
                          )}
                          {hit.subtitle && (
                            <p className="mt-1 line-clamp-2 text-[11px] text-[#5a6875]">
                              {hit.subtitle}
                            </p>
                          )}
                          <div className="mt-1 font-mono text-[10px] text-[#7f8c9a]">
                            {hit.slug}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 검색 결과가 없을 때: 분야별 추천 OWID 차트 */}
          {!owidSearchMeta && (
            <div className="space-y-3 border-t border-[#e5edf5] pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#5a6875]">
                  미분·적분 해석이 선명한 추천 실물 데이터
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {OWID_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setOwidCategory(cat)}
                      className={`rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                        owidCategory === cat
                          ? "bg-[#006b5f] text-white"
                          : "border border-[#d5e2ec] bg-[#f4f8fc] text-[#3f4850] hover:bg-[#e5f1fa]"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {filteredOwidCharts.map((spec) => {
                  const active = owidSlug === spec.slug;
                  return (
                    <button
                      key={spec.slug}
                      type="button"
                      onClick={() => {
                        setOwidSlug(spec.slug);
                        setOwidSelectedLabel(spec.labelKo);
                        setOwidPrimaryEntity(spec.defaultPrimaryEntity);
                        setOwidCompareEntity(spec.defaultCompareEntity);
                        setOwidStartYear(spec.defaultStartYear);
                        setOwidEndYear(spec.defaultEndYear);
                        setOwidColumn("");
                        setOwidAvailableColumns([]);
                        setOwidAvailableEntities([]);
                        setOwidError(null);
                      }}
                      className={`rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                        active
                          ? "border-[#006194] bg-[#cce5ff]/25 ring-1 ring-[#006194]"
                          : "border-[#d5e2ec] bg-white hover:border-[#87c8fa] hover:bg-[#f4f8fc]/70"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-sm font-bold text-[#131b2e]">
                          {spec.labelKo}
                        </span>
                        <Badge variant="teal" className="shrink-0 text-[10px]">
                          {spec.unitHint}
                        </Badge>
                      </div>
                      <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[#5a6875]">
                        {spec.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 국가/대상·연도·세부 지표 선택 */}
          <div className="space-y-3 rounded-xl border border-[#d5e2ec]/80 bg-[#f4f8fc]/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <span className="text-[#5a6875]">선택된 차트: </span>
                <strong className="text-[#131b2e]">{owidSelectedLabel}</strong>
                <span className="ml-1.5 font-mono text-[11px] text-[#6f7e8c]">
                  ({owidSlug})
                </span>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label
                  htmlFor="owid-primary-entity"
                  className="block text-xs font-semibold text-[#3f4850]"
                >
                  주 분석 대상
                </label>
                <select
                  id="owid-primary-entity"
                  className="mt-1 flex h-9 w-full rounded-xl border border-[#cdd9e5] bg-white px-2.5 text-xs text-[#131b2e]"
                  value={owidPrimaryEntity}
                  onChange={(e) => setOwidPrimaryEntity(e.target.value)}
                >
                  {OWID_ENTITIES.map((ent) => (
                    <option key={ent.entity} value={ent.entity}>
                      {ent.nameKo}
                    </option>
                  ))}
                  {!OWID_ENTITIES.some((e) => e.entity === owidPrimaryEntity) && (
                    <option value={owidPrimaryEntity}>{owidPrimaryEntity}</option>
                  )}
                </select>
              </div>

              <div>
                <label
                  htmlFor="owid-compare-entity"
                  className="block text-xs font-semibold text-[#3f4850]"
                >
                  비교 대상 (선택)
                </label>
                <select
                  id="owid-compare-entity"
                  className="mt-1 flex h-9 w-full rounded-xl border border-[#cdd9e5] bg-white px-2.5 text-xs text-[#131b2e]"
                  value={owidCompareEntity}
                  onChange={(e) => setOwidCompareEntity(e.target.value)}
                >
                  <option value="">비교 안 함 (단일 대상)</option>
                  {OWID_ENTITIES.filter(
                    (e) => e.entity !== "AUTO" && e.entity !== owidPrimaryEntity
                  ).map((ent) => (
                    <option key={ent.entity} value={ent.entity}>
                      {ent.nameKo}
                    </option>
                  ))}
                  {owidCompareEntity &&
                    !OWID_ENTITIES.some((e) => e.entity === owidCompareEntity) && (
                      <option value={owidCompareEntity}>{owidCompareEntity}</option>
                    )}
                </select>
              </div>

              <div>
                <label
                  htmlFor="owid-start-year"
                  className="block text-xs font-semibold text-[#3f4850]"
                >
                  시작 연도
                </label>
                <Input
                  id="owid-start-year"
                  type="number"
                  min={1800}
                  max={2026}
                  className="mt-1 h-9 text-xs font-mono"
                  value={owidStartYear}
                  onChange={(e) => setOwidStartYear(Number(e.target.value))}
                />
              </div>

              <div>
                <label
                  htmlFor="owid-end-year"
                  className="block text-xs font-semibold text-[#3f4850]"
                >
                  종료 연도
                </label>
                <Input
                  id="owid-end-year"
                  type="number"
                  min={1800}
                  max={2026}
                  className="mt-1 h-9 text-xs font-mono"
                  value={owidEndYear}
                  onChange={(e) => setOwidEndYear(Number(e.target.value))}
                />
              </div>
            </div>

            {/* 다중 지표 차트일 경우 세부 컬럼 전환 */}
            {owidAvailableColumns.length > 1 && (
              <div className="flex flex-wrap items-center gap-2 border-t border-[#dce6ef] pt-2.5 text-xs">
                <span className="font-semibold text-[#3f4850]">세부 지표 선택:</span>
                <select
                  aria-label="OWID 세부 지표 선택"
                  className="h-8 rounded-lg border border-[#cdd9e5] bg-white px-2.5 text-xs text-[#131b2e]"
                  value={owidColumn}
                  onChange={(e) => {
                    const nextCol = e.target.value;
                    setOwidColumn(nextCol);
                    handleFetchOwid({ overrideColumn: nextCol });
                  }}
                >
                  {owidAvailableColumns.map((col) => (
                    <option key={col.key} value={col.key}>
                      {col.title}
                      {col.shortUnit ? ` (${col.shortUnit})` : ""}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-[#6f7e8c]">빠른 기간:</span>
              {[
                { label: "2010~2024", s: 2010, e: 2024 },
                { label: "2000~2024", s: 2000, e: 2024 },
                { label: "1980~2024", s: 1980, e: 2024 },
              ].map((p) => (
                <Button
                  key={p.label}
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setOwidStartYear(p.s);
                    setOwidEndYear(p.e);
                  }}
                >
                  {p.label}
                </Button>
              ))}
            </div>

            <Button
              type="button"
              size="lg"
              onClick={() => handleFetchOwid()}
              disabled={owidLoading}
            >
              <BarChart3 className="h-4 w-4" />
              {owidLoading
                ? "OWID 데이터 불러오는 중..."
                : "선택한 OWID 데이터 불러오기"}
            </Button>
          </div>

          {owidError && (
            <div
              role="alert"
              className="space-y-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
            >
              <div>{owidError}</div>
              {owidAvailableEntities.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="font-semibold text-rose-900">
                    이 차트에서 바로 선택:
                  </span>
                  {owidAvailableEntities.slice(0, 8).map((ent) => (
                    <button
                      key={ent}
                      type="button"
                      onClick={() => {
                        setOwidPrimaryEntity(ent);
                        setOwidCompareEntity("");
                        handleFetchOwid({ overrideEntities: [ent] });
                      }}
                      className="rounded-lg border border-rose-300 bg-white px-2 py-0.5 text-[11px] font-medium text-rose-900 hover:bg-rose-100 cursor-pointer"
                    >
                      {OWID_ENTITY_KO_MAP[ent] ?? ent}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* 탭 3: CSV / XLSX 업로드 및 붙여넣기 */}
      {activeTab === "upload" && (
        <div className="space-y-5 rounded-2xl border border-[#d5e2ec]/80 bg-white/95 p-6 shadow-xs">
          <div className="grid gap-5 lg:grid-cols-2">
            <div>
              <h2 className="text-sm font-bold text-[#131b2e]">
                1) CSV · XLSX 파일 업로드
              </h2>
              <label className="mt-2.5 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#c5d6e5] bg-[#f4f8fc]/70 px-4 py-7 text-center transition-colors hover:border-[#006194] hover:bg-[#cce5ff]/25">
                <Upload className="h-7 w-7 text-[#006194]" />
                <span className="mt-2 text-sm font-medium text-[#131b2e]">
                  파일 선택하기 (.csv, .xlsx, .tsv)
                </span>
                <span className="mt-1 text-xs text-[#5a6875]">
                  기상청 · KOSIS · 공공데이터 · 직접 정리한 표 파일
                </span>
                <input
                  type="file"
                  accept=".csv,.tsv,.txt,.xlsx"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleFileUpload(f);
                  }}
                />
              </label>
            </div>

            <div>
              <h2 className="text-sm font-bold text-slate-900">
                2) 엑셀 · 구글 시트 복사 붙여넣기
              </h2>
              <Textarea
                className="mt-2.5 min-h-[126px] font-mono text-xs"
                placeholder={
                  "날짜,관심도,비교지표\n2026-01-01,24.5,18.0\n2026-01-02,31.2,21.4\n2026-01-03,45.0,25.1"
                }
                value={pastedText}
                onChange={(e) => setPastedText(e.target.value)}
              />
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="mt-2"
                onClick={handleParsePasted}
              >
                붙여넣은 표 미리보기
              </Button>
            </div>
          </div>

          {uploadStatusMsg && (
            <div className="rounded-lg border border-indigo-200 bg-indigo-50 px-3.5 py-2.5 text-xs text-indigo-900">
              {uploadStatusMsg}
            </div>
          )}

          {rawTable && rawTable.headers.length > 0 && (
            <div className="space-y-4 border-t border-slate-200 pt-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-sm font-bold text-slate-900">
                  열 매핑 및 정제 옵션
                </h3>
                {rawTable.sheetNames && rawTable.sheetNames.length > 1 && (
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-medium text-slate-700">시트:</span>
                    <select
                      className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs"
                      value={rawTable.selectedSheet}
                      onChange={(e) => handleSheetChange(e.target.value)}
                    >
                      {rawTable.sheetNames.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    날짜 열
                  </label>
                  <select
                    className="mt-1 flex h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
                    value={dateColIndex}
                    onChange={(e) => setDateColIndex(Number(e.target.value))}
                  >
                    {rawTable.headers.map((h, i) => (
                      <option key={i} value={i}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    누락값 처리
                  </label>
                  <select
                    className="mt-1 flex h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
                    value={missingStrategy}
                    onChange={(e) =>
                      setMissingStrategy(e.target.value as MissingValueStrategy)
                    }
                  >
                    <option value="drop">누락 행 제외</option>
                    <option value="interpolate">선형 보간</option>
                    <option value="zero">0으로 채우기</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    중복 날짜 처리
                  </label>
                  <select
                    className="mt-1 flex h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
                    value={duplicateStrategy}
                    onChange={(e) =>
                      setDuplicateStrategy(
                        e.target.value as DuplicateDateStrategy
                      )
                    }
                  >
                    <option value="average">평균값 합치기</option>
                    <option value="first">첫 값 유지</option>
                    <option value="last">마지막 값 유지</option>
                    <option value="error">오류로 표시</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    세로축(y) 단위
                  </label>
                  <Input
                    className="mt-1 h-9 text-xs"
                    value={customUnit}
                    onChange={(e) => setCustomUnit(e.target.value)}
                    placeholder="예: °C, 건, 지수"
                  />
                </div>
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-700">
                    분석할 수치 열 선택 (복수 선택 시 비교 가능)
                  </span>
                  <label className="flex items-center gap-1.5 text-xs text-slate-600">
                    <input
                      type="checkbox"
                      checked={nonNegative}
                      onChange={(e) => setNonNegative(e.target.checked)}
                    />
                    비음수 지표 (음수 예측 시 경고)
                  </label>
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {rawTable.headers.map((h, i) => {
                    if (i === dateColIndex) return null;
                    const checked = valueColIndices.includes(i);
                    return (
                      <button
                        key={i}
                        type="button"
                        onClick={() =>
                          setValueColIndices((prev) =>
                            checked
                              ? prev.filter((x) => x !== i)
                              : [...prev, i]
                          )
                        }
                        className={`rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                          checked
                            ? "border-indigo-600 bg-indigo-600 text-white"
                            : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        {h}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 text-slate-700">
                    <tr>
                      <th className="px-3 py-2">#</th>
                      {rawTable.headers.map((h, i) => (
                        <th key={i} className="px-3 py-2">
                          {h}
                          {i === dateColIndex && (
                            <span className="ml-1 text-indigo-600">(날짜)</span>
                          )}
                          {valueColIndices.includes(i) && (
                            <span className="ml-1 text-teal-700">(수치)</span>
                          )}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rawTable.rows.slice(0, 6).map((row, rIdx) => (
                      <tr key={rIdx}>
                        <td className="px-3 py-1.5 font-mono text-slate-400">
                          {rIdx + (rawTable.hasHeader ? 2 : 1)}
                        </td>
                        {row.map((cell, cIdx) => (
                          <td key={cIdx} className="px-3 py-1.5 text-slate-700">
                            {cell instanceof Date
                              ? cell.toISOString().slice(0, 10)
                              : String(cell ?? "")}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {parseIssues.length > 0 && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                  <div className="font-semibold">검증 안내 ({parseIssues.length}건):</div>
                  <ul className="mt-1 max-h-24 list-disc space-y-0.5 overflow-y-auto pl-4">
                    {parseIssues.slice(0, 10).map((iss, idx) => (
                      <li key={idx}>{iss.message}</li>
                    ))}
                  </ul>
                </div>
              )}

              <Button type="button" onClick={handleApplyTabularData}>
                선택한 열로 데이터 적용하기
              </Button>
            </div>
          )}
        </div>
      )}

      {/* 하단 보조 영역: 체험 예시 미리보기 (가상 데이터를 주력이 아닌 사용법 안내용으로 분리) */}
      <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FlaskConical className="h-4 w-4 text-slate-500" />
            <span>
              실제 데이터로 탐구하기 전에 <strong>미분·적분 검산 사용법</strong>만 먼저 체험해 보고 싶으신가요?
            </span>
          </div>
          <div className="flex items-center gap-2">
            {benchmarkSample && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleSelectExample(benchmarkSample)}
              >
                표준 포물선 예시 불러오기
              </Button>
            )}
            <button
              type="button"
              onClick={() => setShowExampleDrawer((v) => !v)}
              className="font-medium text-indigo-600 hover:underline cursor-pointer"
            >
              {showExampleDrawer ? "접기" : "다른 예시 보기"}
            </button>
          </div>
        </div>

        {showExampleDrawer && (
          <div className="mt-3 grid gap-2 border-t border-slate-200 pt-3 sm:grid-cols-2 lg:grid-cols-3">
            {SAMPLE_DATASETS.map((ds) => (
              <button
                key={ds.id}
                type="button"
                onClick={() => handleSelectExample(ds)}
                className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-left hover:border-indigo-300 cursor-pointer"
              >
                <span className="truncate font-medium text-slate-800">
                  {ds.title}
                </span>
                <Badge variant="amber" className="ml-2 shrink-0 text-[10px]">
                  예시
                </Badge>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
