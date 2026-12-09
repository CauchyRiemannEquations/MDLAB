/**
 * 한↔영 통계 검색어 및 지표명 자동 번역 유틸리티 (무료 · API 키 불필요)
 *
 * 1) 내장 통계·사회·과학 한영 용어 사전 (즉시·고정확도·오프라인 안전)
 * 2) 사전에 없는 임의 한글 단어는 무료 MyMemory Translation API(ko|en, en|ko)로 자동 번역
 * 3) 서버 메모리 캐시로 동일 번역 중복 호출 방지
 */

const KO_TO_EN_GLOSSARY: Array<[string, string]> = [
  // 인구·사회·복지
  ["합계출산율", "fertility rate"],
  ["출산율", "fertility"],
  ["출생률", "birth rate"],
  ["사망률", "mortality rate"],
  ["영아사망률", "infant mortality"],
  ["자살률", "suicide mortality"],
  ["자살", "suicide"],
  ["고령화", "ages 65 and above"],
  ["고령인구", "ages 65 and above"],
  ["노인", "ages 65 and above"],
  ["인구밀도", "population density"],
  ["인구성장", "population growth"],
  ["총인구", "population total"],
  ["인구", "population"],
  ["도시화", "urban population"],
  ["도시인구", "urban population"],
  ["농촌", "rural population"],
  ["이민", "migration"],
  ["난민", "refugee"],
  ["빈곤율", "poverty"],
  ["빈곤", "poverty"],
  ["지니계수", "gini"],
  ["소득불평등", "gini income"],
  ["불평등", "gini"],
  ["범죄", "homicides"],
  ["살인", "homicides"],

  // 의학·보건
  ["기대수명", "life expectancy"],
  ["수명", "life expectancy"],
  ["의료비", "health expenditure"],
  ["보건지출", "health expenditure"],
  ["보건의료", "health"],
  ["보건", "health"],
  ["의료", "health"],
  ["병상", "hospital beds"],
  ["병원", "hospital"],
  ["의사", "physicians"],
  ["간호사", "nurses"],
  ["백신", "immunization"],
  ["예방접종", "immunization"],
  ["결핵", "tuberculosis"],
  ["당뇨", "diabetes"],
  ["비만", "overweight"],
  ["영양", "malnutrition"],
  ["흡연", "smoking"],
  ["담배", "smoking"],
  ["음주", "alcohol"],
  ["알코올", "alcohol"],
  ["암", "cancer"],

  // 경제·고용·금융·무역
  ["청년실업", "unemployment youth"],
  ["청년 실업", "unemployment youth"],
  ["실업률", "unemployment"],
  ["실업", "unemployment"],
  ["고용률", "employment"],
  ["고용", "employment"],
  ["노동참여", "labor force participation"],
  ["노동", "labor force"],
  ["여성고용", "female labor"],
  ["여성", "female"],
  ["임금", "wage"],
  ["1인당 gdp", "gdp per capita"],
  ["국내총생산", "gdp"],
  ["경제성장률", "gdp growth"],
  ["성장률", "gdp growth"],
  ["소비자물가", "inflation consumer prices"],
  ["물가상승률", "inflation"],
  ["물가", "inflation"],
  ["인플레이션", "inflation"],
  ["금리", "interest rate"],
  ["이자율", "interest rate"],
  ["환율", "exchange rate"],
  ["수출", "exports"],
  ["수입", "imports"],
  ["무역", "trade"],
  ["국가부채", "central government debt"],
  ["부채", "debt"],
  ["세금", "tax revenue"],
  ["조세", "tax revenue"],
  ["저축", "savings"],
  ["투자", "investment"],
  ["주식", "stocks traded"],
  ["관광객", "tourism arrivals"],
  ["관광", "tourism"],
  ["여행", "tourism"],

  // 환경·에너지·기후
  ["이산화탄소", "co2 emissions"],
  ["탄소배출", "co2 emissions"],
  ["탄소", "co2"],
  ["온실가스", "greenhouse gas"],
  ["메탄", "methane"],
  ["미세먼지", "pm2.5 air pollution"],
  ["대기오염", "air pollution"],
  ["재생에너지", "renewable energy"],
  ["신재생에너지", "renewable energy"],
  ["태양광", "renewable electricity"],
  ["원자력", "nuclear"],
  ["화석연료", "fossil fuel"],
  ["석탄", "coal"],
  ["전력소비", "electric power consumption"],
  ["전력", "electricity"],
  ["전기", "electricity"],
  ["에너지", "energy"],
  ["산림", "forest area"],
  ["숲", "forest"],
  ["강수량", "precipitation"],
  ["수자원", "freshwater"],
  ["농업", "agriculture"],
  ["어업", "fisheries"],
  ["식량", "food production"],

  // 과학·기술·교통·국방·교육
  ["인터넷", "internet"],
  ["휴대폰", "mobile cellular"],
  ["모바일", "mobile cellular"],
  ["스마트폰", "mobile cellular"],
  ["광대역", "fixed broadband"],
  ["특허", "patent applications"],
  ["연구개발", "research and development"],
  ["연구", "researchers"],
  ["첨단기술", "high-technology"],
  ["하이테크", "high-technology"],
  ["제조업", "manufacturing"],
  ["항공", "air transport"],
  ["비행기", "air transport"],
  ["철도", "rail lines"],
  ["항만", "container port"],
  ["국방비", "military expenditure"],
  ["군사비", "military expenditure"],
  ["국방", "military"],
  ["군사", "military"],
  ["교육지출", "expenditure on education"],
  ["교육비", "expenditure on education"],
  ["교육", "education"],
  ["대학진학", "school enrollment tertiary"],
  ["대학", "tertiary"],
  ["고등학교", "secondary"],
  ["초등학교", "primary"],
  ["진학률", "school enrollment"],
  ["취학률", "school enrollment"],
  ["문해율", "literacy rate"],
  ["교사", "teachers"],
  ["논문", "scientific and technical journal articles"],

  // OWID 과학·기술·에너지·기후 확장 어휘
  ["전기차", "electric car"],
  ["전기자동차", "electric car"],
  ["태양광", "solar"],
  ["풍력", "wind"],
  ["원자력", "nuclear"],
  ["수력", "hydropower"],
  ["석탄", "coal"],
  ["천연가스", "natural gas"],
  ["수소", "hydrogen"],
  ["배터리", "battery"],
  ["인공지능", "artificial intelligence"],
  ["우주", "space"],
  ["위성", "space launched"],
  ["로켓", "space launched"],
  ["반도체", "semiconductor"],
  ["로봇", "robot"],
  ["이상기온", "temperature anomaly"],
  ["기온", "temperature"],
  ["온도", "temperature"],
  ["지구온난화", "temperature anomaly"],
  ["기후변화", "climate change"],
  ["해수면", "sea level"],
  ["플라스틱", "plastic"],
  ["백신", "vaccine"],
  ["암", "cancer"],
  ["치매", "dementia"],
  ["커피", "coffee"],
  ["육류", "meat"],
];

const HAS_KOREAN_REGEX = /[ㄱ-ㅎㅏ-ㅣ가-힣]/;

const translationCache = new Map<string, string>();

export function containsKorean(text: string): boolean {
  return HAS_KOREAN_REGEX.test(text);
}

/**
 * 무료 MyMemory API를 이용해 단문을 번역합니다. (실패/타임아웃 시 null 반환)
 */
async function callMyMemoryTranslate(
  text: string,
  from: "ko" | "en",
  to: "ko" | "en",
  fetchImpl: typeof fetch = fetch
): Promise<string | null> {
  const clean = text.trim().slice(0, 300);
  if (!clean) return null;

  const cacheKey = `${from}|${to}|${clean}`;
  const cached = translationCache.get(cacheKey);
  if (cached) return cached;

  try {
    const params = new URLSearchParams({
      q: clean,
      langpair: `${from}|${to}`,
    });
    const email = process.env.MYMEMORY_EMAIL?.trim();
    if (email) params.set("de", email);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetchImpl(
      `https://api.mymemory.translated.net/get?${params.toString()}`,
      {
        method: "GET",
        headers: { Accept: "application/json" },
        cache: "no-store",
        signal: controller.signal,
      }
    );
    clearTimeout(timer);

    if (!res.ok) return null;
    const json = (await res.json()) as {
      responseStatus?: number;
      responseData?: { translatedText?: string };
    };
    const translated = json.responseData?.translatedText?.trim();
    if (!translated || json.responseStatus === 429) return null;

    if (translationCache.size > 1000) translationCache.clear();
    translationCache.set(cacheKey, translated);
    return translated;
  } catch {
    return null;
  }
}

/**
 * 한국어 검색어를 World Bank 영문 지표 검색에 적합한 영문 키워드로 변환합니다.
 * - 내장 통계 용어 사전을 우선 치환하고, 남은 한글이 있으면 무료 번역 API로 보완합니다.
 */
export async function translateSearchQueryToEnglish(
  rawQuery: string,
  fetchImpl: typeof fetch = fetch
): Promise<{
  originalQuery: string;
  englishQuery: string;
  usedAutoTranslation: boolean;
}> {
  const originalQuery = rawQuery.trim();
  if (!originalQuery || !containsKorean(originalQuery)) {
    return {
      originalQuery,
      englishQuery: originalQuery,
      usedAutoTranslation: false,
    };
  }

  let working = originalQuery;
  let glossaryMatched = false;

  // 긴 구문부터 치환하여 정확도 향상 (예: "청년 실업" -> "unemployment youth")
  const sortedGlossary = [...KO_TO_EN_GLOSSARY].sort(
    (a, b) => b[0].length - a[0].length
  );
  for (const [ko, en] of sortedGlossary) {
    if (working.toLowerCase().includes(ko.toLowerCase())) {
      working = working.replace(new RegExp(ko, "gi"), ` ${en} `);
      glossaryMatched = true;
    }
  }
  working = working.replace(/\s+/g, " ").trim();

  // 사전에 없는 한글이 남아 있으면 무료 번역 API 호출
  if (containsKorean(working)) {
    const apiTranslated = await callMyMemoryTranslate(
      originalQuery,
      "ko",
      "en",
      fetchImpl
    );
    if (apiTranslated) {
      // 사전 번역어 + API 번역어를 결합하지 않고 깔끔한 영문 쿼리 구성
      const cleaned = apiTranslated.replace(/[^\w\s.%-]/g, " ").replace(/\s+/g, " ").trim();
      if (cleaned) {
        return {
          originalQuery,
          englishQuery: cleaned,
          usedAutoTranslation: true,
        };
      }
    }
  }

  // 한글 조사/불용어 제거 후 영문 토큰만 남김
  const onlyLatin = working
    .replace(/[ㄱ-ㅎㅏ-ㅣ가-힣]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  return {
    originalQuery,
    englishQuery: onlyLatin || originalQuery,
    usedAutoTranslation: glossaryMatched || onlyLatin.length > 0,
  };
}

/**
 * World Bank 영문 지표명을 한국어로 자연스럽게 번역합니다.
 * 무료 API 번역이 불가할 때도 공통 통계 표현(% of GDP 등)을 한국어로 정리해 폴백합니다.
 */
export async function translateIndicatorNameToKorean(
  englishName: string,
  fetchImpl: typeof fetch = fetch
): Promise<string> {
  const apiKo = await callMyMemoryTranslate(englishName, "en", "ko", fetchImpl);
  if (apiKo && containsKorean(apiKo)) {
    return apiKo;
  }

  // 오프라인/API 폴백: 흔한 World Bank 괄호 단위 표기 한국어 보정
  return englishName
    .replace(/\(% of GDP\)/gi, "(GDP 대비 %)")
    .replace(/\(% of total population\)/gi, "(전체 인구 대비 %)")
    .replace(/\(% of population\)/gi, "(인구 대비 %)")
    .replace(/\(% of total\)/gi, "(전체 대비 %)")
    .replace(/\(per 1,000 people\)/gi, "(인구 1,000명당)")
    .replace(/\(per 100,000 population\)/gi, "(인구 10만 명당)")
    .replace(/\(current US\$\)/gi, "(명목 미국 달러)")
    .replace(/\(annual %\)/gi, "(연간 %)")
    .replace(/\(years\)/gi, "(년/세)");
}

export function __clearTranslationCacheForTest(): void {
  translationCache.clear();
}
