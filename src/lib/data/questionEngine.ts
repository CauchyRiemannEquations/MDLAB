/**
 * 규칙 기반 수학적 탐구 질문 추천 엔진 (외부 LLM API 미사용)
 *
 * 학생의 데이터 유형, 모델 차수, 미분·적분 분석 결과, 뉴스 기사 유무에 따라
 * 고등학교 미적분Ⅰ 수준의 핵심 탐구 질문을 추천합니다.
 * 결론을 대신 작성하지 않으며, 상관관계와 인과관계 구분 안내를 포함합니다.
 */

import type {
  AreaBetweenCurvesAnalysis,
  DefiniteIntegralAnalysis,
  IntervalCalculusAnalysis,
} from "@/lib/math/calculus";
import type { PolynomialRegressionSuccess } from "@/lib/math/regression";
import type { DataSeries, MetricKind, TimeUnit } from "./types";
import { getTimeUnitLabel } from "./timeAxis";

export interface RecommendedQuestion {
  id: string;
  category: "미분·변화율" | "정적분·누적" | "모델 평가" | "사회적 맥락";
  question: string;
  hint: string;
}

export interface QuestionEngineInput {
  metricKind: MetricKind;
  seriesName: string;
  timeUnit: TimeUnit;
  regression: PolynomialRegressionSuccess | null;
  calculus: IntervalCalculusAnalysis | null;
  integral: DefiniteIntegralAnalysis | null;
  areaBetween: AreaBetweenCurvesAnalysis | null;
  comparisonSeries?: DataSeries | null;
  hasNewsArticles: boolean;
}

export function generateInquiryQuestions(
  input: QuestionEngineInput
): RecommendedQuestion[] {
  const {
    metricKind,
    seriesName,
    timeUnit,
    regression,
    calculus,
    integral,
    areaBetween,
    comparisonSeries,
    hasNewsArticles,
  } = input;

  const unitLabel = getTimeUnitLabel(timeUnit);
  const metricNoun =
    metricKind === "search_trend_ratio"
      ? "검색 관심도"
      : metricKind === "temperature"
        ? "기온"
        : seriesName || "관측 지표";

  const questions: RecommendedQuestion[] = [];

  // 1. 최댓값 시점 탐구
  questions.push({
    id: "q-max-timing",
    category: "미분·변화율",
    question: `${metricNoun}은(는) 언제 가장 높았으며, 그 시점은 극댓값인가 구간의 끝점인가?`,
    hint: "도함수 f'(x) = 0인 지점과 분석 구간의 양 끝점 함숫값을 모두 비교해 보세요.",
  });

  // 2. 가장 빠르게 증가한 시점 탐구
  questions.push({
    id: "q-fastest-increase",
    category: "미분·변화율",
    question: `${metricNoun}이(가) 가장 빠르게 증가한 시점은 언제이며, 그 순간의 변화율은 얼마인가?`,
    hint: "f'(x)의 최댓값을 찾으려면 f'(x)의 그래프를 보고 극값과 양 끝점을 함께 확인해야 합니다.",
  });

  // 3. 최댓값 시점 vs 증가율 최댓값 시점 비교
  if (calculus) {
    const gap = Math.abs(calculus.globalMax.x - calculus.fastestIncrease.x);
    if (gap > 0.3) {
      questions.push({
        id: "q-max-vs-fastest",
        category: "미분·변화율",
        question: `${metricNoun} 자체가 최대인 시점(x ≈ ${calculus.globalMax.x.toFixed(1)}${unitLabel})과 증가 속도가 최대인 시점(x ≈ ${calculus.fastestIncrease.x.toFixed(1)}${unitLabel})에는 어떤 차이가 있으며, 이는 실제 현상에서 무엇을 의미하는가?`,
        hint: "함숫값 f(x)의 크기와 접선의 기울기 f'(x)의 크기를 구분하여 서술해 보세요.",
      });
    }
  } else {
    questions.push({
      id: "q-max-vs-fastest-general",
      category: "미분·변화율",
      question: `${metricNoun}이(가) 최대인 시점과 증가율이 최대인 시점은 어떤 차이가 있는가?`,
      hint: "증가 속도가 최대인 시점은 아직 값이 정점에 도달하기 전인 경우가 많습니다.",
    });
  }

  // 4. 정적분 기간 비교
  if (integral) {
    questions.push({
      id: "q-integral-periods",
      category: "정적분·누적",
      question: `선택한 두 기간의 누적 ${metricNoun}(정적분값)과 평균적인 ${metricNoun}에는 어떤 차이가 있는가?`,
      hint:
        metricKind === "search_trend_ratio"
          ? "검색어 트렌드의 정적분값은 실제 검색 횟수가 아니라 상대 관심도의 누적 지표임을 명시하세요."
          : "구간 길이가 다를 때는 정적분값을 구간 길이 (b - a)로 나눈 평균값을 함께 비교해 보세요.",
    });
  }

  // 5. 두 함수 사이의 넓이 (비교 시리즈 존재 시)
  if (comparisonSeries && areaBetween) {
    if (areaBetween.intersections.length > 0) {
      questions.push({
        id: "q-between-curves",
        category: "정적분·누적",
        question: `'${seriesName}'와(과) '${comparisonSeries.name}'의 근사함수가 교차하는 시점을 기준으로 구간을 나누어 두 함수 사이의 넓이를 구하면 어떤 차이가 드러나는가?`,
        hint: "교점 전후로 어느 함수가 더 위에 있는지 확인하고 |f(x) - g(x)|의 정적분으로 해석해 보세요.",
      });
    } else {
      questions.push({
        id: "q-between-curves-no-cross",
        category: "정적분·누적",
        question: `분석 구간 전체에서 '${seriesName}'와(과) '${comparisonSeries.name}' 중 어느 쪽의 누적 지표가 더 크며, 두 함수 사이의 넓이는 얼마인가?`,
        hint: "두 곡선이 교차하지 않는 구간에서는 위 함수에서 아래 함수를 빼어 정적분할 수 있습니다.",
      });
    }
  }

  // 6. 잔차 최대 시점 및 사회적 배경
  if (regression) {
    const maxRes = regression.metrics.maxResidual;
    const dateHint = maxRes.label ? `(${maxRes.label})` : `(x = ${maxRes.x.toFixed(1)}${unitLabel})`;
    questions.push({
      id: "q-max-residual",
      category: "모델 평가",
      question: `실제 데이터와 근사함수의 차이가 가장 큰 시점 ${dateHint}은 언제이며, 왜 다항함수 모델이 이 지점을 완벽히 따라가지 못했을까?`,
      hint: `해당 지점의 실제값(${maxRes.y.toFixed(1)})과 근사값(${maxRes.predicted.toFixed(1)})의 차이를 확인해 보세요.`,
    });

    if (regression.metrics.rSquared < 0.75) {
      questions.push({
        id: "q-low-fit",
        category: "모델 평가",
        question: `현재 ${regression.degree}차 다항함수의 설명력(R² ≈ ${regression.metrics.rSquared.toFixed(2)})이 높지 않은 이유는 무엇이며, 구간을 좁히거나 차수를 바꾸면 분석 결과가 어떻게 달라지는가?`,
        hint: "다항함수는 매끄러운 곡선이므로 급격한 돌발 변동이나 반복 주기를 모두 표현하기 어렵습니다.",
      });
    } else {
      questions.push({
        id: "q-degree-compare",
        category: "모델 평가",
        question: `선택한 ${regression.degree}차 다항함수는 실제 현상을 충분히 설명하는가? 다른 차수의 함수로 근사하면 극값과 적분 결과가 어떻게 달라지는가?`,
        hint: "높은 차수가 항상 좋은 모델은 아닙니다. 과적합과 해석의 간결성 사이에서 균형을 따져 보세요.",
      });
    }
  }

  // 7. 사회적 사건 및 인과관계 주의
  questions.push({
    id: "q-social-context",
    category: "사회적 맥락",
    question: hasNewsArticles
      ? "수집한 관련 뉴스 기사의 보도 시점과 데이터 급등·급감 시점은 어떻게 맞물려 있으며, 시간적 선후관계만으로 인과관계를 단정할 수 없는 이유는 무엇인가?"
      : "관심도가 급증하거나 감소한 시기에 어떤 사회적 사건이 있었는지 조사해 보고, 그 사건과 데이터 변화의 관계를 비판적으로 해석해 보자.",
    hint: "두 사건이 비슷한 시기에 일어났더라도(상관관계) 한 사건이 다른 사건의 직접 원인(인과관계)이라고 단정할 수는 없습니다.",
  });

  return questions;
}

export const CAUSATION_CAUTION_MESSAGE =
  "참고: 뉴스 기사 보도 시점과 검색 관심도 변화가 비슷한 시기에 나타나는 것(시간적 상관관계)이 반드시 원인과 결과(인과관계)를 증명하는 것은 아닙니다. 다른 요인의 영향도 함께 검토해 보세요.";
