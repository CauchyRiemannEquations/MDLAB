/**
 * World Bank Open Data API v2 — 고등학생 진로 연계 큐레이션 카탈로그
 *
 * - API 키·회원가입·비용 없이 전 세계 공식 통계를 실시간 조회합니다.
 * - 고등학생이 손으로 미분·정적분하기 편하도록 큰 수(총인구, 1인당 GDP 등)는
 *   명확한 단위(만 명, 천 달러)로 스케일링하여 제공합니다.
 */

export type WorldBankCategory =
  | "인구·사회"
  | "의학·보건"
  | "경제·경영"
  | "환경·에너지"
  | "과학·기술";

export interface WorldBankIndicatorSpec {
  id: string;
  label: string;
  category: WorldBankCategory;
  unit: string;
  /** 원시 값에 곱하는 스케일 계수 (예: 만 명 -> 1e-4, 천 달러 -> 1e-3) */
  scale: number;
  /** 소수점 반올림 자릿수 */
  decimals: number;
  nonNegative: boolean;
  description: string;
  sampleQuestion: string;
}

export interface WorldBankCountryOption {
  code: string;
  name: string;
  regionLabel: string;
}

export const WORLD_BANK_COUNTRIES: WorldBankCountryOption[] = [
  { code: "KOR", name: "대한민국", regionLabel: "한국" },
  { code: "JPN", name: "일본", regionLabel: "동아시아" },
  { code: "USA", name: "미국", regionLabel: "북미" },
  { code: "CHN", name: "중국", regionLabel: "동아시아" },
  { code: "DEU", name: "독일", regionLabel: "유럽" },
  { code: "GBR", name: "영국", regionLabel: "유럽" },
  { code: "FRA", name: "프랑스", regionLabel: "유럽" },
  { code: "ITA", name: "이탈리아", regionLabel: "유럽" },
  { code: "ESP", name: "스페인", regionLabel: "유럽" },
  { code: "NLD", name: "네덜란드", regionLabel: "유럽" },
  { code: "CHE", name: "스위스", regionLabel: "유럽" },
  { code: "SWE", name: "스웨덴", regionLabel: "북유럽" },
  { code: "NOR", name: "노르웨이", regionLabel: "북유럽" },
  { code: "FIN", name: "핀란드", regionLabel: "북유럽" },
  { code: "CAN", name: "캐나다", regionLabel: "북미" },
  { code: "AUS", name: "호주", regionLabel: "오세아니아" },
  { code: "SGP", name: "싱가포르", regionLabel: "동남아시아" },
  { code: "VNM", name: "베트남", regionLabel: "동남아시아" },
  { code: "THA", name: "태국", regionLabel: "동남아시아" },
  { code: "IDN", name: "인도네시아", regionLabel: "동남아시아" },
  { code: "IND", name: "인도", regionLabel: "남아시아" },
  { code: "BRA", name: "브라질", regionLabel: "남미" },
  { code: "MEX", name: "멕시코", regionLabel: "북미" },
  { code: "TUR", name: "튀르키예", regionLabel: "유라시아" },
  { code: "OED", name: "OECD 평균", regionLabel: "국제기구" },
  { code: "EUU", name: "유럽연합(EU)", regionLabel: "국제기구" },
  { code: "WLD", name: "세계 평균", regionLabel: "전 세계" },
];

export const WORLD_BANK_INDICATORS: WorldBankIndicatorSpec[] = [
  // 인구·사회
  {
    id: "SP.DYN.TFRT.IN",
    label: "합계출산율",
    category: "인구·사회",
    unit: "명",
    scale: 1,
    decimals: 3,
    nonNegative: true,
    description: "여성 1명이 평생 낳을 것으로 예상되는 평균 출생아 수",
    sampleQuestion: "한국의 합계출산율이 가장 빠르게 감소한 시기는 언제인가?",
  },
  {
    id: "SP.POP.65UP.TO.ZS",
    label: "65세 이상 고령인구 비율",
    category: "인구·사회",
    unit: "%",
    scale: 1,
    decimals: 2,
    nonNegative: true,
    description: "전체 인구 중 65세 이상 인구가 차지하는 비율",
    sampleQuestion: "한국과 일본의 고령화 속도(순간변화율)는 어떻게 다른가?",
  },
  {
    id: "SP.POP.TOTL",
    label: "총인구",
    category: "인구·사회",
    unit: "만 명",
    scale: 0.0001,
    decimals: 1,
    nonNegative: true,
    description: "연도별 국가 전체 인구수 (1만 명 단위)",
    sampleQuestion: "인구 증가율이 0에 가까워지는(극대) 시점은 언제인가?",
  },

  // 의학·보건
  {
    id: "SP.DYN.LE00.IN",
    label: "기대수명",
    category: "의학·보건",
    unit: "세",
    scale: 1,
    decimals: 2,
    nonNegative: true,
    description: "출생 시 기대되는 평균 생존 연수",
    sampleQuestion: "기대수명 증가 속도(세/년)가 가장 빨랐던 시기는 언제인가?",
  },
  {
    id: "SH.XPD.CHEX.PC.CD",
    label: "1인당 보건의료 지출",
    category: "의학·보건",
    unit: "백 달러",
    scale: 0.01,
    decimals: 2,
    nonNegative: true,
    description: "국민 1인당 연간 의료·보건 지출액 (100 USD 단위)",
    sampleQuestion: "고령화와 함께 1인당 의료비 지출의 증가 속도는 어떻게 변했는가?",
  },

  // 경제·경영
  {
    id: "NY.GDP.PCAP.CD",
    label: "1인당 GDP",
    category: "경제·경영",
    unit: "천 달러",
    scale: 0.001,
    decimals: 2,
    nonNegative: true,
    description: "명목 국내총생산(GDP)을 인구수로 나눈 값 (1,000 USD 단위)",
    sampleQuestion: "한국과 일본의 1인당 GDP 곡선이 교차하는 시점과 넓이 차이는?",
  },
  {
    id: "NY.GDP.MKTP.KD.ZG",
    label: "실질 GDP 성장률",
    category: "경제·경영",
    unit: "%",
    scale: 1,
    decimals: 2,
    nonNegative: false,
    description: "전년 대비 실질 GDP 증감률 (경기 침체기 음수 포함)",
    sampleQuestion: "성장률이 음수인 구간을 포함할 때 정적분값과 넓이는 어떻게 다른가?",
  },
  {
    id: "FP.CPI.TOTL.ZG",
    label: "소비자물가 상승률",
    category: "경제·경영",
    unit: "%",
    scale: 1,
    decimals: 2,
    nonNegative: false,
    description: "연간 소비자물가지수(CPI) 변동률",
    sampleQuestion: "물가 상승률이 급등·둔화한 시점의 변화율은 얼마인가?",
  },

  // 환경·에너지
  {
    id: "EN.GHG.CO2.PC.CE.AR5",
    label: "1인당 CO₂ 배출량",
    category: "환경·에너지",
    unit: "톤/인",
    scale: 1,
    decimals: 2,
    nonNegative: true,
    description: "국민 1인당 연간 이산화탄소 배출량 (EDGAR AR5 기준)",
    sampleQuestion: "한국의 1인당 탄소 배출량이 정점(극대)에 도달한 시기는 언제인가?",
  },
  {
    id: "EG.FEC.RNEW.ZS",
    label: "재생에너지 소비 비중",
    category: "환경·에너지",
    unit: "%",
    scale: 1,
    decimals: 2,
    nonNegative: true,
    description: "최종 에너지 소비량 중 재생에너지가 차지하는 비율",
    sampleQuestion: "한국과 독일의 재생에너지 비중 곡선 사이의 넓이는 얼마인가?",
  },

  // 과학·기술
  {
    id: "IT.NET.USER.ZS",
    label: "인터넷 이용률",
    category: "과학·기술",
    unit: "%",
    scale: 1,
    decimals: 2,
    nonNegative: true,
    description: "전체 인구 중 인터넷을 이용하는 사람의 비율",
    sampleQuestion: "인터넷 보급이 가장 가파르게 확산된 시점(최대 증가율)은 언제인가?",
  },
  {
    id: "GB.XPD.RSDV.GD.ZS",
    label: "GDP 대비 R&D 투자 비중",
    category: "과학·기술",
    unit: "%",
    scale: 1,
    decimals: 2,
    nonNegative: true,
    description: "국내총생산(GDP) 대비 연구개발(R&D) 지출 비율",
    sampleQuestion: "한국과 미국의 R&D 투자 비중 변화 추세를 비교하면?",
  },
];

export function getWorldBankIndicator(
  id: string
): WorldBankIndicatorSpec | undefined {
  return WORLD_BANK_INDICATORS.find((item) => item.id === id);
}

export function getWorldBankCountry(
  code: string
): WorldBankCountryOption | undefined {
  return WORLD_BANK_COUNTRIES.find((c) => c.code === code.toUpperCase());
}
