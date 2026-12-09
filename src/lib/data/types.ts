/**
 * MDLAB 전체 8단계 탐구 프로젝트 도메인 타입 정의
 */

export type StepId =
  | "topic"
  | "collect"
  | "visualize"
  | "modeling"
  | "derivative"
  | "integral"
  | "summary"
  | "report";

export type TimeUnit = "day" | "week" | "month" | "year";

export type DataSourceType =
  | "sample"
  | "csv"
  | "xlsx"
  | "paste"
  | "naver_trend"
  | "world_bank"
  | "owid";

export type MetricKind =
  | "search_trend_ratio" // 네이버 검색어 트렌드 상대 관심도 (0~100, 검색 횟수 아님)
  | "temperature" // 기온 (°C, 음수 가능)
  | "count" // 건수·수량 (비음수)
  | "rate" // 비율·지수
  | "custom";

export interface RawTimePoint {
  /** ISO 형식 날짜 문자열 (YYYY-MM-DD) */
  date: string;
  /** 수치 값 */
  value: number;
}

export interface DataSeries {
  id: string;
  name: string;
  unit: string;
  metricKind: MetricKind;
  /** 음수가 나올 수 없는 지표인지 여부 */
  nonNegative: boolean;
  /** 네이버 검색어 트렌드의 유사 검색어 목록 등 */
  keywords?: string[];
  points: RawTimePoint[];
}

export interface NewsArticle {
  id: string;
  title: string;
  description: string;
  pubDate: string;
  /** ISO 날짜 YYYY-MM-DD (파싱 가능한 경우) */
  pubDateIso: string | null;
  originallink: string;
  link: string;
  /** 샘플 모드 여부 */
  isSample?: boolean;
}

export interface DataSourceMetadata {
  type: DataSourceType;
  /** 학습용 가상 데이터 여부 — true일 때 항상 UI와 보고서에 명시 */
  isSample: boolean;
  sourceLabel: string;
  description: string;
  collectedAt: string;
  /** CSV 내보내기 허용 여부 (원본 출처 약관 준수) */
  allowCsvExport: boolean;
  /** 네이버 API 조회 조건 기록 (보고서 자동 삽입용) */
  naverQuery?: {
    startDate: string;
    endDate: string;
    timeUnit: "date" | "week" | "month";
    keywordGroups: Array<{ groupName: string; keywords: string[] }>;
    device?: "" | "pc" | "mo";
    gender?: "" | "m" | "f";
    ages?: string[];
  };
  /** 업로드 파일명 등 */
  fileName?: string;
  /** World Bank 조회 조건 기록 (보고서 자동 삽입용) */
  worldBankQuery?: {
    indicatorId: string;
    indicatorLabel: string;
    countries: Array<{ code: string; name: string }>;
    startYear: number;
    endYear: number;
  };
  /** Our World in Data 조회 조건 기록 (보고서 자동 삽입용) */
  owidQuery?: {
    slug: string;
    title: string;
    entities: string[];
    startYear: number;
    endYear: number;
    column?: string;
  };
}

export interface IndexedDataPoint {
  date: string;
  /** 선택한 첫 날짜부터의 경과 시간 */
  x: number;
  y: number;
  index: number;
}

export interface ModelingConfig {
  degree: 1 | 2 | 3 | 4;
  displayDecimals: 2 | 3 | 4;
  /** 학생 검증 기준: 반올림된 표시 수식 기준 vs 고정밀 회귀 계수 기준 */
  calculationMode: "rounded" | "exact";
  /** 수동 모델링 모드 활성화 여부 */
  manualMode: boolean;
  /** 수동 모델링 계수 (오름차순 c0 + c1*x + ...) */
  manualCoeffs: number[];
  /** 두 함수 비교(넓이 탐구 등)를 위한 보조 시리즈 차수 */
  comparisonDegree: 1 | 2 | 3 | 4;
  /** 학생 작성: 이 다항함수를 선택한 이유 */
  selectionReason: string;
}

export interface DerivativeLabState {
  /** 탐구 A: 평균변화율 */
  avgRate: {
    x1: number;
    x2: number;
    studentAnswer: string;
    verified: boolean | null;
    hintLevel: number;
    interpretation: string;
  };
  /** 탐구 B: 순간변화율 */
  instRate: {
    x0: number;
    studentAnswer: string;
    verified: boolean | null;
    hintLevel: number;
    unitAndMeaning: string;
  };
  /** 탐구 C: 도함수와 증가·감소 */
  derivativeExpr: {
    studentInput: string;
    verified: boolean | null;
    hintLevel: number;
    monotonicityNote: string;
    extremaNote: string;
  };
  /** 탐구 D: 변화 속도의 최댓값 vs 관심도 최댓값 */
  maxChangeRate: {
    studentMaxX: string;
    studentMaxXVerified: boolean | null;
    studentFastestX: string;
    studentFastestXVerified: boolean | null;
    hintLevel: number;
    distinctionNote: string;
  };
}

export interface IntegralLabState {
  a: number;
  b: number;
  studentIntegralAnswer: string;
  verified: boolean | null;
  hintLevel: number;
  calculationProcess: string;
  interpretation: string;
  /** 추가 탐구: 두 번째 기간 비교 */
  comparePeriod: {
    enabled: boolean;
    a2: number;
    b2: number;
    comparisonNote: string;
  };
  /** 추가 탐구: 두 함수 사이의 넓이 */
  betweenCurves: {
    enabled: boolean;
    studentAreaAnswer: string;
    verified: boolean | null;
    note: string;
  };
}

export interface SummaryState {
  selectedQuestions: string[];
  questionAnswers: Record<string, string>;
  realWorldConnection: string;
  modelLimitations: string;
  conclusion: string;
}

export interface ReportState {
  reportTitle: string;
  /** 개인정보를 서버에 저장하지 않으며 로컬 인쇄 헤더용으로만 선택 입력 */
  authorLabel: string;
  classLabel: string;
  /** 인쇄/PDF용 최신 차트 스냅샷 Data URL (로컬 메모리/세션용) */
  chartSnapshots: {
    rawChart?: string;
    modelChart?: string;
    derivativeChart?: string;
    integralChart?: string;
  };
}

export interface InquiryProject {
  id: string;
  version: number;
  createdAt: string;
  updatedAt: string;
  currentStep: StepId;

  /** 1단계: 탐구 주제 */
  topic: {
    title: string;
    careerField: string;
    mainKeyword: string;
    relatedKeywords: string[];
    motivation: string;
    researchQuestions: string[];
  };

  /** 2단계: 수집 데이터 */
  dataset: {
    source: DataSourceMetadata | null;
    series: DataSeries[];
    primarySeriesId: string | null;
    comparisonSeriesId: string | null;
    newsArticles: NewsArticle[];
    newsSearchQuery: string;
    newsTotalReported: number | null;
  };

  /** 3단계: 데이터 시각화 및 구간 선택 */
  visualization: {
    chartType: "line" | "scatter" | "both";
    timeUnit: TimeUnit;
    /** 분석 구간 시작/종료 날짜 (null이면 전체 기간) */
    rangeStartDate: string | null;
    rangeEndDate: string | null;
    observationNote: string;
  };

  /** 4단계: 다항함수 모델링 */
  modeling: ModelingConfig;

  /** 5단계: 미분 탐구 */
  derivativeLab: DerivativeLabState;

  /** 6단계: 정적분 탐구 */
  integralLab: IntegralLabState;

  /** 7단계: 탐구 결과 정리 */
  summary: SummaryState;

  /** 8단계: 탐구보고서 */
  report: ReportState;
}
