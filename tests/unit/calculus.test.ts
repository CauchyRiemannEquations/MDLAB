import { describe, expect, it } from "vitest";
import {
  antiderivativePolynomial,
  definiteIntegral,
  differentiatePolynomial,
  evaluatePolynomial,
  formatPolynomialLatex,
  formatPolynomialPlain,
  roundCoefficients,
} from "@/lib/math/polynomial";
import { fitPolynomialRegression } from "@/lib/math/regression";
import {
  analyzeAreaBetweenCurves,
  analyzeDefiniteIntegral,
  analyzePolynomialOnInterval,
  averageRateOfChange,
  findRealRootsOnInterval,
  tangentLineAt,
} from "@/lib/math/calculus";
import {
  parsePolynomialExpression,
  verifyNumericAnswer,
  verifyPolynomialEquivalence,
} from "@/lib/math/parser";

describe("필수 기준 함수 검증: f(x) = -3(x-3)^2 + 30, 구간 0 <= x <= 6", () => {
  // 전개식: f(x) = -3x^2 + 18x + 3  => 오름차순 계수 [3, 18, -3]
  const benchmarkPoints = Array.from({ length: 7 }, (_, x) => ({
    x,
    y: -3 * (x - 3) * (x - 3) + 30,
  }));

  it("생성된 데이터에서 2차 다항회귀가 정확한 계수 [-3x^2 + 18x + 3]와 R^2 = 1을 복원한다", () => {
    const reg = fitPolynomialRegression(benchmarkPoints, 2);
    expect(reg.ok).toBe(true);
    if (!reg.ok) return;

    expect(reg.exactCoeffs[0]).toBeCloseTo(3, 9);
    expect(reg.exactCoeffs[1]).toBeCloseTo(18, 9);
    expect(reg.exactCoeffs[2]).toBeCloseTo(-3, 9);
    expect(reg.metrics.rSquared).toBeCloseTo(1, 10);
    expect(reg.metrics.rmse).toBeCloseTo(0, 10);
    expect(reg.hasNegativePrediction).toBe(false);
  });

  it("도함수 f'(x) = -6x + 18, 최댓값 30 (x = 3), 정적분값 126, 증감 구간, 끝점·극값 비교를 정확히 계산한다", () => {
    const coeffs = [3, 18, -3];
    const analysis = analyzePolynomialOnInterval(coeffs, 0, 6);

    // 도함수: f'(x) = -6x + 18 => [18, -6]
    expect(analysis.derivativeCoeffs[0]).toBeCloseTo(18, 9);
    expect(analysis.derivativeCoeffs[1]).toBeCloseTo(-6, 9);
    expect(formatPolynomialPlain(analysis.derivativeCoeffs)).toBe("-6x + 18");
    expect(formatPolynomialLatex(analysis.derivativeCoeffs)).toBe("-6x + 18");

    // 최댓값 30, 위치 x = 3 (내부 극댓값)
    expect(analysis.globalMax.y).toBeCloseTo(30, 9);
    expect(analysis.globalMax.x).toBeCloseTo(3, 9);
    expect(analysis.globalMax.isEndpoint).toBe(false);

    // 양 끝점 비교: f(0) = 3, f(6) = 3 (둘 다 최솟값)
    expect(analysis.endpoints.left).toEqual({ x: 0, y: 3 });
    expect(analysis.endpoints.right).toEqual({ x: 6, y: 3 });
    expect(analysis.globalMin.y).toBeCloseTo(3, 9);
    expect(analysis.globalMin.isEndpoint).toBe(true);
    expect(analysis.globalMin.allLocations).toHaveLength(2);
    expect(analysis.globalMin.allLocations[0]).toBeCloseTo(0, 9);
    expect(analysis.globalMin.allLocations[1]).toBeCloseTo(6, 9);

    // 임계점 극대 판정
    expect(analysis.criticalPoints).toHaveLength(1);
    expect(analysis.criticalPoints[0].x).toBeCloseTo(3, 9);
    expect(analysis.criticalPoints[0].kind).toBe("local_max");

    // 증가 구간 [0, 3], 감소 구간 [3, 6]
    expect(analysis.monotonicIntervals).toHaveLength(2);
    expect(analysis.monotonicIntervals[0]).toMatchObject({
      start: 0,
      end: 3,
      behavior: "increasing",
    });
    expect(analysis.monotonicIntervals[1]).toMatchObject({
      start: 3,
      end: 6,
      behavior: "decreasing",
    });

    // 변화 속도 f'(x) = -6x + 18 의 최댓값은 왼쪽 끝점 x = 0에서 18
    expect(analysis.fastestIncrease.x).toBeCloseTo(0, 9);
    expect(analysis.fastestIncrease.y).toBeCloseTo(18, 9);
    expect(analysis.fastestIncrease.isEndpoint).toBe(true);
    expect(analysis.fastestDecrease.x).toBeCloseTo(6, 9);
    expect(analysis.fastestDecrease.y).toBeCloseTo(-18, 9);

    // 정적분값 = 126
    expect(definiteIntegral(coeffs, 0, 6)).toBeCloseTo(126, 9);
    const integralInfo = analyzeDefiniteIntegral(coeffs, 0, 6);
    expect(integralInfo.signedIntegral).toBeCloseTo(126, 9);
    expect(integralInfo.geometricArea).toBeCloseTo(126, 9);
    expect(integralInfo.averageValue).toBeCloseTo(21, 9);

    // 평균변화율 및 접선 확인
    expect(averageRateOfChange(coeffs, 0, 3)).toBeCloseTo(9, 9);
    expect(averageRateOfChange(coeffs, 0, 6)).toBeCloseTo(0, 9);
    const tanAt3 = tangentLineAt(coeffs, 3);
    expect(tanAt3.slope).toBeCloseTo(0, 9);
    expect(tanAt3.y0).toBeCloseTo(30, 9);
  });

  it("다항식 동치 검증기가 다양한 표기의 도함수 f'(x) = -6x + 18 을 정확히 판정한다", () => {
    const targetDeriv = [18, -6];

    for (const validExpr of [
      "-6x + 18",
      "18 - 6x",
      "-6*x + 18",
      "-6(x - 3)",
      "f'(x) = -6x + 18",
      "−6x + 18",
      "3(-2x + 6)",
      "(-12x + 36)/2",
    ]) {
      const check = verifyPolynomialEquivalence(validExpr, targetDeriv);
      expect(check.isEquivalent, `실패한 동치 표현: ${validExpr}`).toBe(true);
    }

    // 오답 케이스 (부호 오류, 차수 오류, 계수 오류)
    const signWrong = verifyPolynomialEquivalence("6x - 18", targetDeriv);
    expect(signWrong.isEquivalent).toBe(false);
    expect(signWrong.feedback).toContain("부호");

    const degWrong = verifyPolynomialEquivalence("-6x^2 + 18x", targetDeriv);
    expect(degWrong.isEquivalent).toBe(false);
    expect(degWrong.feedback).toContain("차수");

    const coeffWrong = verifyPolynomialEquivalence("-6x + 12", targetDeriv);
    expect(coeffWrong.isEquivalent).toBe(false);
    expect(coeffWrong.mismatchDegrees).toContain(0);

    // 원식 -3(x-3)^2 + 30 파싱도 정확히 전개되는지 검증
    const parsedOrig = parsePolynomialExpression("-3(x-3)^2 + 30");
    expect(parsedOrig.ok).toBe(true);
    if (parsedOrig.ok) {
      expect(parsedOrig.coeffs[0]).toBeCloseTo(3, 9);
      expect(parsedOrig.coeffs[1]).toBeCloseTo(18, 9);
      expect(parsedOrig.coeffs[2]).toBeCloseTo(-3, 9);
    }
  });
});

describe("다항회귀 수치 안정성 및 엣지 케이스", () => {
  it("알려진 0차(상수), 1차(선형), 3차, 4차 다항식 데이터를 큰 x 구간에서도 정확히 복원한다", () => {
    // 상수함수 y = 42
    const constPts = [0, 5, 10, 20].map((x) => ({ x, y: 42 }));
    const constReg = fitPolynomialRegression(constPts, 0);
    expect(constReg.ok).toBe(true);
    if (constReg.ok) {
      expect(constReg.exactCoeffs[0]).toBeCloseTo(42, 9);
      expect(constReg.metrics.rSquared).toBeCloseTo(1, 9);
    }

    // 일차함수 y = 2.5x - 7
    const linPts = [0, 2, 7, 15, 30].map((x) => ({ x, y: 2.5 * x - 7 }));
    const linReg = fitPolynomialRegression(linPts, 1, { nonNegativeMetric: false });
    expect(linReg.ok).toBe(true);
    if (linReg.ok) {
      expect(linReg.exactCoeffs[0]).toBeCloseTo(-7, 9);
      expect(linReg.exactCoeffs[1]).toBeCloseTo(2.5, 9);
    }

    // 3차 다항식: 0.002x^3 - 0.15x^2 + 3x + 10 on x in [0, 100]
    const cubicTrue = [10, 3, -0.15, 0.002];
    const cubicPts = Array.from({ length: 25 }, (_, i) => {
      const x = i * 4;
      return { x, y: evaluatePolynomial(cubicTrue, x) };
    });
    const cubicReg = fitPolynomialRegression(cubicPts, 3, { nonNegativeMetric: false });
    expect(cubicReg.ok).toBe(true);
    if (cubicReg.ok) {
      cubicTrue.forEach((c, idx) => {
        expect(cubicReg.exactCoeffs[idx]).toBeCloseTo(c, 6);
      });
      expect(cubicReg.metrics.rSquared).toBeCloseTo(1, 9);
    }

    // 4차 다항식: 1e-6 x^4 - 2e-4 x^3 + 0.01 x^2 - 0.2 x + 50 on x in [0, 200] (좌표 정규화 없이는 조건수 폭발)
    const quarticTrue = [50, -0.2, 0.01, -0.0002, 0.000001];
    const quarticPts = Array.from({ length: 40 }, (_, i) => {
      const x = i * 5;
      return { x, y: evaluatePolynomial(quarticTrue, x) };
    });
    const quarticReg = fitPolynomialRegression(quarticPts, 4, { nonNegativeMetric: false });
    expect(quarticReg.ok).toBe(true);
    if (quarticReg.ok) {
      quarticTrue.forEach((c, idx) => {
        expect(quarticReg.exactCoeffs[idx]).toBeCloseTo(c, 7);
      });
    }
  });

  it("데이터 개수가 부족하거나 서로 다른 x 좌표가 부족하면 명확한 오류 코드를 반환한다", () => {
    const tooFew = fitPolynomialRegression(
      [
        { x: 0, y: 1 },
        { x: 1, y: 2 },
      ],
      2
    );
    expect(tooFew.ok).toBe(false);
    if (!tooFew.ok) {
      expect(tooFew.code).toBe("INSUFFICIENT_POINTS");
    }

    const dupX = fitPolynomialRegression(
      [
        { x: 1, y: 10 },
        { x: 1, y: 12 },
        { x: 2, y: 15 },
        { x: 2, y: 17 },
      ],
      2
    );
    expect(dupX.ok).toBe(false);
    if (!dupX.ok) {
      expect(dupX.code).toBe("INSUFFICIENT_DISTINCT_X");
    }
  });

  it("비음수 지표 모델이 구간 내에서 음수를 예측하면 경고를 표시한다", () => {
    const pts = [
      { x: 0, y: 10 },
      { x: 1, y: 2 },
      { x: 2, y: 0 },
      { x: 3, y: 2 },
      { x: 4, y: 15 },
    ];
    const reg = fitPolynomialRegression(pts, 2, { nonNegativeMetric: true });
    expect(reg.ok).toBe(true);
    if (reg.ok) {
      expect(reg.hasNegativePrediction).toBe(true);
      expect(reg.warnings.some((w) => w.includes("음수"))).toBe(true);
    }
  });

  it("반올림된 식을 기준으로 검산할 때 일관되게 도함수와 적분이 계산된다", () => {
    const exact = [1.234567, 2.345678, -0.456789];
    const rounded = roundCoefficients(exact, 2);
    expect(rounded).toEqual([1.23, 2.35, -0.46]);
    const derivOfRounded = differentiatePolynomial(rounded);
    // f'(x) = -0.92x + 2.35
    const eqCheck = verifyPolynomialEquivalence("-0.92x + 2.35", derivOfRounded, {
      absTol: 1e-6,
      relTol: 1e-6,
    });
    expect(eqCheck.isEquivalent).toBe(true);
  });
});

describe("정적분의 부호, 기하학적 넓이, 두 함수의 교점과 넓이, 허용오차", () => {
  it("x축을 통과하는 함수 f(x) = x^2 - 4 의 부호 있는 정적분과 기하학적 넓이를 구분한다", () => {
    const coeffs = [-4, 0, 1]; // x^2 - 4
    const res = analyzeDefiniteIntegral(coeffs, 0, 3);

    // ∫_0^3 (x^2 - 4) dx = [x^3/3 - 4x]_0^3 = 9 - 12 = -3
    expect(res.signedIntegral).toBeCloseTo(-3, 9);
    // 기하학적 넓이 = ∫_0^2 (4 - x^2) dx + ∫_2^3 (x^2 - 4) dx = 16/3 + 7/3 = 23/3
    expect(res.geometricArea).toBeCloseTo(23 / 3, 7);
    expect(res.rootsInInterval).toHaveLength(1);
    expect(res.rootsInInterval[0]).toBeCloseTo(2, 7);
    expect(res.subIntervals).toHaveLength(2);
    expect(res.subIntervals[0].sign).toBe("negative");
    expect(res.subIntervals[1].sign).toBe("positive");
  });

  it("두 함수 f(x) = x^2 와 g(x) = x 의 교점 x=1 을 기준으로 구간을 분할해 넓이 1을 구한다", () => {
    const f = [0, 0, 1]; // x^2
    const g = [0, 1]; // x
    const area = analyzeAreaBetweenCurves(f, g, 0, 2);

    expect(area.intersections.some((pt) => Math.abs(pt.x - 1) < 1e-6)).toBe(true);
    // 부호 있는 차: ∫_0^2 (x^2 - x) dx = 8/3 - 2 = 2/3
    expect(area.signedDifference).toBeCloseTo(2 / 3, 7);
    // 기하학적 넓이: ∫_0^1 (x - x^2) dx + ∫_1^2 (x^2 - x) dx = 1/6 + 5/6 = 1
    expect(area.totalGeometricArea).toBeCloseTo(1, 7);
    expect(area.segments).toHaveLength(2);
    expect(area.segments[0].upper).toBe("g");
    expect(area.segments[1].upper).toBe("f");
  });

  it("3차 및 4차 다항식의 모든 실근을 누락 없이 찾는다", () => {
    // (x - 1)(x - 2)(x - 4) = x^3 - 7x^2 + 14x - 8
    const cubic = [-8, 14, -7, 1];
    const roots3 = findRealRootsOnInterval(cubic, 0, 5);
    expect(roots3).toHaveLength(3);
    expect(roots3[0]).toBeCloseTo(1, 6);
    expect(roots3[1]).toBeCloseTo(2, 6);
    expect(roots3[2]).toBeCloseTo(4, 6);

    // (x - 0.5)(x - 1.5)(x - 2.5)(x - 3.5)
    // = (x^2 - 2x + 0.75)(x^2 - 6x + 8.75)
    // = x^4 - 8x^3 + 21.5x^2 - 22x + 6.5625
    const quartic = [6.5625, -22, 21.5, -8, 1];
    const roots4 = findRealRootsOnInterval(quartic, 0, 4);
    expect(roots4).toHaveLength(4);
    expect(roots4[0]).toBeCloseTo(0.5, 5);
    expect(roots4[1]).toBeCloseTo(1.5, 5);
    expect(roots4[2]).toBeCloseTo(2.5, 5);
    expect(roots4[3]).toBeCloseTo(3.5, 5);
  });

  it("부동소수점 오차, 분수 입력, 부호 반대 오류 진단을 정확히 처리한다", () => {
    expect(verifyNumericAnswer("126.01", 126).isCorrect).toBe(true);
    expect(verifyNumericAnswer("252/2", 126).isCorrect).toBe(true);
    expect(verifyNumericAnswer("0.333", 1 / 3).isCorrect).toBe(true);

    const flipped = verifyNumericAnswer("-126", 126);
    expect(flipped.isCorrect).toBe(false);
    expect(flipped.feedback).toContain("부호");

    const invalid = verifyNumericAnswer("abc", 126);
    expect(invalid.isCorrect).toBe(false);
    expect(invalid.parsedValue).toBeNull();
  });

  it("부정적분의 미분은 원래 다항식과 일치한다 (미적분학의 기본정리 검산)", () => {
    const f = [3.5, -2.1, 0.8, -0.05];
    const F = antiderivativePolynomial(f);
    const dF = differentiatePolynomial(F);
    f.forEach((c, idx) => {
      expect(dF[idx]).toBeCloseTo(c, 10);
    });
  });
});
