"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Database,
  ExternalLink,
  FileSpreadsheet,
  FlaskConical,
  Info,
  Newspaper,
  Plus,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { SAMPLE_DATASETS, type SampleDatasetDefinition } from "@/lib/data/sampleDatasets";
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
import type { DataSeries, InquiryProject, NewsArticle } from "@/lib/data/types";
import { Button } from "@/components/ui/button";
import { Badge, Input, Textarea } from "@/components/ui/form-elements";

interface Step2CollectProps {
  project: InquiryProject;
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

function getIsoOffsetDays(offsetDays: number): string {
  const dt = new Date(Date.now() + offsetDays * 24 * 60 * 60 * 1000);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const d = String(dt.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function Step2Collect({ project, onUpdate, onNext }: Step2CollectProps) {
  const [activeTab, setActiveTab] = useState<"naver" | "upload" | "sample" | "news">(
    "sample"
  );
  const [apiStatus, setApiStatus] = useState<ApiStatusResponse | null>(null);

  // A. 네이버 검색어 트렌드 상태
  const [groups, setGroups] = useState<Array<{ groupName: string; keywordsText: string }>>(() => [
    {
      groupName: project.topic.mainKeyword || "독감",
      keywordsText:
        [project.topic.mainKeyword || "독감", ...project.topic.relatedKeywords]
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

  // B. 뉴스 검색 상태
  const [newsQuery, setNewsQuery] = useState(
    project.dataset.newsSearchQuery || project.topic.mainKeyword || ""
  );
  const [newsSort, setNewsSort] = useState<"sim" | "date">("sim");
  const [newsLoading, setNewsLoading] = useState(false);
  const [newsError, setNewsError] = useState<string | null>(null);

  // C. CSV / XLSX / 붙여넣기 상태
  const [pastedText, setPastedText] = useState("");
  const [uploadedFileName, setUploadedFileName] = useState<string>("");
  const [uploadedBuffer, setUploadedBuffer] = useState<ArrayBuffer | null>(null);
  const [rawTable, setRawTable] = useState<RawTablePreview | null>(null);
  const [dateColIndex, setDateColIndex] = useState<number>(0);
  const [valueColIndices, setValueColIndices] = useState<number[]>([]);
  const [missingStrategy, setMissingStrategy] = useState<MissingValueStrategy>("drop");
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
        if (data.enabled) setActiveTab("naver");
      })
      .catch(() => {
        setApiStatus({
          enabled: false,
          configured: false,
          mode: "disabled",
          message: "서버 API 상태를 확인하지 못했습니다.",
        });
      });
  }, []);

  const applyDatasetToProject = (params: {
    series: DataSeries[];
    source: InquiryProject["dataset"]["source"];
    recommendedTimeUnit?: "day" | "week" | "month";
    recommendedDegree?: 1 | 2 | 3 | 4;
    newsArticles?: NewsArticle[];
    sampleTitle?: string;
    sampleCareer?: string;
    sampleKeyword?: string;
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
        title: prev.topic.title || params.sampleTitle || prev.topic.title,
        careerField:
          prev.topic.title === "" && params.sampleCareer
            ? params.sampleCareer
            : prev.topic.careerField,
        mainKeyword:
          prev.topic.mainKeyword || params.sampleKeyword || primary?.name || "",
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

  // 샘플 데이터 로드
  const handleSelectSample = (sample: SampleDatasetDefinition) => {
    applyDatasetToProject({
      series: sample.series,
      source: {
        type: "sample",
        isSample: true,
        sourceLabel: "학습용 가상 데이터 (MDLAB 기본 제공)",
        description: sample.summary,
        collectedAt: new Date().toISOString(),
        allowCsvExport: true,
      },
      recommendedTimeUnit: sample.recommendedTimeUnit,
      recommendedDegree: sample.recommendedDegree,
      newsArticles: sample.sampleNews,
      sampleTitle: sample.title,
      sampleCareer: sample.careerField,
      sampleKeyword: sample.suggestedKeyword,
    });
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
        // 중요: 오류 시 가상 데이터로 자동 대체하지 않고 오류를 명확히 표시
        setTrendError(
          json.message ||
            "네이버 검색어 트렌드 데이터를 가져오지 못했습니다. (가상 데이터로 자동 대체하지 않습니다)"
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
        setTrendError("조회된 기간에 충분한 검색 추이 데이터가 없습니다. 기간이나 검색어를 넓혀 보세요.");
        return;
      }

      applyDatasetToProject({
        series,
        source: {
          type: "naver_trend",
          isSample: false,
          sourceLabel: "NAVER API HUB — 검색어 트렌드 API",
          description:
            "조회 기간 중 최대 검색량을 100으로 정규화한 상대적 검색 관심도입니다. 실제 검색 횟수가 아닙니다.",
          collectedAt: new Date().toISOString(),
          allowCsvExport: false, // 네이버 API 데이터 재배포 약관 보수적 준수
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
        "네트워크 오류로 검색어 트렌드 요청에 실패했습니다. 잠시 후 다시 시도하거나 CSV/XLSX·학습용 가상 데이터 탭을 이용해 주세요."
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
          `'${file.name}' (시트: ${preview.selectedSheet ?? "기본"})에서 ${preview.rows.length}행을 불러왔습니다. 열을 확인한 뒤 [데이터 적용]을 눌러주세요.`
        );
      } else {
        setUploadedBuffer(null);
        const text = await file.text();
        const preview = parseDelimitedText(text);
        setRawTable(preview);
        setDateColIndex(preview.detectedDateColumn);
        setValueColIndices(preview.detectedNumericColumns.slice(0, 3));
        setUploadStatusMsg(
          `'${file.name}'에서 ${preview.rows.length}행을 인식했습니다. 열을 확인한 뒤 [데이터 적용]을 눌러주세요.`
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
    setUploadStatusMsg(
      `붙여넣기 표에서 ${preview.rows.length}행을 인식했습니다. 아래에서 열을 확인한 뒤 [데이터 적용]을 눌러주세요.`
    );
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
        "유효한 시계열 데이터(최소 2개 이상)를 구성하지 못했습니다. 아래 오류 행 안내를 확인해 주세요."
      );
      return;
    }
    const isXlsx = uploadedFileName.toLowerCase().endsWith(".xlsx");
    applyDatasetToProject({
      series: built.series,
      source: {
        type: uploadedFileName === "붙여넣기 데이터" ? "paste" : isXlsx ? "xlsx" : "csv",
        isSample: false,
        sourceLabel:
          uploadedFileName === "붙여넣기 데이터"
            ? "스프레드시트 직접 붙여넣기 데이터"
            : `사용자 업로드 파일 (${uploadedFileName})`,
        description: `총 ${built.totalRows}행 중 유효 ${built.validRowCount}개 시점 반영 (중복 날짜 ${built.duplicateCount}건)`,
        collectedAt: new Date().toISOString(),
        allowCsvExport: true,
        fileName: uploadedFileName,
      },
    });
    setUploadStatusMsg(
      `데이터 적용 완료! ${built.series.length}개 계열, ${built.validRowCount}개 시점이 프로젝트에 저장되었습니다.`
    );
  };

  const hasDataset =
    project.dataset.series.length > 0 &&
    (project.dataset.series[0]?.points.length ?? 0) >= 2;

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 md:p-6">
      {/* 상단 제목 */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-indigo-600">
            <Database className="h-4 w-4" />
            Step 2 · 실제 데이터 수집
          </div>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">
            탐구할 시계열 데이터 불러오기
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            NAVER API HUB 검색어 트렌드, CSV/엑셀 파일 업로드(빅카인즈·기상청·공공데이터), 또는 학습용 가상 데이터를 선택할 수 있습니다.
          </p>
        </div>
        <Button onClick={onNext} size="lg" disabled={!hasDataset}>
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
                현재 적용된 데이터: {project.dataset.series.map((s) => s.name).join(" vs ")}
              </span>
              <span className="ml-2 text-xs opacity-80">
                ({project.dataset.series[0]?.points.length}개 시점 · 출처: {project.dataset.source.sourceLabel})
              </span>
            </div>
          </div>
          {project.dataset.source.isSample && (
            <Badge variant="amber">학습용 가상 데이터</Badge>
          )}
        </div>
      )}

      {/* 수집 방식 탭 */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          { id: "sample", label: "학습용 가상 데이터 (7종)", icon: FlaskConical },
          { id: "upload", label: "CSV · XLSX 업로드 / 붙여넣기", icon: FileSpreadsheet },
          { id: "naver", label: "네이버 검색어 트렌드 API", icon: Search },
          { id: "news", label: "관련 뉴스 검색 (사회적 배경)", icon: Newspaper },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors cursor-pointer ${
                active
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
              }`}
            >
              <Icon className="h-4 w-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* 탭 1: 학습용 가상 데이터 */}
      {activeTab === "sample" && (
        <div className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div>
              <strong>학습용 가상 데이터 안내:</strong> API 키가 없는 학교 환경에서도 미적분Ⅰ 탐구 전 과정을 체험할 수 있도록 제작한 가상 데이터셋입니다. 실제 통계 발표 자료가 아니므로 보고서에도 &lsquo;학습용 가상 데이터&rsquo;로 자동 표기됩니다.
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {SAMPLE_DATASETS.map((ds) => {
              const isSelected =
                project.dataset.source?.isSample &&
                project.dataset.series[0]?.id === ds.series[0]?.id;
              return (
                <div
                  key={ds.id}
                  className={`flex flex-col justify-between rounded-xl border p-4 transition-colors ${
                    isSelected
                      ? "border-indigo-500 bg-indigo-50/40 ring-1 ring-indigo-500"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="amber">{ds.badge}</Badge>
                      <Badge variant="default">{ds.careerField}</Badge>
                    </div>
                    <h3 className="mt-2.5 text-sm font-bold text-slate-900">
                      {ds.title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                      {ds.summary}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] text-slate-500">
                      <span>시점 {ds.series[0].points.length}개</span>
                      <span>·</span>
                      <span>권장 {ds.recommendedDegree}차 모델</span>
                      {ds.series.length > 1 && (
                        <>
                          <span>·</span>
                          <span className="font-semibold text-teal-700">
                            2개 계열 비교 가능
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant={isSelected ? "teal" : "outline"}
                    size="sm"
                    className="mt-4 w-full"
                    onClick={() => handleSelectSample(ds)}
                  >
                    {isSelected ? "선택됨 (다시 불러오기)" : "이 가상 데이터로 탐구하기"}
                  </Button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 탭 2: CSV / XLSX 업로드 및 붙여넣기 */}
      {activeTab === "upload" && (
        <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-5">
          <div className="grid gap-5 lg:grid-cols-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                1) CSV 또는 XLSX 파일 업로드
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                빅카인즈 기간별 뉴스 통계, 기상청 공개 기상 자료, 공공데이터포털 시계열 파일을 바로 업로드할 수 있습니다.
              </p>
              <label className="mt-3 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-7 text-center transition-colors hover:border-indigo-400 hover:bg-indigo-50/30">
                <Upload className="h-7 w-7 text-indigo-600" />
                <span className="mt-2 text-sm font-medium text-slate-800">
                  CSV 또는 XLSX 파일 선택하기
                </span>
                <span className="mt-1 text-xs text-slate-500">
                  날짜 열과 수치 열이 포함된 표 형식 (.csv, .tsv, .xlsx)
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
                2) 엑셀 / 구글 스프레드시트 데이터 직접 붙여넣기
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                표 영역을 복사(Ctrl+C)한 뒤 아래 입력칸에 붙여넣기(Ctrl+V)하세요. 쉼표(CSV)나 탭(TSV)을 자동 인식합니다.
              </p>
              <Textarea
                className="mt-3 min-h-[120px] font-mono text-xs"
                placeholder={"날짜,관심도,비교지표\n2026-01-01,24.5,18.0\n2026-01-02,31.2,21.4\n2026-01-03,45.0,25.1"}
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
                    <span className="font-medium text-slate-700">엑셀 시트:</span>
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

              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    날짜 열 선택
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
                    누락값 처리 방식
                  </label>
                  <select
                    className="mt-1 flex h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
                    value={missingStrategy}
                    onChange={(e) =>
                      setMissingStrategy(e.target.value as MissingValueStrategy)
                    }
                  >
                    <option value="drop">누락 행 제외 (권장)</option>
                    <option value="interpolate">인접값 선형 보간</option>
                    <option value="zero">0으로 채우기</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    중복 날짜 처리 방식
                  </label>
                  <select
                    className="mt-1 flex h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
                    value={duplicateStrategy}
                    onChange={(e) =>
                      setDuplicateStrategy(e.target.value as DuplicateDateStrategy)
                    }
                  >
                    <option value="average">평균값으로 합치기 (권장)</option>
                    <option value="first">첫 번째 값 유지</option>
                    <option value="last">마지막 값 유지</option>
                    <option value="error">오류로 표시하고 중단</option>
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
                    placeholder="예: 기사 수(건), °C, %"
                  />
                </div>
              </div>

              {/* 여러 수치 열 선택 (비교 가능) */}
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">
                    분석할 수치 열 선택 (복수 선택 시 여러 계열 비교 가능)
                  </span>
                  <label className="flex items-center gap-1.5 text-xs text-slate-600">
                    <input
                      type="checkbox"
                      checked={nonNegative}
                      onChange={(e) => setNonNegative(e.target.checked)}
                    />
                    음수가 나올 수 없는 지표 (음수 예측 시 경고)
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
                            checked ? prev.filter((x) => x !== i) : [...prev, i]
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

              {/* 데이터 미리보기 표 */}
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 text-slate-700">
                    <tr>
                      <th className="px-3 py-2 font-semibold">#</th>
                      {rawTable.headers.map((h, i) => (
                        <th key={i} className="px-3 py-2 font-semibold">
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
                    {rawTable.rows.slice(0, 8).map((row, rIdx) => (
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
                  <div className="font-semibold">
                    검증 안내 ({parseIssues.length}건):
                  </div>
                  <ul className="mt-1 max-h-28 list-disc space-y-0.5 overflow-y-auto pl-4">
                    {parseIssues.slice(0, 15).map((iss, idx) => (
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

      {/* 탭 3: 네이버 검색어 트렌드 API */}
      {activeTab === "naver" && (
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
          {apiStatus && !apiStatus.enabled && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div className="space-y-1">
                <div className="font-bold">실제 NAVER API HUB 연동 비활성 상태</div>
                <p>{apiStatus.message}</p>
                <p className="text-amber-800">
                  오류 시 학습용 가상 데이터를 실제 데이터처럼 자동 대체하지 않습니다. API 키 없이 바로 탐구하려면 위의 <strong>&lsquo;학습용 가상 데이터&rsquo;</strong> 또는 <strong>&lsquo;CSV·XLSX 업로드&rsquo;</strong> 탭을 선택해 주세요.
                </p>
              </div>
            </div>
          )}

          <div className="flex items-start gap-2.5 rounded-xl border border-indigo-200 bg-indigo-50/70 p-3.5 text-xs text-indigo-950">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
            <div className="space-y-1">
              <p>
                <strong>상대적 검색 관심도 안내:</strong> 네이버 검색어 트렌드가 제공하는 값은 실제 검색 횟수가 아니라, 선택한 기간과 주제어 묶음 안에서 가장 많이 검색된 시점을 <strong>100</strong>으로 둔 상대 비율입니다.
              </p>
              <p>
                <strong>키워드 비교 주의:</strong> 여러 키워드를 비교할 때는 반드시 아래에서 <strong>주제어 묶음을 함께 추가해 한 번의 API 요청</strong>으로 조회하세요. 서로 다른 조회에서 정규화된 지수를 직접 비교하면 왜곡이 발생합니다.
              </p>
            </div>
          </div>

          {/* 주제어 묶음 목록 (최대 5개) */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-sm font-bold text-slate-900">
                탐구 키워드 및 비교 주제어 묶음 (최대 5개)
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
                    주제어 이름 {idx + 1}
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
                    유사 검색어 묶음 (쉼표로 구분, 최대 20개)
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

          {/* 기간 및 필터 */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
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
                조회 단위
              </label>
              <select
                className="mt-1 flex h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
                value={timeUnit}
                onChange={(e) =>
                  setTimeUnit(e.target.value as "date" | "week" | "month")
                }
              >
                <option value="date">일간 (date)</option>
                <option value="week">주간 (week)</option>
                <option value="month">월간 (month)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                성별 필터 (선택)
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
                기기 필터 (선택)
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

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-600">빠른 기간:</span>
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
              최근 30일 (일간)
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
              최근 90일 (일간)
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

          {/* 연령대 필터 */}
          <div>
            <span className="text-xs font-semibold text-slate-700">
              연령대 필터 (선택 — 미선택 시 전체 연령)
            </span>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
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
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    {age.label}
                  </button>
                );
              })}
            </div>
          </div>

          {trendError && (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
            >
              {trendError}
            </div>
          )}

          <div className="flex items-center gap-3">
            <Button
              type="button"
              onClick={handleFetchNaverTrend}
              disabled={trendLoading}
            >
              <Search className="h-4 w-4" />
              {trendLoading ? "데이터 조회 중..." : "네이버 검색어 트렌드 조회"}
            </Button>
            <span className="text-xs text-slate-500">
              NAVER API HUB (<code>/search-trend/v1/search</code>) 서버 프록시 경유
            </span>
          </div>
        </div>
      )}

      {/* 탭 4: 관련 뉴스 검색 */}
      {activeTab === "news" && (
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
            <strong>뉴스 검색 활용 및 저작권 안내:</strong> 관심도가 급증하거나 감소한 시점에 어떤 사회적 사건이 있었는지 참고하기 위한 기능입니다. 뉴스 검색 API는 조회 개수·페이지네이션 제한이 있으므로 <strong>조회된 기사 수를 해당 기간의 전체 기사 수로 표현하지 마세요.</strong> 기사 전문을 수집·저장하지 않고 제목·요약과 원문 링크 중심으로 제공합니다.
          </div>

          <div className="flex flex-wrap gap-2">
            <Input
              className="max-w-md"
              placeholder="관련 뉴스 검색어 (예: 독감 유행, 전기차 보조금)"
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
              <option value="date">최신 날짜순</option>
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

          {project.dataset.newsArticles.length > 0 ? (
            <div className="space-y-2.5">
              <div className="text-xs font-semibold text-slate-600">
                표시 중인 참고 기사 {project.dataset.newsArticles.length}건
                {project.dataset.newsArticles.some((a) => a.isSample) && (
                  <Badge variant="amber" className="ml-2">
                    학습용 가상 이벤트
                  </Badge>
                )}
              </div>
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
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      {art.description}
                    </p>
                    {(art.originallink || art.link) && (
                      <a
                        href={art.originallink || art.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline"
                      >
                        원문 기사 열기
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-500">
              아직 조회된 관련 뉴스가 없습니다. API가 활성화된 환경에서 검색하거나, 빅카인즈·언론사 기사를 직접 조사해 7단계 탐구 정리란에 기록할 수 있습니다.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
