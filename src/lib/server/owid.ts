/**
 * Our World in Data (OWID) 공식 공개 API 서버 클라이언트
 *
 * - API 키·회원가입·비용 완전 불필요
 * - 검색: GET https://ourworldindata.org/api/search?q=<query>&type=charts
 * - 메타데이터: GET https://ourworldindata.org/grapher/<slug>.metadata.json
 * - 데이터(CSV): GET https://ourworldindata.org/grapher/<slug>.csv?v=1&csvType=full&useColumnShortNames=true
 * - 한글 검색어 자동 번역(사전 + 무료 번역 API) 및 단위·스케일 자동 보정 지원
 */

import Papa from "papaparse";
import { z } from "zod";
import {
  getOwidChartBySlug,
  OWID_CURATED_CHARTS,
  OWID_ENTITY_KO_MAP,
} from "@/lib/data/owidCatalog";
import type { DataSeries, MetricKind, TimeUnit } from "@/lib/data/types";
import { stripHtmlToPlainText } from "./sanitize";
import { containsKorean, translateSearchQueryToEnglish } from "./translator";

const OWID_BASE_URL = "https://ourworldindata.org";
const USER_AGENT = "MDLAB-MathModeling/1.0 (+https://github.com/CauchyRiemannEquations/MDLAB)";
const CACHE_TTL_MS = 60 * 60 * 1000; // 1시간 캐시

const SLUG_REGEX = /^[a-z0-9][a-z0-9-]{1,120}$/i;

export const OwidSearchQuerySchema = z.object({
  q: z.string().trim().min(1, "검색어를 입력해 주세요.").max(120),
  limit: z.coerce.number().int().min(1).max(25).default(15),
});

export const OwidDataQuerySchema = z.object({
  slug: z
    .string()
    .trim()
    .regex(SLUG_REGEX, "올바른 OWID 차트 식별자(slug) 형식이 아닙니다."),
  entities: z
    .array(z.string().trim().min(1).max(80))
    .min(1, "최소 1개 국가 또는 지역을 선택해 주세요.")
    .max(2, "동시 비교는 최대 2개까지 지원합니다."),
  startYear: z.coerce.number().int().min(1800).max(2030).default(2000),
  endYear: z.coerce.number().int().min(1800).max(2030).default(2025),
  column: z.string().trim().max(120).optional(),
});

export type ValidatedOwidDataQuery = z.infer<typeof OwidDataQuerySchema>;

export interface OwidSearchHit {
  slug: string;
  labelKo: string;
  titleEn: string;
  subtitle: string;
  unitHint: string;
  availableEntities: string[];
  isCurated: boolean;
}

export interface OwidSearchResult {
  query: string;
  translatedQuery: string;
  usedAutoTranslation: boolean;
  totalMatches: number;
  results: OwidSearchHit[];
  usedFallbackCatalog: boolean;
}

export interface OwidColumnMeta {
  key: string;
  title: string;
  unit: string;
  shortUnit: string;
}

export interface OwidNormalizedResponse {
  slug: string;
  title: string;
  titleEn: string;
  subtitle: string;
  columnKey: string;
  columnTitle: string;
  availableColumns: OwidColumnMeta[];
  availableEntities: string[];
  resolvedEntities: string[];
  unit: string;
  scaleNote?: string;
  timeUnit: TimeUnit;
  startYear: number;
  endYear: number;
  series: DataSeries[];
  cached: boolean;
  sourceUrl: string;
}

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const searchCache = new Map<string, CacheEntry<OwidSearchResult>>();
const rawSlugCache = new Map<
  string,
  CacheEntry<{ csvText: string; metadata: OwidRawMetadata | null }>
>();

interface OwidRawColumnMeta {
  title?: string;
  titleShort?: string;
  titleLong?: string;
  unit?: string;
  shortUnit?: string;
  descriptionShort?: string;
}

interface OwidRawMetadata {
  chart?: {
    title?: string;
    subtitle?: string;
  };
  columns?: Record<string, OwidRawColumnMeta>;
}

const IGNORED_CSV_COLUMNS = new Set([
  "entity",
  "code",
  "year",
  "day",
  "date",
  "continent",
  "owid_region",
  "world regions according to owid",
  "annotations",
]);

function inferMetricInfo(params: {
  title: string;
  subtitle: string;
  columnKey: string;
  rawUnit: string;
  shortUnit: string;
  curatedUnitHint?: string;
  maxAbs: number;
  hasNegative: boolean;
}): {
  unit: string;
  scaleFactor: number;
  scaleNote?: string;
  metricKind: MetricKind;
  nonNegative: boolean;
} {
  const titleAndUnit = `${params.title} ${params.columnKey} ${params.rawUnit} ${params.shortUnit}`;
  const combined = `${titleAndUnit} ${params.subtitle}`.toLowerCase();
  const isTemp =
    params.shortUnit.includes("°C") ||
    /\btemperature\b|\banomal(y|ies)\b|\bcelsius\b/i.test(titleAndUnit);
  const hasExplicitNonPercentUnit =
    /^(twh|gw|mwh|kwh|t|tonnes?|cars?|years?|objects?|\$|us\$|°c)$/i.test(
      (params.shortUnit || params.rawUnit || "").trim()
    );
  const isPercent =
    params.shortUnit === "%" ||
    (!hasExplicitNonPercentUnit &&
      /\b(percent|percentage|share|ratio)\b|rate\s*\(%\)/i.test(titleAndUnit));
  const isRateOrGrowth =
    isPercent ||
    /\b(growth|change|balance|net|anomal(y|ies))\b|per[_\s](capita|person)/i.test(
      titleAndUnit
    );

  const nonNegative =
    !params.hasNegative &&
    !isTemp &&
    !/\b(anomal(y|ies)|change|growth|balance|net)\b/i.test(titleAndUnit);
  const metricKind: MetricKind = isTemp
    ? "temperature"
    : isPercent || isRateOrGrowth
      ? "rate"
      : "count";

  // 우선순위 기반으로 사람이 읽기 편한 한글/과학 단위 판별
  const rawBaseUnit = (params.shortUnit || params.rawUnit || "").trim();
  let friendlyBase = "";
  if (isPercent) {
    friendlyBase = "%";
  } else if (isTemp) {
    friendlyBase = "°C";
  } else if (
    /^twh$/i.test(rawBaseUnit) ||
    /__twh\b|terawatt-hours|\(twh\)/i.test(combined)
  ) {
    friendlyBase = "TWh";
  } else if (
    /^gw$/i.test(rawBaseUnit) ||
    /__gw\b|gigawatt|\(gw\)/i.test(combined)
  ) {
    friendlyBase = "GW";
  } else if (/^kwh$/i.test(rawBaseUnit) || /__kwh\b|kilowatt-hour/i.test(combined)) {
    friendlyBase = "kWh";
  } else if (
    /^t$/i.test(rawBaseUnit) ||
    /tonnes?|co2|co₂|emissions/i.test(combined)
  ) {
    friendlyBase = /per[_\s](capita|person)/i.test(combined) ? "톤/명" : "톤";
  } else if (
    /^\$$|^us\$$|dollar/i.test(rawBaseUnit) ||
    /us\s*dollar|constant.*us\$|investment|funding/i.test(combined)
  ) {
    friendlyBase = "달러";
  } else if (/^years?$/i.test(rawBaseUnit) || /life expectancy/i.test(combined)) {
    friendlyBase = "세";
  } else if (/cars?|vehicles?/i.test(combined)) {
    friendlyBase = "대";
  } else if (/objects?|launches?/i.test(combined)) {
    friendlyBase = "개";
  } else if (/people|persons|inhabitants|population/i.test(combined)) {
    friendlyBase = "명";
  } else if (rawBaseUnit) {
    friendlyBase = rawBaseUnit;
  } else if (params.curatedUnitHint) {
    friendlyBase = params.curatedUnitHint.replace(/\/년$/, "");
  } else {
    friendlyBase = "값";
  }

  // 이미 "million"/"billion"/"TWh"/"GW" 등이 원 단위에 포함되지 않은 거대 수치만 직관적 단위로 축소
  const alreadyScaled = /million|billion|thousand|백만|억|만|천|twh|gw/i.test(
    `${params.rawUnit} ${params.shortUnit} ${friendlyBase}`
  );

  if (!isPercent && !isTemp && !alreadyScaled) {
    if (params.maxAbs >= 1e8) {
      if (friendlyBase === "달러") {
        return {
          unit: "억 달러",
          scaleFactor: 1e8,
          scaleNote: "손계산 편의성을 위해 원 수치(달러)를 1억으로 나눈 '억 달러' 단위로 환산했습니다.",
          metricKind,
          nonNegative,
        };
      }
      if (friendlyBase === "톤") {
        return {
          unit: "백만 톤",
          scaleFactor: 1e6,
          scaleNote: "손계산 편의성을 위해 원 수치(톤)를 100만으로 나눈 '백만 톤' 단위로 환산했습니다.",
          metricKind,
          nonNegative,
        };
      }
      return {
        unit: `백만 ${friendlyBase}`,
        scaleFactor: 1e6,
        scaleNote: `원 수치를 100만으로 나눈 '백만 ${friendlyBase}' 단위로 환산했습니다.`,
        metricKind,
        nonNegative,
      };
    }
    if (params.maxAbs >= 5e4) {
      return {
        unit: `만 ${friendlyBase}`,
        scaleFactor: 1e4,
        scaleNote: `원 수치를 1만으로 나눈 '만 ${friendlyBase}' 단위로 환산했습니다.`,
        metricKind,
        nonNegative,
      };
    }
  }

  return {
    unit: friendlyBase,
    scaleFactor: 1,
    metricKind,
    nonNegative,
  };
}

function normalizeTimeValue(raw: string): { iso: string; year: number; isDate: boolean } | null {
  const s = raw.trim();
  if (/^\d{4}$/.test(s)) {
    const year = Number(s);
    if (year >= 1700 && year <= 2100) {
      return { iso: `${s}-01-01`, year, isDate: false };
    }
    return null;
  }
  const isoMatch = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = isoMatch[2].padStart(2, "0");
    const d = isoMatch[3].padStart(2, "0");
    return { iso: `${isoMatch[1]}-${m}-${d}`, year: y, isDate: true };
  }
  return null;
}

function inferTimeUnitFromDates(dates: string[], isDateColumn: boolean): TimeUnit {
  if (!isDateColumn || dates.length < 2) return "year";
  const diffs: number[] = [];
  for (let i = 1; i < Math.min(dates.length, 25); i++) {
    const t1 = Date.parse(dates[i - 1]);
    const t2 = Date.parse(dates[i]);
    if (Number.isFinite(t1) && Number.isFinite(t2) && t2 > t1) {
      diffs.push((t2 - t1) / (1000 * 60 * 60 * 24));
    }
  }
  if (diffs.length === 0) return "year";
  diffs.sort((a, b) => a - b);
  const medianDays = diffs[Math.floor(diffs.length / 2)];
  if (medianDays >= 300) return "year";
  if (medianDays >= 24) return "month";
  if (medianDays >= 5) return "week";
  return "day";
}

function searchCuratedFallback(rawQuery: string, translatedQuery: string, limit: number): OwidSearchHit[] {
  const tokens = `${rawQuery} ${translatedQuery}`
    .toLowerCase()
    .split(/[\s,./()]+/)
    .filter((t) => t.length >= 2);

  const scored = OWID_CURATED_CHARTS.map((spec) => {
    const hay = `${spec.labelKo} ${spec.titleEn} ${spec.slug} ${spec.category} ${spec.description}`.toLowerCase();
    let score = 0;
    for (const tk of tokens) {
      if (hay.includes(tk)) score += 3;
    }
    return { spec, score };
  })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  return scored.map(({ spec }) => ({
    slug: spec.slug,
    labelKo: spec.labelKo,
    titleEn: spec.titleEn,
    subtitle: spec.description,
    unitHint: spec.unitHint,
    availableEntities: [spec.defaultPrimaryEntity, spec.defaultCompareEntity].filter(Boolean),
    isCurated: true,
  }));
}

/**
 * Our World in Data 전체 차트 한글/영문 자유 검색
 */
export async function searchOwidCharts(
  rawQuery: string,
  limit: number = 15,
  fetchImpl: typeof fetch = fetch
): Promise<OwidSearchResult> {
  const trimmed = rawQuery.trim();
  const cacheKey = `${trimmed.toLowerCase()}|${limit}`;
  const cached = searchCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  let translatedQuery = trimmed;
  let usedAutoTranslation = false;

  if (containsKorean(trimmed)) {
    const tr = await translateSearchQueryToEnglish(trimmed, fetchImpl);
    translatedQuery = tr.englishQuery;
    usedAutoTranslation = tr.usedAutoTranslation;
  }

  const endpoint = `${OWID_BASE_URL}/api/search?q=${encodeURIComponent(
    translatedQuery
  )}&type=charts&hitsPerPage=${Math.min(25, Math.max(limit + 4, 15))}`;

  try {
    const res = await fetchImpl(endpoint, {
      headers: {
        Accept: "application/json",
        "User-Agent": USER_AGENT,
      },
      signal: AbortSignal.timeout(12000),
    });

    if (res.ok) {
      const json = (await res.json()) as {
        results?: Array<{
          slug?: string;
          title?: string;
          subtitle?: string;
          type?: string;
          availableEntities?: string[];
        }>;
        hits?: Array<{
          slug?: string;
          title?: string;
          subtitle?: string;
          type?: string;
          availableEntities?: string[];
        }>;
        nbHits?: number;
      };

      const rawItems = Array.isArray(json.results)
        ? json.results
        : Array.isArray(json.hits)
          ? json.hits
          : [];

      const seen = new Set<string>();
      const hits: OwidSearchHit[] = [];

      // 큐레이션 매칭 항목이 있으면 먼저 상단에 노출 (한글 제목 지원)
      const curatedMatches = searchCuratedFallback(trimmed, translatedQuery, 4);
      for (const cm of curatedMatches) {
        seen.add(cm.slug);
        hits.push(cm);
      }

      for (const item of rawItems) {
        const slug = String(item.slug ?? "").trim();
        if (!slug || !SLUG_REGEX.test(slug) || seen.has(slug)) continue;
        seen.add(slug);

        const curated = getOwidChartBySlug(slug);
        const titleEn = stripHtmlToPlainText(String(item.title ?? slug));
        const subtitle = stripHtmlToPlainText(String(item.subtitle ?? "")).slice(0, 220);
        const availableEntities = Array.isArray(item.availableEntities)
          ? item.availableEntities.map(String).filter(Boolean).slice(0, 30)
          : [];

        hits.push({
          slug,
          labelKo: curated?.labelKo ?? titleEn,
          titleEn,
          subtitle: curated?.description ?? subtitle,
          unitHint: curated?.unitHint ?? "",
          availableEntities,
          isCurated: Boolean(curated),
        });

        if (hits.length >= limit) break;
      }

      const result: OwidSearchResult = {
        query: trimmed,
        translatedQuery,
        usedAutoTranslation,
        totalMatches: Number(json.nbHits ?? hits.length),
        results: hits,
        usedFallbackCatalog: false,
      };

      if (searchCache.size > 120) searchCache.clear();
      searchCache.set(cacheKey, {
        value: result,
        expiresAt: Date.now() + CACHE_TTL_MS,
      });

      return result;
    }
  } catch {
    // 네트워크 실패 시 큐레이션 카탈로그 검색 폴백
  }

  const fallbackHits = searchCuratedFallback(trimmed, translatedQuery, limit);
  return {
    query: trimmed,
    translatedQuery,
    usedAutoTranslation,
    totalMatches: fallbackHits.length,
    results: fallbackHits,
    usedFallbackCatalog: true,
  };
}

/**
 * 특정 OWID Grapher 차트의 실제 CSV + 메타데이터를 불러와 MDLAB 시계열로 변환
 */
export async function fetchOwidChartData(
  req: ValidatedOwidDataQuery,
  fetchImpl: typeof fetch = fetch
): Promise<
  | { ok: true; data: OwidNormalizedResponse }
  | {
      ok: false;
      status: number;
      code: string;
      message: string;
      availableEntities?: string[];
    }
> {
  if (req.startYear > req.endYear) {
    return {
      ok: false,
      status: 400,
      code: "INVALID_RANGE",
      message: "시작 연도는 종료 연도보다 클 수 없습니다.",
    };
  }

  const slug = req.slug.trim();
  const cachedSlug = rawSlugCache.get(slug);
  let csvText: string;
  let metadata: OwidRawMetadata | null;
  let wasCached = false;

  if (cachedSlug && cachedSlug.expiresAt > Date.now()) {
    csvText = cachedSlug.value.csvText;
    metadata = cachedSlug.value.metadata;
    wasCached = true;
  } else {
    const csvUrl = `${OWID_BASE_URL}/grapher/${encodeURIComponent(
      slug
    )}.csv?v=1&csvType=full&useColumnShortNames=true`;
    const metaUrl = `${OWID_BASE_URL}/grapher/${encodeURIComponent(
      slug
    )}.metadata.json?v=1&csvType=full&useColumnShortNames=true`;

    try {
      const [csvRes, metaRes] = await Promise.all([
        fetchImpl(csvUrl, {
          headers: { Accept: "text/csv,*/*", "User-Agent": USER_AGENT },
          signal: AbortSignal.timeout(15000),
        }),
        fetchImpl(metaUrl, {
          headers: { Accept: "application/json", "User-Agent": USER_AGENT },
          signal: AbortSignal.timeout(12000),
        }).catch(() => null),
      ]);

      if (csvRes.status === 404) {
        return {
          ok: false,
          status: 404,
          code: "OWID_NOT_FOUND",
          message: `OWID에서 '${slug}' 차트 데이터를 찾을 수 없습니다. 다른 차트를 선택해 주세요.`,
        };
      }
      if (!csvRes.ok) {
        return {
          ok: false,
          status: 502,
          code: "OWID_UPSTREAM_ERROR",
          message: `Our World in Data 응답 오류(HTTP ${csvRes.status})가 발생했습니다.`,
        };
      }

      csvText = await csvRes.text();
      metadata =
        metaRes && metaRes.ok
          ? ((await metaRes.json().catch(() => null)) as OwidRawMetadata | null)
          : null;

      if (rawSlugCache.size > 60) rawSlugCache.clear();
      rawSlugCache.set(slug, {
        value: { csvText, metadata },
        expiresAt: Date.now() + CACHE_TTL_MS,
      });
    } catch {
      return {
        ok: false,
        status: 502,
        code: "OWID_NETWORK_ERROR",
        message:
          "Our World in Data 서버에 연결하지 못했습니다. 잠시 후 다시 시도하거나 CSV 업로드 탭을 이용해 주세요.",
      };
    }
  }

  const parsed = Papa.parse<Record<string, string>>(csvText, {
    header: true,
    skipEmptyLines: true,
  });

  const fields = parsed.meta.fields ?? [];
  const rows = parsed.data ?? [];

  if (fields.length < 3 || rows.length === 0) {
    return {
      ok: false,
      status: 422,
      code: "OWID_PARSE_EMPTY",
      message: "이 OWID 차트에서 시계열 표를 읽지 못했습니다. 다른 차트를 선택해 주세요.",
    };
  }

  const entityCol =
    fields.find((f) => f.toLowerCase() === "entity") ?? fields[0];
  const timeCol =
    fields.find((f) => ["year", "day", "date"].includes(f.toLowerCase())) ??
    fields[2] ??
    fields[1];

  const candidateMetricCols = fields.filter((f) => {
    if (f === entityCol || f === timeCol) return false;
    const lower = f.toLowerCase();
    if (IGNORED_CSV_COLUMNS.has(lower)) return false;
    if (lower.includes("annotation")) return false;
    return true;
  });

  // 각 후보 열의 유효 숫자 개수 세기
  const colCounts = new Map<string, number>();
  for (const col of candidateMetricCols) colCounts.set(col, 0);

  const entitySet = new Set<string>();
  const entityPointCounts = new Map<string, number>();

  for (const row of rows) {
    const ent = (row[entityCol] ?? "").trim();
    if (ent) entitySet.add(ent);
    const tInfo = normalizeTimeValue(String(row[timeCol] ?? ""));
    if (!tInfo) continue;
    for (const col of candidateMetricCols) {
      const num = Number(String(row[col] ?? "").trim());
      if (String(row[col] ?? "").trim() !== "" && Number.isFinite(num)) {
        colCounts.set(col, (colCounts.get(col) ?? 0) + 1);
      }
    }
  }

  const numericCols = candidateMetricCols.filter((c) => (colCounts.get(c) ?? 0) >= 2);
  if (numericCols.length === 0) {
    return {
      ok: false,
      status: 422,
      code: "OWID_NO_NUMERIC_COLUMN",
      message: "이 차트에는 수학적 모델링에 사용할 숫자 시계열 열이 없습니다. 다른 차트를 선택해 주세요.",
    };
  }

  const selectedCol =
    req.column && numericCols.includes(req.column)
      ? req.column
      : numericCols.reduce((best, cur) =>
          (colCounts.get(cur) ?? 0) > (colCounts.get(best) ?? 0) ? cur : best
        );

  // 선택된 열에 대해 연도 범위 내 데이터가 있는 엔티티별 포인트 수집
  const pointsByEntity = new Map<
    string,
    Array<{ date: string; value: number; isDate: boolean }>
  >();

  for (const row of rows) {
    const ent = (row[entityCol] ?? "").trim();
    if (!ent) continue;
    const tInfo = normalizeTimeValue(String(row[timeCol] ?? ""));
    if (!tInfo) continue;
    if (tInfo.year < req.startYear || tInfo.year > req.endYear) continue;

    const rawVal = String(row[selectedCol] ?? "").trim();
    if (rawVal === "") continue;
    const val = Number(rawVal);
    if (!Number.isFinite(val)) continue;

    const arr = pointsByEntity.get(ent) ?? [];
    arr.push({ date: tInfo.iso, value: val, isDate: tInfo.isDate });
    pointsByEntity.set(ent, arr);
    entityPointCounts.set(ent, (entityPointCounts.get(ent) ?? 0) + 1);
  }

  // 전체 가용 엔티티 목록 (전 세계·주요국 우선 정렬)
  const priorityEntities = [
    "South Korea",
    "World",
    "United States",
    "China",
    "Japan",
    "Germany",
    "United Kingdom",
    "France",
    "Norway",
    "European Union (27)",
  ];
  const allValidEntities = Array.from(pointsByEntity.entries())
    .filter(([, pts]) => pts.length >= 2)
    .map(([e]) => e)
    .sort((a, b) => {
      const pa = priorityEntities.indexOf(a);
      const pb = priorityEntities.indexOf(b);
      if (pa !== -1 && pb !== -1) return pa - pb;
      if (pa !== -1) return -1;
      if (pb !== -1) return 1;
      return (entityPointCounts.get(b) ?? 0) - (entityPointCounts.get(a) ?? 0);
    });

  // 요청된 엔티티 매칭 ("AUTO" 지원 + 대소문자 무시)
  const entityLowerMap = new Map<string, string>();
  for (const e of pointsByEntity.keys()) {
    entityLowerMap.set(e.toLowerCase(), e);
  }

  const resolvedEntities: string[] = [];
  for (const reqEnt of req.entities) {
    if (reqEnt.toUpperCase() === "AUTO") {
      const autoPick =
        (pointsByEntity.get("South Korea")?.length ?? 0) >= 2
          ? "South Korea"
          : (pointsByEntity.get("World")?.length ?? 0) >= 2
            ? "World"
            : allValidEntities[0];
      if (autoPick && !resolvedEntities.includes(autoPick)) {
        resolvedEntities.push(autoPick);
      }
      continue;
    }
    const matched = entityLowerMap.get(reqEnt.toLowerCase());
    if (matched && (pointsByEntity.get(matched)?.length ?? 0) >= 2) {
      if (!resolvedEntities.includes(matched)) resolvedEntities.push(matched);
    }
  }

  if (resolvedEntities.length === 0) {
    const sampleAvailable = (allValidEntities.length > 0
      ? allValidEntities
      : Array.from(entitySet)
    ).slice(0, 12);
    return {
      ok: false,
      status: 404,
      code: "OWID_ENTITY_NOT_FOUND",
      message: `선택한 기간(${req.startYear}~${req.endYear})에 요청하신 국가/지역(${req.entities.join(", ")}) 데이터가 없습니다. 아래 이 차트에서 제공되는 국가·지역을 선택해 보세요.`,
      availableEntities: sampleAvailable,
    };
  }

  // 메타데이터 추출 (shortName 키 직접 조회 + 1개 컬럼일 때 첫 컬럼 메타 폴백)
  const curated = getOwidChartBySlug(slug);
  const metaColumnsEntries = Object.entries(metadata?.columns ?? {});
  const colMetaRaw =
    metadata?.columns?.[selectedCol] ??
    (metaColumnsEntries.length === 1 ? metaColumnsEntries[0][1] : undefined);
  const titleEn = stripHtmlToPlainText(
    metadata?.chart?.title || curated?.titleEn || slug
  );
  const titleKo = curated?.labelKo ?? titleEn;
  const subtitle = stripHtmlToPlainText(
    metadata?.chart?.subtitle || curated?.description || ""
  );
  const columnTitle = stripHtmlToPlainText(
    colMetaRaw?.titleShort || colMetaRaw?.title || selectedCol
  );

  // 모든 선택 계열 값 범위 확인 (단위·스케일 결정)
  let maxAbs = 0;
  let hasNegative = false;
  let anyDateColumn = false;
  for (const ent of resolvedEntities) {
    for (const pt of pointsByEntity.get(ent) ?? []) {
      maxAbs = Math.max(maxAbs, Math.abs(pt.value));
      if (pt.value < 0) hasNegative = true;
      if (pt.isDate) anyDateColumn = true;
    }
  }

  const metricInfo = inferMetricInfo({
    title: `${titleEn} ${columnTitle}`,
    subtitle,
    columnKey: selectedCol,
    rawUnit: colMetaRaw?.unit ?? "",
    shortUnit: colMetaRaw?.shortUnit ?? "",
    curatedUnitHint: curated?.unitHint,
    maxAbs,
    hasNegative,
  });

  const series: DataSeries[] = resolvedEntities.map((ent) => {
    const rawPts = (pointsByEntity.get(ent) ?? []).sort((a, b) =>
      a.date.localeCompare(b.date)
    );
    // 중복 날짜 방지 (마지막 값 채택)
    const dedup = new Map<string, number>();
    for (const pt of rawPts) {
      dedup.set(pt.date, Number((pt.value / metricInfo.scaleFactor).toFixed(4)));
    }
    const points = Array.from(dedup.entries())
      .sort(([d1], [d2]) => d1.localeCompare(d2))
      .map(([date, value]) => ({ date, value }));

    const entLabel = OWID_ENTITY_KO_MAP[ent] ?? ent;
    const labelName =
      numericCols.length > 1 && !curated
        ? `${entLabel} · ${columnTitle}`
        : `${entLabel} · ${titleKo}`;

    return {
      id: `owid-${slug}-${ent.replace(/[^a-z0-9]/gi, "_")}`,
      name: labelName,
      unit: metricInfo.unit,
      metricKind: metricInfo.metricKind,
      nonNegative: metricInfo.nonNegative,
      points,
    };
  });

  const primaryDates = series[0]?.points.map((p) => p.date) ?? [];
  const timeUnit = inferTimeUnitFromDates(primaryDates, anyDateColumn);

  const availableColumns: OwidColumnMeta[] = numericCols.map((key) => {
    const cm = metadata?.columns?.[key];
    return {
      key,
      title: stripHtmlToPlainText(cm?.titleShort || cm?.title || key),
      unit: cm?.unit ?? "",
      shortUnit: cm?.shortUnit ?? "",
    };
  });

  return {
    ok: true,
    data: {
      slug,
      title: titleKo,
      titleEn,
      subtitle,
      columnKey: selectedCol,
      columnTitle,
      availableColumns,
      availableEntities: allValidEntities.slice(0, 30),
      resolvedEntities,
      unit: metricInfo.unit,
      scaleNote: metricInfo.scaleNote,
      timeUnit,
      startYear: req.startYear,
      endYear: req.endYear,
      series,
      cached: wasCached,
      sourceUrl: `${OWID_BASE_URL}/grapher/${slug}`,
    },
  };
}

export function __clearOwidCacheForTest(): void {
  searchCache.clear();
  rawSlugCache.clear();
}
