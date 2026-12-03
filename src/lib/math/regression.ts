/**
 * 수치적으로 안정한 다항회귀 (최소제곱법 + 좌표 정규화 + Householder QR 분해)
 *
 * - 입력 x를 u = (x - center) / scale ∈ [-1, 1] 로 정규화하여 Vandermonde 행렬의
 *   조건수(condition number) 악화를 방지합니다.
 * - Householder QR 분해로 최소제곱해를 구한 뒤, 이항정리를 사용하여
 *   원래 시간 변수 x에 대한 다항식 계수로 정확히 역변환합니다.
 */

import {
  evaluatePolynomial,
  roundCoefficients,
  trimPolynomial,
} from "./polynomial";

export interface RegressionPoint {
  x: number;
  y: number;
  label?: string;
}

export interface FitMetrics {
  rSquared: number;
  adjustedRSquared: number | null;
  rmse: number;
  mae: number;
  sse: number;
  sst: number;
  maxResidual: {
    index: number;
    x: number;
    y: number;
    predicted: number;
    residual: number;
    absResidual: number;
    label?: string;
  };
}

export interface PolynomialRegressionSuccess {
  ok: true;
  degree: number;
  /** 고정밀 회귀 계수 (오름차순: c0 + c1*x + c2*x^2 + ...) */
  exactCoeffs: number[];
  /** 출력 및 학생 손계산 탐구용 반올림 계수 */
  displayCoeffs: number[];
  displayDecimals: number;
  /** 내부 정규화 정보 (진단·디버깅용) */
  normalization: {
    center: number;
    scale: number;
    normalizedCoeffs: number[];
  };
  domain: {
    minX: number;
    maxX: number;
  };
  /** 고정밀 계수 기준 적합도 지표 */
  metrics: FitMetrics;
  /** 반올림 계수 기준 적합도 지표 */
  displayMetrics: FitMetrics;
  /** 구간 내에서 음수 예측값이 발생하는지 여부 (검색 관심도 등 비음수 지표 경고용) */
  hasNegativePrediction: boolean;
  minPredictedOnDomain: number;
  warnings: string[];
}

export interface PolynomialRegressionError {
  ok: false;
  code:
    | "INSUFFICIENT_POINTS"
    | "INSUFFICIENT_DISTINCT_X"
    | "INVALID_VALUES"
    | "UNSUPPORTED_DEGREE"
    | "ILL_CONDITIONED";
  message: string;
}

export type PolynomialRegressionResult =
  | PolynomialRegressionSuccess
  | PolynomialRegressionError;

export interface RegressionOptions {
  /** 출력 계수 반올림 자릿수 (기본값: 4) */
  displayDecimals?: number;
  /** 비음수 데이터 여부 (true이면 구간 내 음수 예측 시 경고 생성) */
  nonNegativeMetric?: boolean;
}

/**
 * 이항계수 C(n, k) 계산 (n <= 10 범위에서 정확)
 */
function binomial(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  if (k === 0 || k === n) return 1;
  let res = 1;
  for (let i = 1; i <= k; i++) {
    res = (res * (n - i + 1)) / i;
  }
  return res;
}

/**
 * 정규화된 변수 u = (x - center) / scale 의 다항식 Σ w_k u^k 를
 * 원래 변수 x 의 다항식 Σ c_j x^j 로 정확히 역변환합니다.
 */
function unnormalizePolynomial(
  normalizedCoeffs: readonly number[],
  center: number,
  scale: number
): number[] {
  const degree = normalizedCoeffs.length - 1;
  const xCoeffs = new Array<number>(degree + 1).fill(0);

  for (let k = 0; k <= degree; k++) {
    const wk = normalizedCoeffs[k];
    if (wk === 0) continue;
    const invScalePow = Math.pow(scale, -k);
    for (let j = 0; j <= k; j++) {
      const term =
        wk * invScalePow * binomial(k, j) * Math.pow(-center, k - j);
      xCoeffs[j] += term;
    }
  }

  return xCoeffs;
}

/**
 * Householder QR 분해를 이용해 A * w ≈ y 의 최소제곱해를 구합니다.
 * A: m x n (m >= n), y: 길이 m
 */
function solveLeastSquaresQR(
  A: number[][],
  y: number[]
): { ok: true; solution: number[] } | { ok: false } {
  const m = A.length;
  const n = A[0].length;

  // 입력 행렬 복사
  const R = A.map((row) => [...row]);
  const qty = [...y];

  for (let k = 0; k < n; k++) {
    // k번째 열의 k행부터 끝까지의 유클리드 노름
    let normSq = 0;
    for (let i = k; i < m; i++) {
      normSq += R[i][k] * R[i][k];
    }
    const norm = Math.sqrt(normSq);
    if (!Number.isFinite(norm) || norm < 1e-13) {
      return { ok: false };
    }

    const alpha = R[k][k] >= 0 ? -norm : norm;
    const v = new Array<number>(m - k).fill(0);
    v[0] = R[k][k] - alpha;
    for (let i = k + 1; i < m; i++) {
      v[i - k] = R[i][k];
    }

    let vNormSq = 0;
    for (let i = 0; i < v.length; i++) {
      vNormSq += v[i] * v[i];
    }
    if (vNormSq < 1e-26) {
      continue;
    }

    // R에 Householder 반사 적용
    for (let j = k; j < n; j++) {
      let dot = 0;
      for (let i = k; i < m; i++) {
        dot += v[i - k] * R[i][j];
      }
      const factor = (2 * dot) / vNormSq;
      for (let i = k; i < m; i++) {
        R[i][j] -= factor * v[i - k];
      }
    }

    // qty에 동일한 Householder 반사 적용
    let dotY = 0;
    for (let i = k; i < m; i++) {
      dotY += v[i - k] * qty[i];
    }
    const factorY = (2 * dotY) / vNormSq;
    for (let i = k; i < m; i++) {
      qty[i] -= factorY * v[i - k];
    }
  }

  // 상삼각 행렬 R의 후진 대입
  const solution = new Array<number>(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    if (!Number.isFinite(R[i][i]) || Math.abs(R[i][i]) < 1e-12) {
      return { ok: false };
    }
    let sum = qty[i];
    for (let j = i + 1; j < n; j++) {
      sum -= R[i][j] * solution[j];
    }
    solution[i] = sum / R[i][i];
    if (!Number.isFinite(solution[i])) {
      return { ok: false };
    }
  }

  return { ok: true, solution };
}

/**
 * 주어진 계수에 대한 모델 적합도 지표를 계산합니다.
 */
export function computeFitMetrics(
  points: readonly RegressionPoint[],
  coeffs: readonly number[],
  degree: number
): FitMetrics {
  const n = points.length;
  const meanY = points.reduce((acc, p) => acc + p.y, 0) / n;

  let sse = 0;
  let sst = 0;
  let sumAbsErr = 0;

  let maxResIdx = 0;
  let maxAbsResidual = -1;
  let maxResidualSigned = 0;
  let maxPredicted = 0;

  for (let i = 0; i < n; i++) {
    const pred = evaluatePolynomial(coeffs, points[i].x);
    const res = points[i].y - pred;
    const absRes = Math.abs(res);
    sse += res * res;
    sst += (points[i].y - meanY) * (points[i].y - meanY);
    sumAbsErr += absRes;

    if (absRes > maxAbsResidual) {
      maxAbsResidual = absRes;
      maxResIdx = i;
      maxResidualSigned = res;
      maxPredicted = pred;
    }
  }

  const rmse = Math.sqrt(sse / n);
  const mae = sumAbsErr / n;

  let rSquared: number;
  if (sst < 1e-14) {
    // 모든 y값이 동일한 상수 데이터
    rSquared = sse < 1e-12 ? 1 : 0;
  } else {
    rSquared = 1 - sse / sst;
    // 부동소수점 반올림으로 1.0000000000000002 또는 -0.0000 방지
    if (rSquared > 1 && rSquared < 1 + 1e-9) rSquared = 1;
    if (Math.abs(rSquared) < 1e-12) rSquared = 0;
  }

  const adjustedRSquared =
    n > degree + 1 && sst >= 1e-14
      ? 1 - ((1 - rSquared) * (n - 1)) / (n - degree - 1)
      : null;

  const pMax = points[maxResIdx];
  return {
    rSquared,
    adjustedRSquared,
    rmse,
    mae,
    sse,
    sst,
    maxResidual: {
      index: maxResIdx,
      x: pMax.x,
      y: pMax.y,
      predicted: maxPredicted,
      residual: maxResidualSigned,
      absResidual: maxAbsResidual,
      label: pMax.label,
    },
  };
}

/**
 * 다항회귀를 수행합니다. (차수 0 ~ 4 지원)
 */
export function fitPolynomialRegression(
  points: readonly RegressionPoint[],
  degree: number,
  options: RegressionOptions = {}
): PolynomialRegressionResult {
  const { displayDecimals = 4, nonNegativeMetric = true } = options;

  if (!Number.isInteger(degree) || degree < 0 || degree > 4) {
    return {
      ok: false,
      code: "UNSUPPORTED_DEGREE",
      message: "다항회귀는 0차(상수)부터 4차(심화)까지만 지원합니다.",
    };
  }

  if (points.length < degree + 1) {
    return {
      ok: false,
      code: "INSUFFICIENT_POINTS",
      message: `${degree}차 다항함수를 구하려면 최소 ${degree + 1}개의 데이터 점이 필요합니다. (현재 ${points.length}개)`,
    };
  }

  for (const pt of points) {
    if (!Number.isFinite(pt.x) || !Number.isFinite(pt.y)) {
      return {
        ok: false,
        code: "INVALID_VALUES",
        message: "유효하지 않은 수치(NaN 또는 무한대)가 포함되어 있습니다.",
      };
    }
  }

  // 서로 다른 x 좌표 개수 확인 (부동소수점 중복 허용 오차 적용)
  const distinctXs: number[] = [];
  for (const pt of points) {
    if (!distinctXs.some((dx) => Math.abs(dx - pt.x) < 1e-9)) {
      distinctXs.push(pt.x);
    }
  }

  if (distinctXs.length < degree + 1) {
    return {
      ok: false,
      code: "INSUFFICIENT_DISTINCT_X",
      message: `서로 다른 시간(x) 좌표가 최소 ${degree + 1}개 필요합니다. 중복된 날짜가 있는지 확인해 주세요. (현재 서로 다른 x좌표 ${distinctXs.length}개)`,
    };
  }

  let minX = points[0].x;
  let maxX = points[0].x;
  for (const pt of points) {
    if (pt.x < minX) minX = pt.x;
    if (pt.x > maxX) maxX = pt.x;
  }

  const center = (minX + maxX) / 2;
  const rawHalfRange = (maxX - minX) / 2;
  const scale = rawHalfRange > 1e-12 ? rawHalfRange : 1;

  // 정규화된 Vandermonde 행렬 생성
  const A: number[][] = points.map((pt) => {
    const u = (pt.x - center) / scale;
    const row = new Array<number>(degree + 1);
    row[0] = 1;
    for (let k = 1; k <= degree; k++) {
      row[k] = row[k - 1] * u;
    }
    return row;
  });
  const yVec = points.map((pt) => pt.y);

  const qr = solveLeastSquaresQR(A, yVec);
  if (!qr.ok) {
    return {
      ok: false,
      code: "ILL_CONDITIONED",
      message:
        "시간 좌표가 지나치게 편중되어 수치적으로 안정한 다항함수를 계산할 수 없습니다. 차수를 낮추거나 분석 구간을 조정해 보세요.",
    };
  }

  const normalizedCoeffs = qr.solution;
  const rawExactCoeffs = unnormalizePolynomial(normalizedCoeffs, center, scale);

  // 계수 길이 유지 (단, 극미소 오차 정리)
  const exactCoeffs = rawExactCoeffs.map((c) =>
    Math.abs(c) < 1e-13 ? 0 : c
  );

  // 표시용 반올림 계수 (차수 유지 우선)
  const displayCoeffs = roundCoefficients(exactCoeffs, displayDecimals, true);

  const metrics = computeFitMetrics(points, exactCoeffs, degree);
  const displayMetrics = computeFitMetrics(points, displayCoeffs, degree);

  // 분석 구간 내 음수 예측 여부 검사 (조밀 샘플링)
  let minPredictedOnDomain = Infinity;
  const sampleCount = 200;
  for (let i = 0; i <= sampleCount; i++) {
    const x = minX + ((maxX - minX) * i) / sampleCount;
    const pred = evaluatePolynomial(exactCoeffs, x);
    if (pred < minPredictedOnDomain) {
      minPredictedOnDomain = pred;
    }
  }
  const hasNegativePrediction = minPredictedOnDomain < -1e-6;

  const warnings: string[] = [];
  if (nonNegativeMetric && hasNegativePrediction) {
    warnings.push(
      `선택한 분석 구간에서 근사함수가 음수 값(최솟값 약 ${minPredictedOnDomain.toFixed(2)})을 예측합니다. 음수가 나올 수 없는 지표라면 다른 차수의 모델이나 구간을 검토해 보세요.`
    );
  }
  if (degree === 4 && points.length < 10) {
    warnings.push(
      "데이터 개수가 적은 상태에서 4차 함수를 사용하면 과적합(데이터의 작은 흔들림까지 과도하게 따라감)이 발생할 수 있습니다."
    );
  }
  if (points.length !== distinctXs.length) {
    warnings.push(
      "동일한 시간 좌표(x)에 여러 데이터 점이 존재합니다. 최소제곱법으로 평균 추세를 근사했습니다."
    );
  }

  // 상수함수가 아닌데 최고차항이 사실상 0으로 수렴한 경우 안내
  const trimmedExact = trimPolynomial(exactCoeffs, 1e-12);
  if (degree > 0 && trimmedExact.length - 1 < degree) {
    warnings.push(
      `이 데이터는 ${degree}차항 계수가 0에 가까워 실제로는 ${trimmedExact.length - 1}차 함수로 충분히 설명됩니다.`
    );
  }

  return {
    ok: true,
    degree,
    exactCoeffs,
    displayCoeffs,
    displayDecimals,
    normalization: {
      center,
      scale,
      normalizedCoeffs,
    },
    domain: {
      minX,
      maxX,
    },
    metrics,
    displayMetrics,
    hasNegativePrediction,
    minPredictedOnDomain,
    warnings,
  };
}
