"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Database,
  ExternalLink,
  FileSpreadsheet,
  FlaskConical,
  Globe2,
  Info,
  Newspaper,
  Plus,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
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

export type CollectorTabId = "worldbank" | "naver" | "upload" | "news";

interface Step2CollectProps {
  project: InquiryProject;
  initialTab?: CollectorTabId;
  onUpdate: (updater: (prev: InquiryProject) => InquiryProject) => void;
  onNext: () => void;
}

interface ApiStatusResponse {
  enabled: boolean;
  configured: boolean;
  mode: "live" | "disabled" | "missing_keys";
  message: string;
}

const AGE_OPTIONS = [
  { code: "1", label: "0~12세" },
  { code: "2", label: "13~18세" },
  { code: "3", label: "19~24세" },
  { code: "4", label: "25~29세" },
  { code: "5", label: "30~34세" },
  { code: "6", label: "35~39세" },
  { code: "7", label: "40~44세" },
  { code: "8", label: "45~49세" },
  { code: "9", label: "50~54세" },
  { code: "10", label: "55~59세" },
  { code: "11", label: "60세 이상" },
];

const WB_CATEGORIES: Array<"전체" | WorldBankCategory> = [
  "전체",
  "인구·사회",
  "의학·보건",
  "경제·경영",
  "환경·에너지",
  "과학·기술",
];

function getIsoOffsetDays(offsetDays: number): string {
  const dt = new Date(Date.now() + offsetDays * 24 * 60 * 60 * 1000);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const d = String(dt.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function Step2Collect({
  project,
  initialTab,
  onUpdate,
  onNext,
}: Step2CollectProps) {
  const [activeTab, setActiveTab] = useState<CollectorTabId>(
    initialTab ?? "worldbank"
  );
  const [apiStatus, setApiStatus] = useState<ApiStatusResponse | null>(null);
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

  // 2. 네이버 검색어 트렌드 상태
  const [groups, setGroups] = useState<
    Array<{ groupName: string; keywordsText: string }>
  >(() => [
    {
      groupName: project.topic.mainKeyword || "독감",
      keywordsText: [
        project.topic.mainKeyword || "독감",
        ...project.topic.relatedKeywords,
      ]
        .filter(Boolean)
        .join(", "),
    },
  ]);
  const [startDate, setStartDate] = useState(() => getIsoOffsetDays(-90));
  const [endDate, setEndDate] = useState(() => getIsoOffsetDays(-1));
  const [timeUnit, setTimeUnit] = useState<"date" | "week" | "month">("date");
  const [gender, setGender] = useState<"" | "m" | "f">("");
  const [device, setDevice] = useState<"" | "pc" | "mo">("");
  const [selectedAges, setSelectedAges] = useState<string[]>([]);
  const [trendLoading, setTrendLoading] = useState(false);
  const [trendError, setTrendError] = useState<string | null>(null);

  // 3. 뉴스 검색 상태
  const [newsQuery, setNewsQuery] = useState(
    project.dataset.newsSearchQuery || project.topic.mainKeyword || ""
  );
  const [newsSort, setNewsSort] = useState<"sim" | "date">("sim");
  const [newsLoading, setNewsLoading] = useState(false);
  const [newsError, setNewsError] = useState<string | null>(null);

  // 4. CSV / XLSX / 구글 트렌드 / 붙여넣기 상태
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

  useEffect(() => {
    fetch("/api/naver/status")
      .then((r) => r.json())
      .then((data: ApiStatusResponse) => {
        setApiStatus(data);
        if (!initialTab && data.enabled) {
          setActiveTab("naver");
        }
      })
      .catch(() => {
        setApiStatus({
          enabled: false,
          configured: false,
          mode: "disabled",
          message: "서버 API 상태를 확인하지 못했습니다.",
        });
      });
  }, [initialTab]);

  const filteredWbIndicators = useMemo(() => {
    if (wbCategory === "전체") return WORLD_BANK_INDICATORS;
    return WORLD_BANK_INDICATORS.filter((i) => i.category === wbCategory);
  }, [wbCategory]);

  const selectedWbSpec: WorldBankIndicatorSpec | undefined = useMemo(
    () => WORLD_BANK_INDICATORS.find((i) => i.id === wbIndicatorId),
    [wbIndicatorId]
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

  // 네이버 검색어 트렌드 API 호출
  const handleFetchNaverTrend = async () => {
    setTrendError(null);
    const parsedGroups = groups
      .map((g) => ({
        groupName: g.groupName.trim(),
        keywords: g.keywordsText
          .split(",")
          .map((k) => k.trim())
          .filter(Boolean),
      }))
      .filter((g) => g.groupName && g.keywords.length > 0);

    if (parsedGroups.length === 0) {
      setTrendError("최소 1개 이상의 주제어와 검색어를 입력해 주세요.");
      return;
    }

    setTrendLoading(true);
    try {
      const res = await fetch("/api/naver/trend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          startDate,
          endDate,
          timeUnit,
          keywordGroups: parsedGroups,
          device,
          gender,
          ages: selectedAges.length > 0 ? selectedAges : undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setTrendError(
          json.message ||
            "네이버 검색어 트렌드 데이터를 가져오지 못했습니다."
        );
        return;
      }

      const results = json.data.results as Array<{
        title: string;
        keywords: string[];
        data: Array<{ period: string; ratio: number }>;
      }>;

      const series: DataSeries[] = results.map((r, idx) => ({
        id: `naver-${idx}-${r.title}`,
        name: `${r.title} (상대 관심도)`,
        unit: "관심도 지수(0~100)",
        metricKind: "search_trend_ratio",
        nonNegative: true,
        keywords: r.keywords,
        points: r.data.map((pt) => ({ date: pt.period, value: pt.ratio })),
      }));

      if (series.every((s) => s.points.length < 2)) {
        setTrendError(
          "조회된 기간에 충분한 검색 추이 데이터가 없습니다. 기간이나 검색어를 넓혀 보세요."
        );
        return;
      }

      applyDatasetToProject({
        series,
        source: {
          type: "naver_trend",
          isSample: false,
          sourceLabel: "NAVER API HUB — 검색어 트렌드 API",
          description:
            "조회 기간 중 최대 검색량을 100으로 정규화한 상대적 검색 관심도(실제 검색 횟수 아님).",
          collectedAt: new Date().toISOString(),
          allowCsvExport: false,
          naverQuery: {
            startDate,
            endDate,
            timeUnit,
            keywordGroups: parsedGroups,
            device,
            gender,
            ages: selectedAges,
          },
        },
        recommendedTimeUnit:
          timeUnit === "date" ? "day" : timeUnit === "week" ? "week" : "month",
      });
    } catch {
      setTrendError(
        "네트워크 오류로 검색어 트렌드 요청에 실패했습니다. World Bank 통계나 CSV 업로드 탭을 이용해 보세요."
      );
    } finally {
      setTrendLoading(false);
    }
  };

  // 네이버 뉴스 검색 API 호출
  const handleFetchNews = async () => {
    setNewsError(null);
    const q = newsQuery.trim();
    if (!q) {
      setNewsError("검색할 뉴스 키워드를 입력해 주세요.");
      return;
    }
    setNewsLoading(true);
    try {
      const qs = new URLSearchParams({
        query: q,
        display: "15",
        start: "1",
        sort: newsSort,
      });
      const res = await fetch(`/api/naver/news?${qs.toString()}`);
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setNewsError(json.message || "뉴스 검색 요청에 실패했습니다.");
        return;
      }
      onUpdate((prev) => ({
        ...prev,
        dataset: {
          ...prev.dataset,
          newsArticles: json.data.items as NewsArticle[],
          newsSearchQuery: q,
          newsTotalReported: json.data.totalReported ?? null,
        },
      }));
    } catch {
      setNewsError("네트워크 오류로 뉴스를 조회하지 못했습니다.");
    } finally {
      setNewsLoading(false);
    }
  };

  // CSV / XLSX / 구글 트렌드 업로드 처리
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
            id: "naver",
            label: "네이버 검색어 트렌드",
            icon: Search,
          },
          {
            id: "upload",
            label: "CSV · 엑셀 / 구글 트렌드",
            icon: FileSpreadsheet,
          },
          {
            id: "news",
            label: "관련 뉴스 검색",
            icon: Newspaper,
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

      {/* 탭 2: 네이버 검색어 트렌드 API */}
      {activeTab === "naver" && (
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
          {apiStatus && !apiStatus.enabled && (
            <div className="flex items-start justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <div className="space-y-1">
                  <div className="font-bold">
                    현재 서버에 네이버 API 키가 비활성화되어 있습니다
                  </div>
                  <p>
                    API 키 없이 네이버 트렌드를 쓰려면{" "}
                    <a
                      href="https://datalab.naver.com/keyword/trendSearch.naver"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-indigo-700 underline"
                    >
                      네이버 데이터랩 웹사이트
                    </a>
                    에서 엑셀을 받아 <strong>&lsquo;CSV·엑셀&rsquo;</strong> 탭에 올리거나, 왼쪽 <strong>&lsquo;World Bank 실제 통계&rsquo;</strong> 탭을 바로 이용해 보세요.
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="flex items-start gap-2 rounded-lg border border-indigo-100 bg-indigo-50/60 px-3.5 py-2.5 text-xs text-indigo-950">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
            <span>
              검색어 트렌드 지수(0~100)는 실제 검색 횟수가 아닌 <strong>상대적 관심도</strong>입니다. 여러 키워드 비교 시 아래에서 함께 추가해 한 번에 조회하세요.
            </span>
          </div>

          {/* 주제어 묶음 */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-sm font-bold text-slate-900">
                검색어 주제 묶음 (최대 5개 동시 비교)
              </label>
              {groups.length < 5 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setGroups((prev) => [
                      ...prev,
                      { groupName: "", keywordsText: "" },
                    ])
                  }
                >
                  <Plus className="h-3.5 w-3.5" />
                  비교 키워드 추가
                </Button>
              )}
            </div>

            {groups.map((g, idx) => (
              <div
                key={idx}
                className="grid gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3 sm:grid-cols-12"
              >
                <div className="sm:col-span-4">
                  <label className="block text-xs font-medium text-slate-600">
                    주제어 {idx + 1}
                  </label>
                  <Input
                    className="mt-1 h-8 text-xs"
                    placeholder="예: 전기차"
                    value={g.groupName}
                    onChange={(e) => {
                      const val = e.target.value;
                      setGroups((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? {
                                ...item,
                                groupName: val,
                                keywordsText:
                                  item.keywordsText === item.groupName
                                    ? val
                                    : item.keywordsText,
                              }
                            : item
                        )
                      );
                    }}
                  />
                </div>
                <div className="sm:col-span-7">
                  <label className="block text-xs font-medium text-slate-600">
                    유사 검색어 (쉼표 구분)
                  </label>
                  <Input
                    className="mt-1 h-8 text-xs"
                    placeholder="예: 전기차, EV, 전기자동차"
                    value={g.keywordsText}
                    onChange={(e) => {
                      const val = e.target.value;
                      setGroups((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, keywordsText: val } : item
                        )
                      );
                    }}
                  />
                </div>
                <div className="flex items-end justify-end sm:col-span-1">
                  {groups.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-slate-500 hover:text-rose-600"
                      onClick={() =>
                        setGroups((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label="주제어 삭제"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                시작일
              </label>
              <Input
                type="date"
                className="mt-1 text-xs"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                종료일
              </label>
              <Input
                type="date"
                className="mt-1 text-xs"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                단위
              </label>
              <select
                className="mt-1 flex h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
                value={timeUnit}
                onChange={(e) =>
                  setTimeUnit(e.target.value as "date" | "week" | "month")
                }
              >
                <option value="date">일간</option>
                <option value="week">주간</option>
                <option value="month">월간</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                성별 (선택)
              </label>
              <select
                className="mt-1 flex h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
                value={gender}
                onChange={(e) => setGender(e.target.value as "" | "m" | "f")}
              >
                <option value="">전체</option>
                <option value="f">여성</option>
                <option value="m">남성</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                기기 (선택)
              </label>
              <select
                className="mt-1 flex h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
                value={device}
                onChange={(e) => setDevice(e.target.value as "" | "pc" | "mo")}
              >
                <option value="">전체</option>
                <option value="mo">모바일</option>
                <option value="pc">PC</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-slate-500">빠른 기간:</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setStartDate(getIsoOffsetDays(-30));
                setEndDate(getIsoOffsetDays(-1));
                setTimeUnit("date");
              }}
            >
              최근 30일
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setStartDate(getIsoOffsetDays(-90));
                setEndDate(getIsoOffsetDays(-1));
                setTimeUnit("date");
              }}
            >
              최근 90일
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setStartDate(getIsoOffsetDays(-365));
                setEndDate(getIsoOffsetDays(-1));
                setTimeUnit("week");
              }}
            >
              최근 1년 (주간)
            </Button>
          </div>

          <details className="rounded-lg border border-slate-200 bg-slate-50/60 px-3.5 py-2 text-xs">
            <summary className="cursor-pointer font-semibold text-slate-700">
              연령대 세부 필터 (선택 사항)
            </summary>
            <div className="mt-2 flex flex-wrap gap-1.5 pb-1">
              {AGE_OPTIONS.map((age) => {
                const active = selectedAges.includes(age.code);
                return (
                  <button
                    key={age.code}
                    type="button"
                    onClick={() =>
                      setSelectedAges((prev) =>
                        active
                          ? prev.filter((c) => c !== age.code)
                          : [...prev, age.code]
                      )
                    }
                    className={`rounded-md border px-2 py-1 text-xs cursor-pointer ${
                      active
                        ? "border-teal-600 bg-teal-600 text-white"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    {age.label}
                  </button>
                );
              })}
            </div>
          </details>

          {trendError && (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
            >
              {trendError}
            </div>
          )}

          <Button
            type="button"
            onClick={handleFetchNaverTrend}
            disabled={trendLoading}
          >
            <Search className="h-4 w-4" />
            {trendLoading ? "데이터 조회 중..." : "네이버 검색어 트렌드 조회"}
          </Button>
        </div>
      )}

      {/* 탭 3: CSV / XLSX / 구글 트렌드 업로드 및 붙여넣기 */}
      {activeTab === "upload" && (
        <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-teal-200 bg-teal-50/60 px-3.5 py-2.5 text-xs text-teal-950">
            <span>
              <strong>구글 트렌드 CSV 자동 지원:</strong> 상단 메타데이터와 <code>&lt;1</code> 값을 자동 보정합니다. 기상청·빅카인즈·네이버 데이터랩 엑셀도 바로 올릴 수 있습니다.
            </span>
            <a
              href="https://trends.google.co.kr"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-1 font-semibold text-teal-800 hover:underline"
            >
              구글 트렌드 열기
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                1) CSV · XLSX 파일 업로드
              </h2>
              <label className="mt-2.5 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-7 text-center transition-colors hover:border-indigo-400 hover:bg-indigo-50/30">
                <Upload className="h-7 w-7 text-indigo-600" />
                <span className="mt-2 text-sm font-medium text-slate-800">
                  파일 선택하기 (.csv, .xlsx, .tsv)
                </span>
                <span className="mt-1 text-xs text-slate-500">
                  구글 트렌드 multiTimeline.csv · 기상청 · 빅카인즈 · 공공데이터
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

      {/* 탭 4: 관련 뉴스 검색 */}
      {activeTab === "news" && (
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs text-slate-600">
            관심도나 지표가 급변한 시점의 사회적 사건을 확인하기 위해 관련 뉴스 원문 링크를 검색합니다. (조회 결과는 해당 기간 전체 기사 수가 아닙니다.)
          </p>

          <div className="flex flex-wrap gap-2">
            <Input
              className="max-w-md"
              placeholder="관련 뉴스 검색어 (예: 출산율 대책, 전기차 보조금)"
              value={newsQuery}
              onChange={(e) => setNewsQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleFetchNews();
                }
              }}
            />
            <select
              className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
              value={newsSort}
              onChange={(e) => setNewsSort(e.target.value as "sim" | "date")}
            >
              <option value="sim">관련도순</option>
              <option value="date">최신순</option>
            </select>
            <Button type="button" onClick={handleFetchNews} disabled={newsLoading}>
              <Newspaper className="h-4 w-4" />
              {newsLoading ? "검색 중..." : "뉴스 검색"}
            </Button>
          </div>

          {newsError && (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
            >
              {newsError}
            </div>
          )}

          {project.dataset.newsArticles.length > 0 && (
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              {project.dataset.newsArticles.map((art) => (
                <div key={art.id} className="p-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <h4 className="text-sm font-semibold text-slate-900">
                      {art.title}
                    </h4>
                    <span className="shrink-0 font-mono text-xs text-slate-500">
                      {art.pubDateIso || art.pubDate}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">{art.description}</p>
                  {(art.originallink || art.link) && (
                    <a
                      href={art.originallink || art.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline"
                    >
                      원문 보기
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              ))}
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
