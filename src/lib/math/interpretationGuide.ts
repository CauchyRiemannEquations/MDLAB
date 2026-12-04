/**
 * 규칙 기반 미분·정적분 그래프 해석 귀띔 엔진 (비용 0원 · 즉시 생성)
 *
 * 학생이 수식과 그래프를 처음 볼 때
 * "이 그래프에서 미분 f'(x)와 정적분 ∫ f(x) dx 가 현실에서 무슨 뜻인지"
 * 현재 데이터의 이름·단위·성격(발생량 / 비율·상태 / 총량 / 검색 관심도)에 맞춰
 * 직관적인 한국어 귀띔을 제공합니다.
 * (계산 정답을 미리 노출하거나 보고서 결론을 대신 작성하지 않습니다.)
 */

import { getTimeUnitLabel } from "@/lib/data/timeAxis";
import type { DataSeries, TimeUnit } from "@/lib/data/types";

export type MetricSemanticKind = "flow" | "state_rate" | "stock" | "trend";

export interface DerivativeMeaningGuide {
  semanticKind: MetricSemanticKind;
  headline: string;
  unitMeaning: string;
  signReading: {
    positive: string;
    zero: string;
    negative: string;
  };
  maxVsFastestTip: string;
}

export interface IntegralMeaningGuide {
  semanticKind: MetricSemanticKind;
  headline: string;
  howToRead: string;
  averageValueTip: string;
  betweenCurvesTip: string;
  negativeWarningTip?: string;
}

/**
 * 계열 이름·단위·메타데이터로 지표의 물리적/사회적 성격을 분류합니다.
 */
export function classifyMetricSemantics(
  series: Pick<DataSeries, "name" | "unit" | "metricKind">
): MetricSemanticKind {
  const hay = `${series.name} ${series.unit}`.toLowerCase();

  if (
    series.metricKind === "search_trend_ratio" ||
    /관심도|트렌드|검색/.test(hay)
  ) {
    return "trend";
  }

  // 연간/일간 발생량·유량(Flow): 정적분이 곧 물리적 총합이 되는 지표
  if (
    /co2|탄소|온실가스|배출|gdp(?!.*성장)|의료.*지출|지출|강수|관객|생산|소비량|전력소비|수출액|수입액|관광객|승객|달러/.test(
      hay
    ) &&
    !/성장률|비중|비율|%/.test(hay)
  ) {
    return "flow";
  }

  // 총량(Stock): 특정 시점의 누적 규모
  if (/총인구|인구수|병상|의사 수|만 명/.test(hay) && !/%|비율/.test(hay)) {
    return "stock";
  }

  // 기본: 비율·수준·상태 지표 (출산율, 실업률, 기대수명, 고령인구 비율, 기온, 환율, 성장률 등)
  return "state_rate";
}

function cleanShortSeriesName(name: string): string {
  // "대한민국 · 합계출산율" -> "합계출산율", "독감 (상대 관심도)" -> "독감 관심도"
  const afterDot = name.includes("·") ? name.split("·").slice(1).join("·").trim() : name;
  return afterDot.replace(/\(상대 관심도\)/g, "관심도").trim() || "이 지표";
}

/**
 * 5단계(미분 탐구)용 규칙 기반 해석 귀띔 생성
 */
export function buildDerivativeMeaningGuide(params: {
  series: Pick<DataSeries, "name" | "unit" | "metricKind" | "nonNegative">;
  timeUnit: TimeUnit;
}): DerivativeMeaningGuide {
  const { series, timeUnit } = params;
  const kind = classifyMetricSemantics(series);
  const shortName = cleanShortSeriesName(series.name);
  const timeLabel = getTimeUnitLabel(timeUnit);
  const yUnit = series.unit || "값";

  const unitMeaning = `단위는 '${yUnit}/${timeLabel}'이며, 1${timeLabel}당 ${shortName}이(가) 변하는 속도를 나타냅니다.`;

  if (kind === "trend") {
    return {
      semanticKind: kind,
      headline: `미분 f'(x)는 “${shortName}가 얼마나 빠르게 확산되거나 식고 있는가”를 뜻합니다.`,
      unitMeaning,
      signReading: {
        positive: "f'(x) > 0 : 대중의 관심이 커지며 화제가 번지고 있는 구간",
        zero: "f'(x) = 0 : 관심 상승이 멈추고 하락으로 돌아서는 정점(또는 바닥)",
        negative: "f'(x) < 0 : 화제가 식어가며 관심도가 줄어드는 구간",
      },
      maxVsFastestTip:
        "관심도가 가장 높은 날(극대)은 이미 증가가 멈춘 순간(f'=0)입니다. 실제로 이슈가 가장 폭발적으로 번지던 날은 접선이 가장 가파르게 올라가는 시점(f' 최대)입니다.",
    };
  }

  if (kind === "flow") {
    return {
      semanticKind: kind,
      headline: `미분 f'(x)는 “${shortName}(${yUnit})이(가) 해마다(또는 날마다) 얼마나 가파르게 늘고 줄었는가”를 뜻합니다.`,
      unitMeaning,
      signReading: {
        positive: `f'(x) > 0 : ${shortName}이(가) 계속 증가하는 추세 (기울기가 클수록 가파른 증가)`,
        zero: `f'(x) = 0 : 증가세가 멈추고 전환되는 정점 또는 저점`,
        negative: `f'(x) < 0 : ${shortName}이(가) 감소하는 추세 (음수로 클수록 빠른 하락)`,
      },
      maxVsFastestTip: `값이 가장 큰 시점(f 최대)과 가장 빠르게 성장·급증한 시점(f' 최대)을 비교해 보면, 전성기와 급성장기가 어떻게 다른지 볼 수 있습니다.`,
    };
  }

  if (kind === "stock") {
    return {
      semanticKind: kind,
      headline: `미분 f'(x)는 “1${timeLabel}당 ${shortName}의 순증감 규모”를 뜻합니다.`,
      unitMeaning,
      signReading: {
        positive: `f'(x) > 0 : ${shortName}이(가) 순증가하는 시기`,
        zero: `f'(x) = 0 : 증가에서 감소로 전환되는 정점(변곡·전환 시점)`,
        negative: `f'(x) < 0 : ${shortName}이(가) 순감소하는 시기`,
      },
      maxVsFastestTip: `규모 자체가 최대인 시점과 1${timeLabel}당 증가 폭이 가장 컸던 시점은 보통 다릅니다. 그래프 위아래(f와 f')를 나란히 비교해 보세요.`,
    };
  }

  // state_rate (출산율, 실업률, 기대수명, 고령인구 비율, 기온, 성장률 등)
  return {
    semanticKind: kind,
    headline: `미분 f'(x)는 “1${timeLabel} 동안 ${shortName}이(가) 얼마나 빠르게 오르내렸는가(변화 속도)”를 뜻합니다.`,
    unitMeaning,
    signReading: {
      positive: `f'(x) > 0 : ${shortName}이(가) 상승하는 국면`,
      zero: `f'(x) = 0 : 상승·하락 방향이 바뀌는 극대 또는 극소 시점`,
      negative: `f'(x) < 0 : ${shortName}이(가) 하락하는 국면 (음수로 클수록 더 가파른 하락)`,
    },
    maxVsFastestTip: `${shortName} 수치가 가장 높은 시점(f 최대)과 가장 빠르게 변하던 시점(f' 최대/최소)을 구분해 보면, 언제 변화가 가장 급격했는지 찾아낼 수 있습니다.`,
  };
}

/**
 * 6단계(정적분 탐구)용 규칙 기반 해석 귀띔 생성
 */
export function buildIntegralMeaningGuide(params: {
  series: Pick<DataSeries, "name" | "unit" | "metricKind" | "nonNegative">;
  comparisonSeries?: Pick<DataSeries, "name"> | null;
  timeUnit: TimeUnit;
  a: number;
  b: number;
  hasNegativeRegion: boolean;
}): IntegralMeaningGuide {
  const { series, comparisonSeries, timeUnit, a, b, hasNegativeRegion } = params;
  const kind = classifyMetricSemantics(series);
  const shortName = cleanShortSeriesName(series.name);
  const timeLabel = getTimeUnitLabel(timeUnit);
  const yUnit = series.unit || "값";
  const span = Math.abs(b - a);
  const spanText = span > 0 ? `${span.toFixed(1)}${timeLabel}` : `선택 구간`;

  const averageValueTip =
    span > 0
      ? `정적분값을 구간 길이(${spanText})로 나눈 값 (정적분 ÷ ${span.toFixed(1)})은 선택한 기간의 “평균 ${shortName}(${yUnit})”을 뜻합니다.`
      : "서로 다른 두 시점 a, b를 선택하면 구간 평균값을 함께 해석할 수 있습니다.";

  const betweenCurvesTip = comparisonSeries
    ? `'${series.name}'와(과) '${comparisonSeries.name}' 사이의 넓이는 선택한 기간 동안 두 대상 사이에 쌓인 “누적 격차”를 뜻합니다. 교점 전후로 위쪽 곡선이 바뀌므로 구간을 나누어 해석하세요.`
    : "두 국가나 두 키워드를 비교할 때 두 곡선 사이의 넓이는 해당 기간 동안 누적된 격차의 크기를 나타냅니다.";

  const negativeWarningTip = hasNegativeRegion
    ? "이 구간에는 그래프가 x축 아래(음수)로 내려가는 부분이 있어, 정적분에서는 양(+)과 음(-)이 서로 상쇄됩니다. 순합계를 볼 때는 부호 있는 정적분값을, 총 크기를 볼 때는 기하학적 넓이를 구분해 읽으세요."
    : undefined;

  if (kind === "flow") {
    return {
      semanticKind: kind,
      headline: `이 지표의 정적분은 ${spanText} 동안 축적된 “${shortName}의 총 누적량”을 뜻합니다.`,
      howToRead: `세로축이 단위 기간당 발생량(${yUnit})이고 가로축이 시간(${timeLabel})이므로, 곡선 아래 넓이(정적분)는 해당 기간 전체에 걸쳐 쌓인 총량을 자연스럽게 나타냅니다.`,
      averageValueTip,
      betweenCurvesTip,
      negativeWarningTip,
    };
  }

  if (kind === "trend") {
    return {
      semanticKind: kind,
      headline: `검색 관심도의 정적분은 “화제가 얼마나 크고 오래 지속되었는가(누적 관심도)”를 비교하는 지표입니다.`,
      howToRead:
        "실제 검색 횟수의 총합은 아니지만, 잠깐 치솟았다 꺼진 기간과 꾸준히 높은 관심이 유지된 기간을 면적 크기로 비교할 때 매우 유용합니다.",
      averageValueTip,
      betweenCurvesTip,
      negativeWarningTip,
    };
  }

  if (kind === "stock") {
    return {
      semanticKind: kind,
      headline: `총량 지표의 정적분은 단독 수치보다 “기간 평균 규모”나 “두 기간 면적 비교”로 읽으면 이해하기 쉽습니다.`,
      howToRead: `'${yUnit} × ${timeLabel}' 단위 자체는 생소할 수 있으므로, 구간 길이로 나누어 기간 평균을 구하거나 전·후반기 정적분 크기를 비교해 보세요.`,
      averageValueTip,
      betweenCurvesTip,
      negativeWarningTip,
    };
  }

  // state_rate (출산율, 실업률, 기대수명, 기온 등)
  return {
    semanticKind: kind,
    headline: `이 지표는 '${yUnit} × ${timeLabel}' 자체보다 “기간 평균값”과 “두 기간의 면적 비교”로 해석하는 것이 핵심입니다.`,
    howToRead: `${shortName}(${yUnit})처럼 특정 시점의 상태·비율을 나타내는 데이터는 정적분 숫자만 보면 단위가 낯섭니다. 정적분값을 기간 길이로 나누어 평균 수준을 구하거나, 사건 전후 두 기간의 면적을 비교해 어느 시기에 더 높은(또는 낮은) 상태가 오래 지속되었는지 읽어 보세요.`,
    averageValueTip,
    betweenCurvesTip,
    negativeWarningTip,
  };
}
