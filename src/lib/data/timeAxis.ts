/**
 * 날짜 파싱 및 경과 시간 독립변수(x) 변환 유틸리티
 *
 * - 불규칙한 날짜 간격도 실제 시간 차이(일/주/개월)를 그대로 x 좌표에 반영합니다.
 * - 선택한 구간의 첫 날짜를 x = 0 으로 정의하고 단위를 명확히 제공합니다.
 */

import type { IndexedDataPoint, RawTimePoint, TimeUnit } from "./types";

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * 다양한 날짜 문자열 또는 Date 객체를 UTC 자정 기준 YYYY-MM-DD 문자열로 파싱합니다.
 */
export function parseFlexibleDate(input: unknown): string | null {
  if (input === null || input === undefined) return null;

  if (input instanceof Date) {
    if (Number.isNaN(input.getTime())) return null;
    const y = input.getUTCFullYear();
    const m = String(input.getUTCMonth() + 1).padStart(2, "0");
    const d = String(input.getUTCDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  // Excel 시리얼 날짜 번호 (예: 45292 -> 2024-01-01)
  if (typeof input === "number" && Number.isFinite(input) && input > 20000 && input < 80000) {
    const excelEpoch = Date.UTC(1899, 11, 30);
    const dt = new Date(excelEpoch + Math.round(input) * MS_PER_DAY);
    return parseFlexibleDate(dt);
  }

  const str = String(input).trim();
  if (!str) return null;

  // YYYY-MM-DD, YYYY/MM/DD, YYYY.MM.DD (선택적 시간 포함)
  const ymd = str.match(
    /^(\d{4})[-./년\s]+(\d{1,2})[-./월\s]+(\d{1,2})일?(?:[T\s].*)?$/
  );
  if (ymd) {
    const y = Number(ymd[1]);
    const m = Number(ymd[2]);
    const d = Number(ymd[3]);
    return validateYMD(y, m, d);
  }

  // YYYYMMDD (8자리 숫자)
  const compact = str.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (compact) {
    return validateYMD(Number(compact[1]), Number(compact[2]), Number(compact[3]));
  }

  // YYYY-MM (월별 데이터 -> 해당 월 1일로 정규화)
  const ym = str.match(/^(\d{4})[-./년\s]+(\d{1,2})월?$/);
  if (ym) {
    return validateYMD(Number(ym[1]), Number(ym[2]), 1);
  }

  // RFC2822 / ISO 표준 문자열 (예: 네이버 뉴스 pubDate)
  const parsedMs = Date.parse(str);
  if (!Number.isNaN(parsedMs)) {
    const dt = new Date(parsedMs);
    // 한국 표준시(+09:00) 보정된 날짜 추출
    const kst = new Date(dt.getTime() + 9 * 60 * 60 * 1000);
    const y = kst.getUTCFullYear();
    const m = String(kst.getUTCMonth() + 1).padStart(2, "0");
    const d = String(kst.getUTCDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  return null;
}

function validateYMD(y: number, m: number, d: number): string | null {
  if (y < 1900 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/**
 * YYYY-MM-DD 문자열을 UTC 타임스탬프(ms)로 변환합니다.
 */
export function isoDateToUtcMs(isoDate: string): number {
  const [y, m, d] = isoDate.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

/**
 * 두 ISO 날짜 사이의 경과 시간을 지정한 단위(day/week/month/year)로 계산합니다.
 */
export function elapsedTimeBetween(
  baseIsoDate: string,
  targetIsoDate: string,
  unit: TimeUnit
): number {
  const diffDays =
    (isoDateToUtcMs(targetIsoDate) - isoDateToUtcMs(baseIsoDate)) / MS_PER_DAY;
  if (unit === "day") return diffDays;
  if (unit === "week") return Number((diffDays / 7).toFixed(6));
  const [by, bm, bd] = baseIsoDate.split("-").map(Number);
  const [ty, tm, td] = targetIsoDate.split("-").map(Number);
  if (unit === "year") {
    if (bm === tm && bd === td) {
      return ty - by;
    }
    return Number((diffDays / 365.25).toFixed(6));
  }
  // month: 평균 1개월(30.4375일) 기준, 단 매월 같은 일자 데이터는 정확한 월 차이로 맞춤
  if (bd === td) {
    return (ty - by) * 12 + (tm - bm);
  }
  return Number((diffDays / 30.4375).toFixed(6));
}

/**
 * 기준 날짜로부터 x 단위 경과한 날짜(근사)를 YYYY-MM-DD로 변환합니다.
 */
export function addElapsedTimeToDate(
  baseIsoDate: string,
  elapsedX: number,
  unit: TimeUnit
): string {
  if (unit === "year") {
    const [by, bm, bd] = baseIsoDate.split("-").map(Number);
    const wholeYears = Math.round(elapsedX);
    return `${by + wholeYears}-${String(bm).padStart(2, "0")}-${String(bd).padStart(2, "0")}`;
  }
  const baseMs = isoDateToUtcMs(baseIsoDate);
  const days =
    unit === "day"
      ? elapsedX
      : unit === "week"
        ? elapsedX * 7
        : elapsedX * 30.4375;
  const target = new Date(baseMs + Math.round(days) * MS_PER_DAY);
  const y = target.getUTCFullYear();
  const m = String(target.getUTCMonth() + 1).padStart(2, "0");
  const d = String(target.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * 시간 단위의 한글 라벨을 반환합니다.
 */
export function getTimeUnitLabel(unit: TimeUnit): string {
  if (unit === "day") return "일";
  if (unit === "week") return "주";
  if (unit === "month") return "개월";
  return "년";
}

/**
 * 데이터 간격을 보고 적합한 기본 시간 단위를 추천합니다.
 */
export function detectRecommendedTimeUnit(points: readonly RawTimePoint[]): TimeUnit {
  if (points.length < 2) return "day";
  const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date));
  const gaps: number[] = [];
  for (let i = 1; i < sorted.length; i++) {
    const gap =
      (isoDateToUtcMs(sorted[i].date) - isoDateToUtcMs(sorted[i - 1].date)) /
      MS_PER_DAY;
    if (gap > 0) gaps.push(gap);
  }
  if (gaps.length === 0) return "day";
  gaps.sort((a, b) => a - b);
  const median = gaps[Math.floor(gaps.length / 2)];
  if (median >= 330) return "year";
  if (median >= 27) return "month";
  if (median >= 6 && median <= 8) return "week";
  return "day";
}

/**
 * 선택한 날짜 구간에 따라 원시 시계열 데이터를 (x, y) 좌표 배열로 변환합니다.
 * 날짜 간격이 불규칙해도 실제 경과 시간을 정확히 x에 반영합니다.
 */
export function buildIndexedPoints(
  points: readonly RawTimePoint[],
  unit: TimeUnit,
  rangeStartDate?: string | null,
  rangeEndDate?: string | null
): {
  indexed: IndexedDataPoint[];
  baseDate: string | null;
  hasIrregularGaps: boolean;
} {
  const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date));
  const filtered = sorted.filter((pt) => {
    if (rangeStartDate && pt.date < rangeStartDate) return false;
    if (rangeEndDate && pt.date > rangeEndDate) return false;
    return true;
  });

  if (filtered.length === 0) {
    return { indexed: [], baseDate: null, hasIrregularGaps: false };
  }

  const baseDate = filtered[0].date;
  const indexed: IndexedDataPoint[] = filtered.map((pt, idx) => ({
    date: pt.date,
    x: elapsedTimeBetween(baseDate, pt.date, unit),
    y: pt.value,
    index: idx,
  }));

  // 불규칙 간격 여부 확인
  let hasIrregularGaps = false;
  if (indexed.length >= 3) {
    const firstGap = indexed[1].x - indexed[0].x;
    for (let i = 2; i < indexed.length; i++) {
      const gap = indexed[i].x - indexed[i - 1].x;
      if (Math.abs(gap - firstGap) > 1e-3) {
        hasIrregularGaps = true;
        break;
      }
    }
  }

  return { indexed, baseDate, hasIrregularGaps };
}
