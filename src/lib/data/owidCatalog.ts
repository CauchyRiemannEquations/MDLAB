/**
 * Our World in Data (OWID) 공식 공개 차트 큐레이션 카탈로그
 *
 * - API 키·회원가입·비용 없이 ourworldindata.org/grapher/{slug}.csv 및 .metadata.json을 직접 조회합니다.
 * - 모든 slug는 실제 물리·경제 단위(대, GW, TWh, 톤, °C, %, 세, 달러)를 가져
 *   미분(변화 속도)과 정적분(누적 총량·구간 평균) 해석에 최적화되어 있습니다.
 */

export type OwidCategory =
  | "에너지·기후"
  | "기술·AI·우주"
  | "교통·산업"
  | "보건·인구";

export interface OwidChartSpec {
  slug: string;
  labelKo: string;
  titleEn: string;
  category: OwidCategory;
  unitHint: string;
  defaultPrimaryEntity: string;
  defaultCompareEntity: string;
  defaultStartYear: number;
  defaultEndYear: number;
  description: string;
  sampleQuestion: string;
}

export interface OwidEntityOption {
  entity: string;
  nameKo: string;
}

export const OWID_ENTITIES: OwidEntityOption[] = [
  { entity: "AUTO", nameKo: "자동 선택 (한국 우선 · 없으면 전 세계)" },
  { entity: "World", nameKo: "전 세계 (World)" },
  { entity: "South Korea", nameKo: "대한민국 (South Korea)" },
  { entity: "United States", nameKo: "미국 (United States)" },
  { entity: "China", nameKo: "중국 (China)" },
  { entity: "Japan", nameKo: "일본 (Japan)" },
  { entity: "Germany", nameKo: "독일 (Germany)" },
  { entity: "United Kingdom", nameKo: "영국 (United Kingdom)" },
  { entity: "France", nameKo: "프랑스 (France)" },
  { entity: "Norway", nameKo: "노르웨이 (Norway)" },
  { entity: "Sweden", nameKo: "스웨덴 (Sweden)" },
  { entity: "Canada", nameKo: "캐나다 (Canada)" },
  { entity: "Australia", nameKo: "호주 (Australia)" },
  { entity: "India", nameKo: "인도 (India)" },
  { entity: "Brazil", nameKo: "브라질 (Brazil)" },
  { entity: "European Union (27)", nameKo: "유럽연합 27개국 (EU-27)" },
  { entity: "OECD", nameKo: "OECD 전체" },
];

export const OWID_ENTITY_KO_MAP: Record<string, string> = Object.fromEntries(
  OWID_ENTITIES.filter((e) => e.entity !== "AUTO").map((e) => [
    e.entity,
    e.nameKo.replace(/\s*\([^)]*\)$/, ""),
  ])
);

export const OWID_CURATED_CHARTS: OwidChartSpec[] = [
  {
    slug: "electric-car-sales",
    labelKo: "연간 전기차 판매 대수",
    titleEn: "Electric car sales",
    category: "교통·산업",
    unitHint: "대/년",
    defaultPrimaryEntity: "World",
    defaultCompareEntity: "China",
    defaultStartYear: 2012,
    defaultEndYear: 2024,
    description:
      "매년 새로 판매된 전기차(BEV·PHEV) 대수 추이입니다. 적분하면 해당 기간 누적 판매 대수를 근사할 수 있습니다.",
    sampleQuestion:
      "전기차 판매량이 가장 가파르게 증가한 시점은 언제이며, 최근 10년간 누적 판매 규모는 어떻게 변했는가?",
  },
  {
    slug: "electric-car-sales-share",
    labelKo: "신차 중 전기차 판매 비중",
    titleEn: "Share of new cars sold that are electric",
    category: "교통·산업",
    unitHint: "%",
    defaultPrimaryEntity: "South Korea",
    defaultCompareEntity: "Norway",
    defaultStartYear: 2014,
    defaultEndYear: 2024,
    description:
      "전체 신차 판매에서 전기차가 차지하는 비율(%)로, 한국·노르웨이·중국·미국 간 전환 속도를 비교하기 좋습니다.",
    sampleQuestion:
      "두 국가의 전기차 판매 비중 상승 속도(도함수)와 전 기간 평균 비중은 얼마나 차이가 나는가?",
  },
  {
    slug: "installed-solar-pv-capacity",
    labelKo: "태양광 발전 설비 용량",
    titleEn: "Installed solar energy capacity",
    category: "에너지·기후",
    unitHint: "GW",
    defaultPrimaryEntity: "South Korea",
    defaultCompareEntity: "Japan",
    defaultStartYear: 2005,
    defaultEndYear: 2024,
    description:
      "국가별·전 세계 태양광(PV) 누적 설비 용량(GW)으로, 도함수 f'(x)는 매년 새로 증설된 태양광 용량(GW/년)을 뜻합니다.",
    sampleQuestion:
      "태양광 설비가 매년 가장 빠르게 증설된 시점은 언제이며, 두 국가 간 격차는 어떻게 변했는가?",
  },
  {
    slug: "modern-renewable-prod",
    labelKo: "재생에너지 연간 발전량",
    titleEn: "Modern renewable energy generation",
    category: "에너지·기후",
    unitHint: "TWh",
    defaultPrimaryEntity: "South Korea",
    defaultCompareEntity: "Germany",
    defaultStartYear: 2000,
    defaultEndYear: 2024,
    description:
      "풍력·태양광·수력 등 현대적 재생에너지의 연간 전력 생산량(TWh)으로, 정적분은 누적 발전 총량에 대응합니다.",
    sampleQuestion:
      "최근 20년간 두 국가의 누적 재생에너지 발전량과 연간 증가 속도를 미분·정적분으로 비교해 보자.",
  },
  {
    slug: "annual-co2-emissions",
    labelKo: "연간 CO₂ 배출량",
    titleEn: "Annual CO₂ emissions",
    category: "에너지·기후",
    unitHint: "백만 톤/년",
    defaultPrimaryEntity: "South Korea",
    defaultCompareEntity: "Japan",
    defaultStartYear: 1990,
    defaultEndYear: 2024,
    description:
      "화석연료와 산업에서 배출되는 연간 이산화탄소 총량입니다. 정적분하면 구간 누적 탄소 배출량을 추정할 수 있습니다.",
    sampleQuestion:
      "연간 CO₂ 배출량이 감소세(f'(x) < 0)로 돌아선 시점은 언제이며, 2000~2024년 누적 배출 총량은 얼마인가?",
  },
  {
    slug: "co-emissions-per-capita",
    labelKo: "1인당 연간 CO₂ 배출량",
    titleEn: "CO₂ emissions per capita",
    category: "에너지·기후",
    unitHint: "톤/명",
    defaultPrimaryEntity: "South Korea",
    defaultCompareEntity: "United States",
    defaultStartYear: 1990,
    defaultEndYear: 2024,
    description:
      "국민 1명이 1년간 배출하는 평균 CO₂(톤) 추이입니다. 국가별 감축 전환점과 격차 넓이를 비교할 수 있습니다.",
    sampleQuestion:
      "두 국가의 1인당 CO₂ 배출량 곡선 사이의 넓이는 어떤 환경적 격차를 뜻하는가?",
  },
  {
    slug: "annual-temperature-anomalies",
    labelKo: "연간 기온 이상치 (음수·양수 교차)",
    titleEn: "Annual temperature anomalies",
    category: "에너지·기후",
    unitHint: "°C",
    defaultPrimaryEntity: "South Korea",
    defaultCompareEntity: "World",
    defaultStartYear: 1960,
    defaultEndYear: 2024,
    description:
      "1991~2020년 평균 대비 연간 기온 편차(°C)로 음수(-)에서 양수(+)로 넘어가는 대표적인 실측 데이터입니다. 부호 있는 정적분과 기하학적 넓이 차이를 탐구하기에 최적입니다.",
    sampleQuestion:
      "기온 편차가 음수에서 양수로 전환된 시점 전후의 정적분 부호 차이는 기후 변화에 대해 무엇을 말해 주는가?",
  },
  {
    slug: "yearly-number-of-objects-launched-into-outer-space",
    labelKo: "연간 우주 발사체·위성 수",
    titleEn: "Annual number of objects launched into space",
    category: "기술·AI·우주",
    unitHint: "개/년",
    defaultPrimaryEntity: "World",
    defaultCompareEntity: "United States",
    defaultStartYear: 2000,
    defaultEndYear: 2024,
    description:
      "매년 우주 궤도로 발사된 인공위성·탐사선 수입니다. 저궤도 군집위성 시대의 급격한 상승률과 누적 발사량을 모델링할 수 있습니다.",
    sampleQuestion:
      "2018년 이후 연간 우주 발사체 수의 증가 속도(f'(x))는 이전 시기와 비교해 얼마나 가팔라졌는가?",
  },
  {
    slug: "private-investment-in-artificial-intelligence",
    labelKo: "인공지능(AI) 연간 민간 투자액",
    titleEn: "Annual private investment in artificial intelligence",
    category: "기술·AI·우주",
    unitHint: "억 달러",
    defaultPrimaryEntity: "World",
    defaultCompareEntity: "United States",
    defaultStartYear: 2013,
    defaultEndYear: 2024,
    description:
      "AI 기업에 유입된 연간 민간 투자 규모입니다. 생성형 AI 전후의 투자 증가율 변화와 누적 투자 규모를 분석할 수 있습니다.",
    sampleQuestion:
      "AI 민간 투자액의 극댓값 시점과 증가 속도가 최대였던 시점은 서로 어떻게 다른가?",
  },
  {
    slug: "life-expectancy",
    labelKo: "장기 기대수명 추이 (1950~현재)",
    titleEn: "Life expectancy",
    category: "보건·인구",
    unitHint: "세",
    defaultPrimaryEntity: "South Korea",
    defaultCompareEntity: "Japan",
    defaultStartYear: 1960,
    defaultEndYear: 2024,
    description:
      "1960년 이후 한국의 폭발적 기대수명 상승과 일본과의 격차 축소를 매끄러운 곡선으로 모델링할 수 있습니다.",
    sampleQuestion:
      "한국의 기대수명이 가장 빠르게 늘어난 시기와 최근 증가세 둔화(f'(x) 감소)를 도함수로 설명해 보자.",
  },
];

export function getOwidChartBySlug(slug: string): OwidChartSpec | undefined {
  return OWID_CURATED_CHARTS.find((c) => c.slug === slug);
}
