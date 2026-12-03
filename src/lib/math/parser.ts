/**
 * 학생 수식 입력 파서 및 수학적 동치 검증기
 *
 * 지원 입력 형식:
 * - 다항식 전개형: "-6x + 18", "18 - 6x", "0.5x^2 - 2x + 1", "-3x**2 + 18x + 3"
 * - 괄호 및 인수분해형: "-3(x-3)^2 + 30", "-6(x - 3)", "(x-1)(x+2)"
 * - 유니코드 위첨자/연산자: "-6x² + 18x", "−6x + 18", "3×x²"
 * - 분수 계수: "1/2 x^2 - 3/4 x + 5/2", "(3x^2 - 2)/4"
 * - 선택적 좌변 접두사: "f'(x) = -6x + 18", "y = -6x + 18"
 */

import {
  addPolynomials,
  formatPolynomialLatex,
  multiplyPolynomials,
  polynomialDegree,
  subtractPolynomials,
  trimPolynomial,
} from "./polynomial";

type Token =
  | { type: "NUMBER"; value: number }
  | { type: "VAR" }
  | { type: "PLUS" }
  | { type: "MINUS" }
  | { type: "STAR" }
  | { type: "SLASH" }
  | { type: "CARET" }
  | { type: "LPAREN" }
  | { type: "RPAREN" }
  | { type: "EOF" };

const SUPERSCRIPT_MAP: Record<string, string> = {
  "⁰": "0",
  "¹": "1",
  "²": "2",
  "³": "3",
  "⁴": "4",
  "⁵": "5",
  "⁶": "6",
  "⁷": "7",
  "⁸": "8",
  "⁹": "9",
};

function normalizeExpressionInput(raw: string): string {
  let s = raw.trim();
  // 좌변 접두사 제거 (예: f'(x) = ..., f(x) = ..., y' = ..., y = ...)
  s = s.replace(/^[a-zA-Z]\s*['′]?\s*\(\s*[xX]\s*\)\s*=/, "");
  s = s.replace(/^[yY]\s*['′]?\s*=/, "");

  // 유니코드 연산자 정규화
  s = s
    .replace(/[−–—]/g, "-")
    .replace(/[×·∙]/g, "*")
    .replace(/÷/g, "/")
    .replace(/\*\*/g, "^");

  // 연속된 유니코드 위첨자(예: x²)를 ^2 형태로 변환
  s = s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, (match) => {
    const digits = [...match].map((ch) => SUPERSCRIPT_MAP[ch] ?? "").join("");
    return `^${digits}`;
  });

  // 쉼표가 천 단위 구분자로 쓰였을 때 제거 (예: 1,200 -> 1200)
  s = s.replace(/(\d),(\d{3})\b/g, "$1$2");

  return s.trim();
}

function tokenize(input: string): { ok: true; tokens: Token[] } | { ok: false; error: string } {
  const tokens: Token[] = [];
  let i = 0;

  while (i < input.length) {
    const ch = input[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    if (/[0-9.]/.test(ch)) {
      let numStr = "";
      let dotCount = 0;
      while (i < input.length && /[0-9.]/.test(input[i])) {
        if (input[i] === ".") dotCount++;
        numStr += input[i];
        i++;
      }
      if (dotCount > 1 || numStr === ".") {
        return {
          ok: false,
          error: `숫자 표기 '${numStr}'가 올바르지 않습니다.`,
        };
      }
      // 과학적 표기법 (예: 1e-4) 지원
      if (i < input.length && (input[i] === "e" || input[i] === "E")) {
        let expStr = input[i];
        let j = i + 1;
        if (j < input.length && (input[j] === "+" || input[j] === "-")) {
          expStr += input[j];
          j++;
        }
        let expDigits = "";
        while (j < input.length && /[0-9]/.test(input[j])) {
          expDigits += input[j];
          j++;
        }
        if (expDigits.length > 0) {
          numStr += expStr + expDigits;
          i = j;
        }
      }
      const val = Number(numStr);
      if (!Number.isFinite(val)) {
        return {
          ok: false,
          error: `숫자 '${numStr}'를 해석할 수 없습니다.`,
        };
      }
      tokens.push({ type: "NUMBER", value: val });
      continue;
    }

    if (ch === "x" || ch === "X") {
      tokens.push({ type: "VAR" });
      i++;
      continue;
    }
    if (ch === "+") {
      tokens.push({ type: "PLUS" });
      i++;
      continue;
    }
    if (ch === "-") {
      tokens.push({ type: "MINUS" });
      i++;
      continue;
    }
    if (ch === "*") {
      tokens.push({ type: "STAR" });
      i++;
      continue;
    }
    if (ch === "/") {
      tokens.push({ type: "SLASH" });
      i++;
      continue;
    }
    if (ch === "^") {
      tokens.push({ type: "CARET" });
      i++;
      continue;
    }
    if (ch === "(") {
      tokens.push({ type: "LPAREN" });
      i++;
      continue;
    }
    if (ch === ")") {
      tokens.push({ type: "RPAREN" });
      i++;
      continue;
    }

    return {
      ok: false,
      error: `다항식에서 사용할 수 없는 문자 '${ch}'가 포함되어 있습니다. 변수 x, 숫자, +, -, *, /, ^, 괄호만 입력해 주세요.`,
    };
  }

  tokens.push({ type: "EOF" });
  return { ok: true, tokens };
}

class PolynomialParser {
  private pos = 0;

  constructor(private readonly tokens: Token[]) {}

  private peek(): Token {
    return this.tokens[this.pos] ?? { type: "EOF" };
  }

  private consume(): Token {
    const tok = this.peek();
    this.pos++;
    return tok;
  }

  parse(): number[] {
    const expr = this.parseExpression();
    if (this.peek().type !== "EOF") {
      throw new Error("수식 끝부분에 해석할 수 없는 기호가 남아 있습니다.");
    }
    return trimPolynomial(expr);
  }

  // Expression := Term ( ('+' | '-') Term )*
  private parseExpression(): number[] {
    let left = this.parseTerm();
    while (this.peek().type === "PLUS" || this.peek().type === "MINUS") {
      const op = this.consume().type;
      const right = this.parseTerm();
      left = op === "PLUS" ? addPolynomials(left, right) : subtractPolynomials(left, right);
    }
    return left;
  }

  // Term := Unary ( ('*' | '/' | implicit-mult) Unary )*
  private parseTerm(): number[] {
    let left = this.parseUnary();
    while (true) {
      const next = this.peek();
      if (next.type === "STAR") {
        this.consume();
        const right = this.parseUnary();
        left = multiplyPolynomials(left, right);
      } else if (next.type === "SLASH") {
        this.consume();
        const right = this.parseUnary();
        const trimmedRight = trimPolynomial(right);
        if (trimmedRight.length > 1) {
          throw new Error(
            "변수 x로 나누는 유리식은 다항함수가 아닙니다. 상수로만 나눌 수 있습니다."
          );
        }
        const denom = trimmedRight[0];
        if (Math.abs(denom) < 1e-14) {
          throw new Error("0으로 나눌 수 없습니다.");
        }
        left = left.map((c) => c / denom);
      } else if (next.type === "VAR" || next.type === "LPAREN") {
        // 암시적 곱셈 (예: -6x, 2(x-3), (x-1)(x+2), 1/2 x^2)
        const right = this.parsePower();
        left = multiplyPolynomials(left, right);
      } else {
        break;
      }
    }
    return left;
  }

  // Unary := ('+' | '-') Unary | Power
  private parseUnary(): number[] {
    if (this.peek().type === "PLUS") {
      this.consume();
      return this.parseUnary();
    }
    if (this.peek().type === "MINUS") {
      this.consume();
      const val = this.parseUnary();
      return val.map((c) => -c);
    }
    return this.parsePower();
  }

  // Power := Primary ('^' Unary)?
  private parsePower(): number[] {
    const base = this.parsePrimary();
    if (this.peek().type === "CARET") {
      this.consume();
      const expPoly = trimPolynomial(this.parseUnary());
      if (expPoly.length > 1) {
        throw new Error("지수에는 변수 x가 올 수 없습니다. 음이 아닌 정수만 입력하세요.");
      }
      const expVal = expPoly[0];
      if (!Number.isInteger(expVal) || expVal < 0 || expVal > 10) {
        throw new Error(
          `다항함수의 지수는 0 이상 10 이하의 정수여야 합니다. (입력된 지수: ${expVal})`
        );
      }
      let res: number[] = [1];
      for (let i = 0; i < expVal; i++) {
        res = multiplyPolynomials(res, base);
      }
      return res;
    }
    return base;
  }

  // Primary := NUMBER | VAR | '(' Expression ')'
  private parsePrimary(): number[] {
    const tok = this.peek();
    if (tok.type === "NUMBER") {
      this.consume();
      return [tok.value];
    }
    if (tok.type === "VAR") {
      this.consume();
      return [0, 1];
    }
    if (tok.type === "LPAREN") {
      this.consume();
      const inner = this.parseExpression();
      if (this.peek().type !== "RPAREN") {
        throw new Error("닫는 괄호 ')'가 빠져 있습니다.");
      }
      this.consume();
      return inner;
    }
    throw new Error("수식이 완성되지 않았습니다. 항과 연산자를 확인해 주세요.");
  }
}

export type ParsePolynomialResult =
  | { ok: true; coeffs: number[]; latex: string }
  | { ok: false; error: string };

/**
 * 사용자가 입력한 다항식 문자열을 해석하여 오름차순 계수 배열과 LaTeX 문자열을 반환합니다.
 */
export function parsePolynomialExpression(raw: string): ParsePolynomialResult {
  const normalized = normalizeExpressionInput(raw);
  if (!normalized) {
    return { ok: false, error: "수식을 입력해 주세요." };
  }

  const tokenized = tokenize(normalized);
  if (!tokenized.ok) {
    return { ok: false, error: tokenized.error };
  }

  try {
    const parser = new PolynomialParser(tokenized.tokens);
    const coeffs = parser.parse();
    return {
      ok: true,
      coeffs,
      latex: formatPolynomialLatex(coeffs, { maxDecimals: 4 }),
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "수식을 해석하는 중 오류가 발생했습니다.",
    };
  }
}

export interface PolynomialEquivalenceResult {
  isEquivalent: boolean;
  parseError?: string;
  studentCoeffs?: number[];
  studentLatex?: string;
  feedback: string;
  mismatchDegrees: number[];
}

export interface EquivalenceOptions {
  /** 절대 허용 오차 (기본값: 0.005 — 소수점 반올림 손계산 고려) */
  absTol?: number;
  /** 상대 허용 오차 (기본값: 0.01 = 1%) */
  relTol?: number;
}

/**
 * 학생이 입력한 다항식이 목표 다항식(예: 도함수 f'(x))과 수학적으로 동치인지 검증합니다.
 */
export function verifyPolynomialEquivalence(
  studentInput: string,
  targetCoeffs: readonly number[],
  options: EquivalenceOptions = {}
): PolynomialEquivalenceResult {
  const { absTol = 0.005, relTol = 0.01 } = options;

  const parsed = parsePolynomialExpression(studentInput);
  if (!parsed.ok) {
    return {
      isEquivalent: false,
      parseError: parsed.error,
      feedback: parsed.error,
      mismatchDegrees: [],
    };
  }

  const sCoeffs = trimPolynomial(parsed.coeffs, 1e-10);
  const tCoeffs = trimPolynomial(targetCoeffs, 1e-10);
  const maxLen = Math.max(sCoeffs.length, tCoeffs.length);
  const mismatchDegrees: number[] = [];

  for (let d = 0; d < maxLen; d++) {
    const sc = sCoeffs[d] ?? 0;
    const tc = tCoeffs[d] ?? 0;
    const diff = Math.abs(sc - tc);
    const allowed = Math.max(absTol, Math.abs(tc) * relTol);
    if (diff > allowed) {
      mismatchDegrees.push(d);
    }
  }

  if (mismatchDegrees.length === 0) {
    return {
      isEquivalent: true,
      studentCoeffs: sCoeffs,
      studentLatex: parsed.latex,
      feedback: "정확합니다! 입력한 식이 수학적으로 동치입니다.",
      mismatchDegrees: [],
    };
  }

  // 교육적 진단 피드백 (정답을 바로 노출하지 않고 오류 지점을 안내)
  const sDeg = polynomialDegree(sCoeffs, 1e-10);
  const tDeg = polynomialDegree(tCoeffs, 1e-10);

  let feedback = "일부 항의 계수 또는 부호가 다릅니다. 각 항을 다시 확인해 보세요.";
  if (sDeg !== tDeg) {
    feedback = `차수를 다시 확인해 보세요. 입력한 식은 ${sDeg}차 다항식이지만, 목표 도함수는 ${tDeg}차 다항식입니다. 미분할 때 각 항의 지수가 1씩 줄어들고 상수항은 0이 됩니다.`;
  } else {
    // 부호만 반대인지 확인
    const allSignFlipped = mismatchDegrees.every((d) => {
      const sc = sCoeffs[d] ?? 0;
      const tc = tCoeffs[d] ?? 0;
      return Math.abs(sc + tc) <= Math.max(absTol, Math.abs(tc) * relTol);
    });
    if (allSignFlipped) {
      feedback = "계수의 절댓값은 맞지만 부호(+/-)가 반대인 항이 있습니다. 원래 함수의 부호를 다시 확인해 보세요.";
    } else {
      const termNames = mismatchDegrees.map((d) =>
        d === 0 ? "상수항" : d === 1 ? "일차항(x)" : `${d}차항(x^${d})`
      );
      feedback = `${termNames.join(", ")}의 계수를 다시 계산해 보세요. (거듭제곱 미분 공식: (ax^n)' = anx^(n-1))`;
    }
  }

  return {
    isEquivalent: false,
    studentCoeffs: sCoeffs,
    studentLatex: parsed.latex,
    feedback,
    mismatchDegrees,
  };
}

/**
 * 숫자 또는 분수 문자열 (예: "126", "-3.5", "25/2")을 수치로 파싱합니다.
 */
export function parseNumericInput(raw: string): number | null {
  const cleaned = raw.trim().replace(/[−–—]/g, "-").replace(/,/g, "");
  if (!cleaned) return null;

  // 단순 분수 형태 a/b 허용
  if (/^[+-]?\d+(\.\d+)?\s*\/\s*[+-]?\d+(\.\d+)?$/.test(cleaned)) {
    const [numStr, denStr] = cleaned.split("/");
    const num = Number(numStr.trim());
    const den = Number(denStr.trim());
    if (Number.isFinite(num) && Number.isFinite(den) && Math.abs(den) > 1e-14) {
      return num / den;
    }
    return null;
  }

  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
}

export interface NumericCheckResult {
  isCorrect: boolean;
  parsedValue: number | null;
  diff: number | null;
  feedback: string;
}

/**
 * 학생의 수치 답안(평균변화율, 순간변화율, 극값, 정적분 등)을 검증합니다.
 */
export function verifyNumericAnswer(
  studentInput: string,
  expected: number,
  options: { absTol?: number; relTol?: number } = {}
): NumericCheckResult {
  const { absTol = 0.05, relTol = 0.015 } = options;
  const parsed = parseNumericInput(studentInput);

  if (parsed === null) {
    return {
      isCorrect: false,
      parsedValue: null,
      diff: null,
      feedback: "숫자 또는 분수(예: 12.5, -3/2) 형식으로 입력해 주세요.",
    };
  }

  const diff = Math.abs(parsed - expected);
  const allowed = Math.max(absTol, Math.abs(expected) * relTol);

  if (diff <= allowed) {
    return {
      isCorrect: true,
      parsedValue: parsed,
      diff,
      feedback: "정확합니다! 허용 오차 범위 안에서 일치합니다.",
    };
  }

  // 부호 반대 진단
  if (Math.abs(parsed + expected) <= allowed && Math.abs(expected) > absTol) {
    return {
      isCorrect: false,
      parsedValue: parsed,
      diff,
      feedback:
        "값의 크기는 맞지만 부호(+/-)가 반대입니다. 구간의 순서나 식의 부호를 확인해 보세요.",
    };
  }

  return {
    isCorrect: false,
    parsedValue: parsed,
    diff,
    feedback:
      "계산 결과가 예상 값과 다릅니다. 대입한 x값과 사칙연산 과정을 단계별로 다시 확인해 보세요.",
  };
}
