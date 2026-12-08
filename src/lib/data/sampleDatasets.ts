/**
 * 학습용 가상 데이터셋 모음 (API 키 없이도 모든 미적분 탐구 기능 체험 가능)
 *
 * 원칙:
 * - 모든 데이터셋에 isSample: true 및 '학습용 가상 데이터' 표기를 강제합니다.
 * - API 오류 시 실제 데이터인 것처럼 자동 대체하지 않고, 사용자가 명시적으로 선택할 때만 불러옵니다.
 */

import type { DataSeries, NewsArticle, TimeUnit } from "./types";

export interface SampleDatasetDefinition {
  id: string;
  title: string;
  careerField: string;
  badge: "학습용 가상 데이터";
  summary: string;
  recommendedDegree: 1 | 2 | 3 | 4;
  recommendedTimeUnit: TimeUnit;
  suggestedKeyword: string;
  series: DataSeries[];
  sampleNews: NewsArticle[];
  suggestedQuestions: string[];
}

function addDaysIso(startIso: string, days: number): string {
  const [y, m, d] = startIso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

/** 결정론적 작은 노이즈(재현 가능한 테스트 및 자연스러운 산점도용) */
function deterministicJitter(idx: number, amplitude: number): number {
  const val = Math.sin(idx * 2.17 + 0.4) * 0.65 + Math.cos(idx * 3.71) * 0.35;
  return Number((val * amplitude).toFixed(2));
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export const SAMPLE_DATASETS: SampleDatasetDefinition[] = [
  // 1. 감염병 관심도 증가 및 감소 (의학·보건)
  {
    id: "sample-flu-wave",
    title: "독감(인플루엔자) 유행기 검색 관심도 변화",
    careerField: "의학·보건",
    badge: "학습용 가상 데이터",
    summary:
      "겨울철 독감 유행 시작부터 정점 도달, 완화까지의 30일간 상대 검색 관심도(0~100)를 구성한 학습용 가상 데이터입니다.",
    recommendedDegree: 3,
    recommendedTimeUnit: "day",
    suggestedKeyword: "독감",
    series: [
      {
        id: "flu-main",
        name: "독감 (상대 관심도)",
        unit: "관심도 지수(0~100)",
        metricKind: "search_trend_ratio",
        nonNegative: true,
        keywords: ["독감", "인플루엔자", "독감 증상"],
        points: Array.from({ length: 31 }, (_, i) => {
          // 0~30일: 완만한 시작 -> 10~14일 급증 -> 18일 부근 정점(100) -> 30일 완화
          const base =
            16 +
            90 * Math.exp(-Math.pow((i - 17.5) / 8.2, 2)) -
            0.35 * Math.max(0, i - 20);
          const v = i === 18 ? 100 : clamp(base + deterministicJitter(i, 3.2), 8, 99);
          return { date: addDaysIso("2025-11-15", i), value: Number(v.toFixed(1)) };
        }),
      },
      {
        id: "flu-vaccine",
        name: "독감 예방접종 (비교)",
        unit: "관심도 지수(0~100)",
        metricKind: "search_trend_ratio",
        nonNegative: true,
        keywords: ["독감 예방접종", "독감 백신"],
        points: Array.from({ length: 31 }, (_, i) => {
          const base = 18 + 58 * Math.exp(-Math.pow((i - 11) / 8.8, 2));
          const v = clamp(base + deterministicJitter(i + 5, 2.5), 10, 82);
          return { date: addDaysIso("2025-11-15", i), value: Number(v.toFixed(1)) };
        }),
      },
    ],
    sampleNews: [
      {
        id: "sn-flu-1",
        title: "[학습용 예시] 질병관리청, 동절기 독감 유행주의보 발령",
        description: "학습용 가상 뉴스 이벤트입니다. 유행주의보 발령 직후 예방접종 및 초기 증상 검색 관심도가 가파르게 상승하는 구간과 비교해 보세요.",
        pubDate: "2025-11-24",
        pubDateIso: "2025-11-24",
        originallink: "",
        link: "",
        isSample: true,
      },
      {
        id: "sn-flu-2",
        title: "[학습용 예시] 학생층 중심으로 독감 의사환자 분율 정점 기록",
        description: "학습용 가상 뉴스 이벤트입니다. 관심도 최댓값 시점과 증가율이 최대였던 시점이 어떻게 다른지 탐구해 보세요.",
        pubDate: "2025-12-03",
        pubDateIso: "2025-12-03",
        originallink: "",
        link: "",
        isSample: true,
      },
    ],
    suggestedQuestions: [
      "독감 관심도가 가장 높았던 시점과 가장 빠르게 증가한 시점은 며칠 차이가 나는가?",
      "독감 예방접종 관심도와 독감 증상 관심도 곡선 사이의 넓이는 어떤 의미를 갖는가?",
    ],
  },

  // 2. 신기술 발표 이후 관심도 변화 (컴퓨터·AI)
  {
    id: "sample-ai-launch",
    title: "생성형 AI 신모델 발표 전후 관심도 변화",
    careerField: "컴퓨터·AI",
    badge: "학습용 가상 데이터",
    summary:
      "차세대 생성형 AI 모델 공개를 전후한 25일간의 관심도 급등과 안정화 추이를 담은 학습용 가상 데이터입니다.",
    recommendedDegree: 3,
    recommendedTimeUnit: "day",
    suggestedKeyword: "생성형 AI",
    series: [
      {
        id: "ai-main",
        name: "생성형 AI (상대 관심도)",
        unit: "관심도 지수(0~100)",
        metricKind: "search_trend_ratio",
        nonNegative: true,
        keywords: ["생성형 AI", "AI 신모델"],
        points: Array.from({ length: 25 }, (_, i) => {
          const base =
            22 +
            76 * Math.exp(-Math.pow((i - 10) / 6.5, 2)) +
            0.55 * i;
          const v = i === 10 ? 100 : clamp(base + deterministicJitter(i + 2, 2.8), 15, 98);
          return { date: addDaysIso("2026-03-01", i), value: Number(v.toFixed(1)) };
        }),
      },
    ],
    sampleNews: [
      {
        id: "sn-ai-1",
        title: "[학습용 예시] 차세대 멀티모달 생성형 AI 모델 전격 공개",
        description: "학습용 가상 뉴스 이벤트입니다. 발표일 전후로 순간변화율의 부호가 어떻게 변하는지 확인해 보세요.",
        pubDate: "2026-03-10",
        pubDateIso: "2026-03-10",
        originallink: "",
        link: "",
        isSample: true,
      },
    ],
    suggestedQuestions: [
      "신모델 발표 직전과 발표 직후 7일간의 누적 관심도(정적분)는 얼마나 차이가 나는가?",
      "이차함수와 삼차함수 중 관심도의 완만한 안정화 구간을 더 잘 설명하는 모델은 무엇인가?",
    ],
  },

  // 3. 여름철 기온 변화 (환경·에너지)
  {
    id: "sample-summer-temp",
    title: "여름철(6~9월) 일 최고기온 변화",
    careerField: "환경·에너지",
    badge: "학습용 가상 데이터",
    summary:
      "초여름부터 한여름 폭염 정점을 지나 초가을로 접어드는 16주간의 주평균 일 최고기온(°C) 학습용 가상 데이터입니다.",
    recommendedDegree: 2,
    recommendedTimeUnit: "week",
    suggestedKeyword: "폭염",
    series: [
      {
        id: "temp-max",
        name: "주평균 일 최고기온",
        unit: "°C",
        metricKind: "temperature",
        nonNegative: false,
        points: Array.from({ length: 16 }, (_, i) => {
          // 0~15주: 8주(8월 초) 부근 34.8°C 정점인 포물선 형태
          const base = -0.145 * Math.pow(i - 7.8, 2) + 34.8;
          const v = base + deterministicJitter(i + 9, 0.75);
          return { date: addDaysIso("2025-06-08", i * 7), value: Number(v.toFixed(1)) };
        }),
      },
    ],
    sampleNews: [
      {
        id: "sn-temp-1",
        title: "[학습용 예시] 전국 대부분 지역 폭염경보 확대… 한낮 35도 육박",
        description: "학습용 가상 뉴스 이벤트입니다. 기온 모델의 꼭짓점(극댓값) 시기와 비교해 보세요.",
        pubDate: "2025-08-03",
        pubDateIso: "2025-08-03",
        originallink: "",
        link: "",
        isSample: true,
      },
    ],
    suggestedQuestions: [
      "기온 상승 속도(°C/주)가 가장 빨랐던 시기는 언제인가?",
      "7월(4~8주)과 8월(8~12주)의 평균 기온을 정적분 평균값 공식으로 비교하면 어떤 차이가 있는가?",
    ],
  },

  // 4. 스포츠 대회 전후 관심도 (체육)
  {
    id: "sample-sports-cup",
    title: "국제 스포츠 대회 전후 검색 관심도",
    careerField: "체육",
    badge: "학습용 가상 데이터",
    summary:
      "국제 스포츠 대회 개막 전 기대감 상승부터 결승전 정점, 폐막 이후 관심도 하락까지 28일간의 학습용 가상 데이터입니다.",
    recommendedDegree: 3,
    recommendedTimeUnit: "day",
    suggestedKeyword: "월드컵",
    series: [
      {
        id: "sports-main",
        name: "국제 스포츠 대회 (상대 관심도)",
        unit: "관심도 지수(0~100)",
        metricKind: "search_trend_ratio",
        nonNegative: true,
        keywords: ["월드컵", "축구 대표팀"],
        points: Array.from({ length: 29 }, (_, i) => {
          const base =
            14 +
            84 * Math.exp(-Math.pow((i - 16) / 7.2, 2)) +
            6 * Math.sin(i * 0.45);
          const v = i === 16 ? 100 : clamp(base + deterministicJitter(i + 3, 2.4), 9, 98);
          return { date: addDaysIso("2026-06-05", i), value: Number(v.toFixed(1)) };
        }),
      },
    ],
    sampleNews: [
      {
        id: "sn-sports-1",
        title: "[학습용 예시] 국제 스포츠 대회 화려한 개막… 조별리그 돌입",
        description: "학습용 가상 뉴스 이벤트입니다. 개막 이후 관심도 증가율을 분석해 보세요.",
        pubDate: "2026-06-12",
        pubDateIso: "2026-06-12",
        originallink: "",
        link: "",
        isSample: true,
      },
      {
        id: "sn-sports-2",
        title: "[학습용 예시] 극적인 결승전 승부로 대회 관심도 최고조",
        description: "학습용 가상 뉴스 이벤트입니다. 폐막 후 급감 구간의 도함수 부호를 확인해 보세요.",
        pubDate: "2026-06-21",
        pubDateIso: "2026-06-21",
        originallink: "",
        link: "",
        isSample: true,
      },
    ],
    suggestedQuestions: [
      "대회 전반기(0~14일)와 후반기(14~28일)의 누적 관심도를 정적분으로 비교해 보자.",
      "실제 데이터와 3차 근사함수 사이의 오차가 가장 큰 날짜는 언제이며 어떤 경기 일정과 겹치는가?",
    ],
  },

  // 5. 시험 기간 전후 검색 관심도 (교육)
  {
    id: "sample-csat-exam",
    title: "수능(대학수학능력시험) 전후 검색 관심도",
    careerField: "교육",
    badge: "학습용 가상 데이터",
    summary:
      "수능 2주 전부터 시험 당일 정점, 가채점·성적 통지 시기까지의 26일간 학습용 가상 데이터입니다.",
    recommendedDegree: 3,
    recommendedTimeUnit: "day",
    suggestedKeyword: "수능",
    series: [
      {
        id: "csat-main",
        name: "수능 (상대 관심도)",
        unit: "관심도 지수(0~100)",
        metricKind: "search_trend_ratio",
        nonNegative: true,
        keywords: ["수능", "수능 등급컷", "수능 시간표"],
        points: Array.from({ length: 26 }, (_, i) => {
          // 14일차(시험 당일) 정점 100, 이후 빠르게 하락하되 22일차 부근 소폭 반등
          const base =
            18 +
            80 * Math.exp(-Math.pow((i - 14) / 5.4, 2)) +
            14 * Math.exp(-Math.pow((i - 22) / 3.0, 2));
          const v = i === 14 ? 100 : clamp(base + deterministicJitter(i + 7, 2.2), 12, 97);
          return { date: addDaysIso("2025-10-30", i), value: Number(v.toFixed(1)) };
        }),
      },
    ],
    sampleNews: [
      {
        id: "sn-csat-1",
        title: "[학습용 예시] 2026학년도 대학수학능력시험 전국 시험장서 일제히 실시",
        description: "학습용 가상 뉴스 이벤트입니다. 시험 당일의 급격한 첨점(뾰족점)을 매끄러운 다항함수로 근사할 때 발생하는 오차를 관찰해 보세요.",
        pubDate: "2025-11-13",
        pubDateIso: "2025-11-13",
        originallink: "",
        link: "",
        isSample: true,
      },
    ],
    suggestedQuestions: [
      "시험 당일처럼 하루 만에 급격히 치솟는 데이터에 다항함수 모델이 갖는 한계는 무엇인가?",
      "시험 전 10일과 시험 후 10일의 누적 관심도를 비교하면 어느 기간이 더 큰가?",
    ],
  },

  // 6. 전기차 관련 장기적 관심도 변화 (환경·에너지 / 공학 — 두 시리즈 비교 지원)
  {
    id: "sample-ev-longterm",
    title: "전기차 vs 하이브리드 24주 장기 관심도 변화",
    careerField: "공학",
    badge: "학습용 가상 데이터",
    summary:
      "보조금 정책 및 배터리 이슈가 맞물린 24주간의 '전기차'와 '하이브리드' 상대 검색 관심도 비교용 가상 데이터입니다. 두 함수 사이의 넓이 탐구에 적합합니다.",
    recommendedDegree: 3,
    recommendedTimeUnit: "week",
    suggestedKeyword: "전기차",
    series: [
      {
        id: "ev-main",
        name: "전기차 (상대 관심도)",
        unit: "관심도 지수(0~100)",
        metricKind: "search_trend_ratio",
        nonNegative: true,
        keywords: ["전기차", "전기차 보조금"],
        points: Array.from({ length: 24 }, (_, i) => {
          // 초반 높음 -> 중반 하락 -> 후반 반등 (교점 발생)
          const base =
            58 +
            26 * Math.cos(i * 0.28) -
            0.4 * i +
            0.05 * Math.pow(i - 12, 2);
          const v = clamp(base + deterministicJitter(i + 11, 2.5), 25, 96);
          return { date: addDaysIso("2025-07-07", i * 7), value: Number(v.toFixed(1)) };
        }),
      },
      {
        id: "hybrid-compare",
        name: "하이브리드 (비교)",
        unit: "관심도 지수(0~100)",
        metricKind: "search_trend_ratio",
        nonNegative: true,
        keywords: ["하이브리드", "하이브리드 자동차"],
        points: Array.from({ length: 24 }, (_, i) => {
          // 초반 낮음 -> 중반 상승하여 전기차를 추월 -> 후반 완만히 유지
          const base = 42 + 2.3 * i - 0.065 * i * i;
          const v = clamp(base + deterministicJitter(i + 19, 2.2), 30, 88);
          return { date: addDaysIso("2025-07-07", i * 7), value: Number(v.toFixed(1)) };
        }),
      },
    ],
    sampleNews: [
      {
        id: "sn-ev-1",
        title: "[학습용 예시] 친환경차 구매 보조금 개편안 발표… 하이브리드 수요 확대",
        description: "학습용 가상 뉴스 이벤트입니다. 두 관심도 곡선이 교차하는 시점을 찾아 구간을 나누어 넓이를 구해 보세요.",
        pubDate: "2025-09-08",
        pubDateIso: "2025-09-08",
        originallink: "",
        link: "",
        isSample: true,
      },
    ],
    suggestedQuestions: [
      "전기차와 하이브리드의 근사함수가 교차하는 시점은 몇 주차이며, 교점 전후로 어느 쪽 관심도가 더 높은가?",
      "두 함수 사이의 넓이를 구할 때 교점을 기준으로 구간을 나누어야 하는 수학적 이유는 무엇인가?",
    ],
  },

  // 7. 검산용 표준 이차함수 실습 데이터: f(x) = -3(x-3)^2 + 30 on [0, 6]
  {
    id: "sample-calculus-benchmark",
    title: "[기초 실습] 표준 포물선 관심도 모델 f(x) = -3(x-3)² + 30",
    careerField: "교육",
    badge: "학습용 가상 데이터",
    summary:
      "도함수 f'(x) = -6x + 18, 최댓값 30 (x = 3), 정적분값 126 (0 ≤ x ≤ 6)을 손으로 정확히 검산해 볼 수 있는 수학적 모델링·미적분 기초 실습 예시 데이터입니다.",
    recommendedDegree: 2,
    recommendedTimeUnit: "day",
    suggestedKeyword: "미적분 실습",
    series: [
      {
        id: "benchmark-quad",
        name: "표준 포물선 관심도 (실습용)",
        unit: "관심도 지수",
        metricKind: "search_trend_ratio",
        nonNegative: true,
        points: Array.from({ length: 7 }, (_, x) => ({
          date: addDaysIso("2026-05-01", x),
          value: -3 * (x - 3) * (x - 3) + 30,
        })),
      },
    ],
    sampleNews: [],
    suggestedQuestions: [
      "도함수 f'(x) = -6x + 18의 부호를 이용하여 증가 구간과 감소 구간을 구해 보자.",
      "x = 0부터 x = 6까지의 정적분값 126과 실제 7개 데이터 값의 합계는 왜 차이가 날까?",
    ],
  },
];

export function getSampleDatasetById(id: string): SampleDatasetDefinition | undefined {
  return SAMPLE_DATASETS.find((d) => d.id === id);
}
