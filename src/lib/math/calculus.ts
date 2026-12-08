/**
 * 다항함수 미분·정적분 핵심 해석 엔진
 *
 * - Rolle의 정리 기반 재귀적 실근 탐색 (차수 0~4 다항식의 모든 실근을 누락 없이 탐색)
 * - 평균변화율, 순간변화율, 접선의 방정식
 * - 도함수 부호 변화 기반 증감 구간 및 극대/극소 판정
 * - 닫힌구간 [a, b]의 최댓값·최솟값 (극값 + 양 끝점 비교)
 * - 변화 속도(f'(x))의 최댓값·최솟값 (극값 + 양 끝점 비교)
 * - 부호 있는 정적분 vs 기하학적 넓이(교점 분할)
 * - 두 함수 사이의 넓이 (교점 탐색 및 구간 분할)
 */

import {
  definiteIntegral,
  differentiatePolynomial,
  evaluatePolynomial,
  polynomialDegree,
  secondDerivativePolynomial,
  subtractPolynomials,
  trimPolynomial,
} from "./polynomial";

export interface Point2D {
  x: number;
  y: number;
}

export interface CriticalPointInfo {
  x: number;
  y: number;
  kind: "local_max" | "local_min" | "inflection_saddle";
  leftSlopeSign: -1 | 0 | 1;
  rightSlopeSign: -1 | 0 | 1;
}

export interface MonotonicInterval {
  start: number;
  end: number;
  behavior: "increasing" | "decreasing" | "constant";
}

export interface ExtremumResult {
  x: number;
  y: number;
  isEndpoint: boolean;
  /** 복수의 x에서 동일한 최댓값/최솟값을 가질 때 모두 기록 */
  allLocations: number[];
}

export interface IntervalCalculusAnalysis {
  interval: [number, number];
  coeffs: number[];
  derivativeCoeffs: number[];
  secondDerivativeCoeffs: number[];
  criticalPoints: CriticalPointInfo[];
  monotonicIntervals: MonotonicInterval[];
  endpoints: {
    left: Point2D;
    right: Point2D;
  };
  globalMax: ExtremumResult;
  globalMin: ExtremumResult;
  /** 변화 속도 f'(x) 가 가장 큰 시점 (가장 빠르게 증가하는 시점) */
  fastestIncrease: ExtremumResult;
  /** 변화 속도 f'(x) 가 가장 작은 시점 (가장 빠르게 감소하는 시점) */
  fastestDecrease: ExtremumResult;
}

export interface DefiniteIntegralAnalysis {
  interval: [number, number];
  /** 부호를 갖는 정적분 값 ∫_a^b f(x) dx */
  signedIntegral: number;
  /** 기하학적 넓이 ∫_a^b |f(x)| dx */
  geometricArea: number;
  /** 구간 평균값 (1/(b-a)) ∫_a^b f(x) dx */
  averageValue: number;
  /** (a, b) 내부에서 f(x) = 0 인 점들 */
  rootsInInterval: number[];
  /** 부호가 일정한 부분 구간별 정적분 및 넓이 */
  subIntervals: Array<{
    start: number;
    end: number;
    sign: "positive" | "negative" | "zero";
    signedIntegral: number;
    area: number;
  }>;
}

export interface AreaBetweenCurvesSegment {
  start: number;
  end: number;
  upper: "f" | "g" | "equal";
  /** ∫ (f - g) dx */
  signedDiff: number;
  /** ∫ |f - g| dx */
  area: number;
}

export interface AreaBetweenCurvesAnalysis {
  interval: [number, number];
  intersections: Point2D[];
  /** ∫_a^b (f(x) - g(x)) dx */
  signedDifference: number;
  /** ∫_a^b |f(x) - g(x)| dx */
  totalGeometricArea: number;
  segments: AreaBetweenCurvesSegment[];
}

/**
 * 정렬된 숫자 배열에서 tolerance 이내의 중복을 병합합니다.
 */
function deduplicateSorted(values: number[], tol: number = 1e-7): number[] {
  if (values.length === 0) return [];
  const sorted = [...values].sort((a, b) => a - b);
  const out: number[] = [sorted[0]];
  for (let i = 1; i < sorted.length; i++) {
    if (Math.abs(sorted[i] - out[out.length - 1]) > tol) {
      out.push(sorted[i]);
    }
  }
  return out;
}

/**
 * 단조 구간 [left, right] 내에서 이분법 + 뉴턴 보정으로 유일한 실근을 구합니다.
 */
function refineRootInBracket(
  coeffs: readonly number[],
  left: number,
  right: number,
  tol: number = 1e-12
): number | null {
  let lo = left;
  let hi = right;
  let fLo = evaluatePolynomial(coeffs, lo);
  let fHi = evaluatePolynomial(coeffs, hi);

  if (Math.abs(fLo) < 1e-12) return lo;
  if (Math.abs(fHi) < 1e-12) return hi;
  if (fLo * fHi > 0) return null;

  for (let iter = 0; iter < 100; iter++) {
    const mid = (lo + hi) / 2;
    const fMid = evaluatePolynomial(coeffs, mid);
    if (Math.abs(fMid) < 1e-13 || Math.abs(hi - lo) < tol) {
      return mid;
    }
    if ((fLo > 0 && fMid > 0) || (fLo < 0 && fMid < 0)) {
      lo = mid;
      fLo = fMid;
    } else {
      hi = mid;
      fHi = fMid;
    }
  }
  return (lo + hi) / 2;
}

/**
 * 다항식 p(x) = 0 의 모든 실근을 닫힌구간 [minX, maxX] 내에서 찾습니다.
 * (Rolle의 정리를 이용한 재귀 탐색: 차수 4 이하 모든 다항식에서 실근 누락 없음)
 */
export function findRealRootsOnInterval(
  rawCoeffs: readonly number[],
  minX: number,
  maxX: number,
  eps: number = 1e-10
): number[] {
  const a = Math.min(minX, maxX);
  const b = Math.max(minX, maxX);
  const coeffs = trimPolynomial(rawCoeffs, 1e-13);
  const deg = polynomialDegree(coeffs, 1e-13);

  if (deg === 0) {
    // 상수함수는 고립된 실근 없음
    return [];
  }

  if (deg === 1) {
    const root = -coeffs[0] / coeffs[1];
    if (root >= a - eps && root <= b + eps) {
      return [Math.min(b, Math.max(a, root))];
    }
    return [];
  }

  if (deg === 2) {
    const [c, bCoef, aCoef] = coeffs;
    const disc = bCoef * bCoef - 4 * aCoef * c;
    if (disc < -1e-12) return [];
    if (Math.abs(disc) <= 1e-12) {
      const r = -bCoef / (2 * aCoef);
      return r >= a - eps && r <= b + eps
        ? [Math.min(b, Math.max(a, r))]
        : [];
    }
    const sqrtD = Math.sqrt(disc);
    const r1 = (-bCoef - sqrtD) / (2 * aCoef);
    const r2 = (-bCoef + sqrtD) / (2 * aCoef);
    const inRange = [r1, r2]
      .filter((r) => r >= a - eps && r <= b + eps)
      .map((r) => Math.min(b, Math.max(a, r)));
    return deduplicateSorted(inRange);
  }

  // 차수 >= 3: 도함수 p'(x)의 근으로 구간을 단조 부분구간으로 분할
  const deriv = differentiatePolynomial(coeffs);
  const critPoints = findRealRootsOnInterval(deriv, a, b, eps);
  const partition = deduplicateSorted([a, ...critPoints, b], 1e-9);

  const roots: number[] = [];

  // 분할점 자체가 근인 경우 (중근/접근 포함)
  for (const pt of partition) {
    if (Math.abs(evaluatePolynomial(coeffs, pt)) < 1e-8) {
      roots.push(pt);
    }
  }

  // 각 단조 부분구간 내부의 부호 변화 탐색
  for (let i = 0; i < partition.length - 1; i++) {
    const left = partition[i];
    const right = partition[i + 1];
    if (right - left < 1e-11) continue;
    const root = refineRootInBracket(coeffs, left, right);
    if (root !== null) {
      roots.push(root);
    }
  }

  return deduplicateSorted(roots, 1e-6);
}

/**
 * 평균변화율: (f(x2) - f(x1)) / (x2 - x1)
 */
export function averageRateOfChange(
  coeffs: readonly number[],
  x1: number,
  x2: number
): number {
  if (Math.abs(x2 - x1) < 1e-14) {
    throw new Error("두 점의 x 좌표가 같아 평균변화율을 계산할 수 없습니다.");
  }
  return (
    (evaluatePolynomial(coeffs, x2) - evaluatePolynomial(coeffs, x1)) /
    (x2 - x1)
  );
}

/**
 * 순간변화율 f'(x0) 및 접선 정보
 */
export function tangentLineAt(
  coeffs: readonly number[],
  x0: number
): {
  x0: number;
  y0: number;
  slope: number;
  /** 접선의 y절편: y = slope * x + intercept */
  intercept: number;
} {
  const deriv = differentiatePolynomial(coeffs);
  const y0 = evaluatePolynomial(coeffs, x0);
  const slope = evaluatePolynomial(deriv, x0);
  const intercept = y0 - slope * x0;
  return { x0, y0, slope, intercept };
}

/**
 * 닫힌구간 [a, b]에서 다항함수 g(x)의 최댓값과 최솟값을 계산합니다.
 * (내부 임계점과 양 끝점을 모두 비교)
 */
export function findExtremaOnClosedInterval(
  coeffs: readonly number[],
  a: number,
  b: number
): { max: ExtremumResult; min: ExtremumResult } {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  const deriv = differentiatePolynomial(coeffs);
  const interiorCrits = findRealRootsOnInterval(deriv, lo, hi).filter(
    (r) => r > lo + 1e-8 && r < hi - 1e-8
  );

  const candidates = deduplicateSorted([lo, ...interiorCrits, hi], 1e-7);
  const evaluated = candidates.map((x) => ({
    x,
    y: evaluatePolynomial(coeffs, x),
    isEndpoint: Math.abs(x - lo) < 1e-7 || Math.abs(x - hi) < 1e-7,
  }));

  let maxVal = -Infinity;
  let minVal = Infinity;
  for (const c of evaluated) {
    if (c.y > maxVal) maxVal = c.y;
    if (c.y < minVal) minVal = c.y;
  }

  const maxMatches = evaluated.filter((c) => Math.abs(c.y - maxVal) < 1e-7);
  const minMatches = evaluated.filter((c) => Math.abs(c.y - minVal) < 1e-7);

  return {
    max: {
      x: maxMatches[0].x,
      y: maxMatches[0].y,
      isEndpoint: maxMatches.some((m) => m.isEndpoint),
      allLocations: maxMatches.map((m) => m.x),
    },
    min: {
      x: minMatches[0].x,
      y: minMatches[0].y,
      isEndpoint: minMatches.some((m) => m.isEndpoint),
      allLocations: minMatches.map((m) => m.x),
    },
  };
}

/**
 * 닫힌구간 [a, b] 위에서 다항함수 f(x)의 미분 종합 분석을 수행합니다.
 */
export function analyzePolynomialOnInterval(
  rawCoeffs: readonly number[],
  startX: number,
  endX: number
): IntervalCalculusAnalysis {
  const a = Math.min(startX, endX);
  const b = Math.max(startX, endX);
  const coeffs = [...rawCoeffs];
  const derivativeCoeffs = differentiatePolynomial(coeffs);
  const secondDerivativeCoeffs = secondDerivativePolynomial(coeffs);

  const allCritRoots = findRealRootsOnInterval(derivativeCoeffs, a, b);
  const interiorCrits = allCritRoots.filter(
    (r) => r > a + 1e-7 && r < b - 1e-7
  );

  // 증감표 분할점: [a, c1, c2, ..., b]
  const partition = deduplicateSorted([a, ...interiorCrits, b], 1e-7);

  const signOf = (val: number): -1 | 0 | 1 => {
    if (Math.abs(val) < 1e-9) return 0;
    return val > 0 ? 1 : -1;
  };

  // 각 부분구간 중점의 도함수 부호로 증가·감소 판정
  const rawIntervals: MonotonicInterval[] = [];
  for (let i = 0; i < partition.length - 1; i++) {
    const segStart = partition[i];
    const segEnd = partition[i + 1];
    if (segEnd - segStart < 1e-9) continue;
    const mid = (segStart + segEnd) / 2;
    const slope = evaluatePolynomial(derivativeCoeffs, mid);
    const s = signOf(slope);
    const behavior: MonotonicInterval["behavior"] =
      s > 0 ? "increasing" : s < 0 ? "decreasing" : "constant";
    rawIntervals.push({ start: segStart, end: segEnd, behavior });
  }

  // 임계점 분류 (좌우 부분구간의 도함수 부호 비교)
  const criticalPoints: CriticalPointInfo[] = interiorCrits.map((cx) => {
    const leftInterval = rawIntervals.find(
      (iv) => Math.abs(iv.end - cx) < 1e-6
    );
    const rightInterval = rawIntervals.find(
      (iv) => Math.abs(iv.start - cx) < 1e-6
    );
    const leftSlopeSign: -1 | 0 | 1 =
      leftInterval?.behavior === "increasing"
        ? 1
        : leftInterval?.behavior === "decreasing"
          ? -1
          : 0;
    const rightSlopeSign: -1 | 0 | 1 =
      rightInterval?.behavior === "increasing"
        ? 1
        : rightInterval?.behavior === "decreasing"
          ? -1
          : 0;

    let kind: CriticalPointInfo["kind"] = "inflection_saddle";
    if (leftSlopeSign === 1 && rightSlopeSign === -1) {
      kind = "local_max";
    } else if (leftSlopeSign === -1 && rightSlopeSign === 1) {
      kind = "local_min";
    }

    return {
      x: cx,
      y: evaluatePolynomial(coeffs, cx),
      kind,
      leftSlopeSign,
      rightSlopeSign,
    };
  });

  // 인접한 동일 단조성 구간 병합 (예: f'(x) = 0이지만 부호가 바뀌지 않는 변곡점 통과 시)
  const monotonicIntervals: MonotonicInterval[] = [];
  for (const iv of rawIntervals) {
    const prev = monotonicIntervals[monotonicIntervals.length - 1];
    if (prev && prev.behavior === iv.behavior) {
      prev.end = iv.end;
    } else {
      monotonicIntervals.push({ ...iv });
    }
  }

  const funcExtrema = findExtremaOnClosedInterval(coeffs, a, b);
  const slopeExtrema = findExtremaOnClosedInterval(derivativeCoeffs, a, b);

  return {
    interval: [a, b],
    coeffs,
    derivativeCoeffs,
    secondDerivativeCoeffs,
    criticalPoints,
    monotonicIntervals,
    endpoints: {
      left: { x: a, y: evaluatePolynomial(coeffs, a) },
      right: { x: b, y: evaluatePolynomial(coeffs, b) },
    },
    globalMax: funcExtrema.max,
    globalMin: funcExtrema.min,
    fastestIncrease: slopeExtrema.max,
    fastestDecrease: slopeExtrema.min,
  };
}

/**
 * 구간 [a, b]에서의 정적분(부호 포함)과 기하학적 넓이(x축 기준 분할)를 함께 분석합니다.
 */
export function analyzeDefiniteIntegral(
  coeffs: readonly number[],
  a: number,
  b: number
): DefiniteIntegralAnalysis {
  const signedIntegral = definiteIntegral(coeffs, a, b);
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  const span = hi - lo;

  if (span < 1e-12) {
    return {
      interval: [a, b],
      signedIntegral: 0,
      geometricArea: 0,
      averageValue: evaluatePolynomial(coeffs, a),
      rootsInInterval: [],
      subIntervals: [],
    };
  }

  const roots = findRealRootsOnInterval(coeffs, lo, hi).filter(
    (r) => r > lo + 1e-7 && r < hi - 1e-7
  );
  const partition = deduplicateSorted([lo, ...roots, hi], 1e-7);

  const subIntervals: DefiniteIntegralAnalysis["subIntervals"] = [];
  let geometricArea = 0;

  for (let i = 0; i < partition.length - 1; i++) {
    const s = partition[i];
    const e = partition[i + 1];
    if (e - s < 1e-11) continue;
    const segSigned = definiteIntegral(coeffs, s, e);
    const midVal = evaluatePolynomial(coeffs, (s + e) / 2);
    const sign: "positive" | "negative" | "zero" =
      Math.abs(midVal) < 1e-9 ? "zero" : midVal > 0 ? "positive" : "negative";
    const area = Math.abs(segSigned);
    geometricArea += area;
    subIntervals.push({
      start: s,
      end: e,
      sign,
      signedIntegral: segSigned,
      area,
    });
  }

  const averageValue = definiteIntegral(coeffs, lo, hi) / span;

  return {
    interval: [a, b],
    signedIntegral,
    geometricArea,
    averageValue,
    rootsInInterval: roots,
    subIntervals,
  };
}

/**
 * 두 다항함수 f(x), g(x) 사이의 넓이를 교점 기준으로 구간을 분할하여 계산합니다.
 */
export function analyzeAreaBetweenCurves(
  fCoeffs: readonly number[],
  gCoeffs: readonly number[],
  startX: number,
  endX: number
): AreaBetweenCurvesAnalysis {
  const a = Math.min(startX, endX);
  const b = Math.max(startX, endX);
  const diffCoeffs = subtractPolynomials(fCoeffs, gCoeffs);

  const rawRoots = findRealRootsOnInterval(diffCoeffs, a, b);
  const interiorRoots = rawRoots.filter((r) => r > a + 1e-7 && r < b - 1e-7);
  const intersections: Point2D[] = rawRoots.map((x) => ({
    x,
    y: evaluatePolynomial(fCoeffs, x),
  }));

  const partition = deduplicateSorted([a, ...interiorRoots, b], 1e-7);
  const segments: AreaBetweenCurvesSegment[] = [];
  let totalGeometricArea = 0;

  for (let i = 0; i < partition.length - 1; i++) {
    const s = partition[i];
    const e = partition[i + 1];
    if (e - s < 1e-11) continue;
    const segSigned = definiteIntegral(diffCoeffs, s, e);
    const midDiff = evaluatePolynomial(diffCoeffs, (s + e) / 2);
    const upper: "f" | "g" | "equal" =
      Math.abs(midDiff) < 1e-9 ? "equal" : midDiff > 0 ? "f" : "g";
    const area = Math.abs(segSigned);
    totalGeometricArea += area;
    segments.push({
      start: s,
      end: e,
      upper,
      signedDiff: segSigned,
      area,
    });
  }

  return {
    interval: [a, b],
    intersections,
    signedDifference: definiteIntegral(diffCoeffs, a, b),
    totalGeometricArea,
    segments,
  };
}
