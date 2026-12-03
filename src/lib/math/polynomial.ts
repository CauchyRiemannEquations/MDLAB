/**
 * 다항함수 표현, 연산, 반올림, LaTeX/텍스트 포맷팅 유틸리티
 *
 * 계수 배열 규칙 (오름차순):
 * coeffs[i] 는 x^i 의 계수입니다.
 * 예: f(x) = -3x^2 + 18x + 3  =>  coeffs = [3, 18, -3]
 */

export const DEFAULT_EPSILON = 1e-10;

/**
 * 최고차항의 0에 가까운 불필요한 계수를 정리합니다. (최소 1개 원소 유지)
 */
export function trimPolynomial(
  coeffs: readonly number[],
  eps: number = 1e-12
): number[] {
  if (coeffs.length === 0) return [0];
  const copy = coeffs.map((c) => (Math.abs(c) < eps ? 0 : c));
  while (copy.length > 1 && Math.abs(copy[copy.length - 1]) < eps) {
    copy.pop();
  }
  return copy;
}

/**
 * 다항식의 차수를 반환합니다. 상수함수(0 포함)는 차수 0입니다.
 */
export function polynomialDegree(
  coeffs: readonly number[],
  eps: number = 1e-12
): number {
  const trimmed = trimPolynomial(coeffs, eps);
  return trimmed.length - 1;
}

/**
 * Horner의 방법으로 f(x) 값을 수치적으로 안정하게 계산합니다.
 */
export function evaluatePolynomial(
  coeffs: readonly number[],
  x: number
): number {
  if (coeffs.length === 0) return 0;
  let result = 0;
  for (let i = coeffs.length - 1; i >= 0; i--) {
    result = result * x + coeffs[i];
  }
  return result;
}

/**
 * 도함수 f'(x)의 계수 배열을 반환합니다.
 */
export function differentiatePolynomial(coeffs: readonly number[]): number[] {
  if (coeffs.length <= 1) return [0];
  const deriv: number[] = [];
  for (let i = 1; i < coeffs.length; i++) {
    deriv.push(coeffs[i] * i);
  }
  return trimPolynomial(deriv);
}

/**
 * 이계도함수 f''(x)의 계수 배열을 반환합니다.
 */
export function secondDerivativePolynomial(
  coeffs: readonly number[]
): number[] {
  return differentiatePolynomial(differentiatePolynomial(coeffs));
}

/**
 * 부정적분 F(x) (단, F(0) = 0)의 계수 배열을 반환합니다.
 */
export function antiderivativePolynomial(coeffs: readonly number[]): number[] {
  if (coeffs.length === 0) return [0];
  const anti: number[] = [0];
  for (let i = 0; i < coeffs.length; i++) {
    anti.push(coeffs[i] / (i + 1));
  }
  return trimPolynomial(anti);
}

/**
 * 정적분 ∫_a^b f(x) dx 를 해석적으로 계산합니다. (부호 유지)
 */
export function definiteIntegral(
  coeffs: readonly number[],
  a: number,
  b: number
): number {
  const F = antiderivativePolynomial(coeffs);
  return evaluatePolynomial(F, b) - evaluatePolynomial(F, a);
}

/**
 * 두 다항식의 합 f(x) + g(x)
 */
export function addPolynomials(
  a: readonly number[],
  b: readonly number[]
): number[] {
  const len = Math.max(a.length, b.length);
  const out: number[] = [];
  for (let i = 0; i < len; i++) {
    out.push((a[i] ?? 0) + (b[i] ?? 0));
  }
  return trimPolynomial(out);
}

/**
 * 두 다항식의 차 f(x) - g(x)
 */
export function subtractPolynomials(
  a: readonly number[],
  b: readonly number[]
): number[] {
  const len = Math.max(a.length, b.length);
  const out: number[] = [];
  for (let i = 0; i < len; i++) {
    out.push((a[i] ?? 0) - (b[i] ?? 0));
  }
  return trimPolynomial(out);
}

/**
 * 두 다항식의 곱 f(x) * g(x)
 */
export function multiplyPolynomials(
  a: readonly number[],
  b: readonly number[]
): number[] {
  if (a.length === 0 || b.length === 0) return [0];
  const out = new Array<number>(a.length + b.length - 1).fill(0);
  for (let i = 0; i < a.length; i++) {
    for (let j = 0; j < b.length; j++) {
      out[i + j] += a[i] * b[j];
    }
  }
  return trimPolynomial(out);
}

/**
 * 계수를 지정한 소수 자릿수로 반올림합니다.
 * -0 방지를 위해 0으로 정규화합니다.
 */
export function roundNumber(value: number, decimals: number = 4): number {
  if (!Number.isFinite(value)) return 0;
  const factor = Math.pow(10, decimals);
  const rounded = Math.round((value + Number.EPSILON) * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

/**
 * 다항식 계수 배열을 출력·탐구용으로 반올림합니다.
 * 최고차항이 너무 작아서 지정 자릿수로 0이 되어 버리는 경우, 유효숫자 3자리를 보존하여
 * 모델의 차수가 의도치 않게 무너지지 않도록 선택적으로 스마트 반올림을 지원합니다.
 */
export function roundCoefficients(
  coeffs: readonly number[],
  decimals: number = 4,
  preserveLeadingSignificant: boolean = true
): number[] {
  return coeffs.map((c, idx) => {
    if (Math.abs(c) < 1e-14) return 0;
    const standard = roundNumber(c, decimals);
    if (
      preserveLeadingSignificant &&
      standard === 0 &&
      idx === coeffs.length - 1 &&
      Math.abs(c) >= 1e-10
    ) {
      // 유효숫자 3자리 유지 (예: 0.0000234 -> 0.0000234)
      return Number(c.toPrecision(3));
    }
    return standard;
  });
}

/**
 * 숫자를 보기 좋은 문자열로 포맷합니다. (불필요한 끝자리 0 제거)
 */
export function formatCoefficient(
  value: number,
  maxDecimals: number = 4
): string {
  if (!Number.isFinite(value) || Math.abs(value) < 1e-13) return "0";
  const absVal = Math.abs(value);
  if (absVal < Math.pow(10, -maxDecimals) && absVal >= 1e-10) {
    // 매우 작은 계수(고차항 등)는 고정 소수점 문자열로 표현 (과학적 표기법 회피)
    const expDecimals = Math.min(8, Math.ceil(-Math.log10(absVal)) + 2);
    return value.toFixed(expDecimals).replace(/\.?0+$/, "");
  }
  return value.toFixed(maxDecimals).replace(/\.?0+$/, "");
}

export interface FormatPolynomialOptions {
  variable?: string;
  maxDecimals?: number;
  fnName?: string;
}

/**
 * 다항식을 KaTeX용 LaTeX 문자열로 변환합니다. (내림차순 출력)
 * 예: coeffs = [3, 18, -3] => "-3x^{2} + 18x + 3"
 */
export function formatPolynomialLatex(
  coeffs: readonly number[],
  options: FormatPolynomialOptions = {}
): string {
  const { variable = "x", maxDecimals = 4, fnName } = options;
  const trimmed = trimPolynomial(coeffs, 1e-13);

  const terms: string[] = [];
  for (let deg = trimmed.length - 1; deg >= 0; deg--) {
    const raw = trimmed[deg];
    if (Math.abs(raw) < 1e-13) continue;

    const isNegative = raw < 0;
    const absVal = Math.abs(raw);
    const formattedAbs = formatCoefficient(absVal, maxDecimals);
    if (formattedAbs === "0") continue;

    const isFirst = terms.length === 0;
    const sign = isFirst ? (isNegative ? "-" : "") : isNegative ? " - " : " + ";

    let termBody = "";
    if (deg === 0) {
      termBody = formattedAbs;
    } else {
      const coeffPart = formattedAbs === "1" ? "" : formattedAbs;
      const varPart = deg === 1 ? variable : `${variable}^{${deg}}`;
      termBody = `${coeffPart}${varPart}`;
    }

    terms.push(`${sign}${termBody}`);
  }

  const expr = terms.length === 0 ? "0" : terms.join("");
  return fnName ? `${fnName}(${variable}) = ${expr}` : expr;
}

/**
 * 다항식을 일반 텍스트/Markdown용 수식으로 변환합니다.
 * 예: "-3x^2 + 18x + 3"
 */
export function formatPolynomialPlain(
  coeffs: readonly number[],
  options: FormatPolynomialOptions = {}
): string {
  const { variable = "x", maxDecimals = 4, fnName } = options;
  const trimmed = trimPolynomial(coeffs, 1e-13);

  const terms: string[] = [];
  for (let deg = trimmed.length - 1; deg >= 0; deg--) {
    const raw = trimmed[deg];
    if (Math.abs(raw) < 1e-13) continue;

    const isNegative = raw < 0;
    const absVal = Math.abs(raw);
    const formattedAbs = formatCoefficient(absVal, maxDecimals);
    if (formattedAbs === "0") continue;

    const isFirst = terms.length === 0;
    const sign = isFirst ? (isNegative ? "-" : "") : isNegative ? " - " : " + ";

    let termBody = "";
    if (deg === 0) {
      termBody = formattedAbs;
    } else {
      const coeffPart = formattedAbs === "1" ? "" : formattedAbs;
      const varPart = deg === 1 ? variable : `${variable}^${deg}`;
      termBody = `${coeffPart}${varPart}`;
    }

    terms.push(`${sign}${termBody}`);
  }

  const expr = terms.length === 0 ? "0" : terms.join("");
  return fnName ? `${fnName}(${variable}) = ${expr}` : expr;
}
