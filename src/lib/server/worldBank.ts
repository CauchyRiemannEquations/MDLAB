/**
 * World Bank Open Data API v2 서버 클라이언트 (무료 · API 키 불필요)
 *
 * 기능:
 * 1) WDI 전체 약 1,460개 지표 자유 검색 (한글 자동 번역 검색 + 영문 검색)
 * 2) 임의 지표의 국가별(최대 2개국) 시계열 조회 + 자동 단위·스케일 보정
 */

import { z } from "zod";
import {
  getWorldBankCountry,
  getWorldBankIndicator,
  WORLD_BANK_INDICATORS,
} from "@/lib/data/worldBankCatalog";
import type { DataSeries } from "@/lib/data/types";
import {
  translateIndicatorNameToKorean,
  translateSearchQueryToEnglish,
} from "./translator";

const WORLD_BANK_BASE_URL = "https://api.worldbank.org/v2";

export const WorldBankRequestSchema = z
  .object({
    indicator: z
      .string()
      .trim()
      .regex(/^[A-Z0-9._-]+$/i, "올바른 World Bank 지표 코드가 아닙니다.")
      .max(60),
    countries: z
      .array(
        z
          .string()
          .trim()
          .toUpperCase()
          .regex(/^[A-Z0-9]{2,3}$/, "국가 코드는 2~3자리 영문 코드여야 합니다.")
      )
      .min(1, "최소 1개 국가를 선택해 주세요.")
      .max(2, "한 번에 최대 2개 국가까지 비교할 수 있습니다."),
    startYear: z.coerce.number().int().min(1960).max(2026),
    endYear: z.coerce.number().int().min(1960).max(2026),
    /** 검색 UI에서 전달한 한국어 지표 표시명 (선택) */
    label: z.string().trim().max(120).optional(),
  })
  .refine((v) => v.startYear < v.endYear, {
    message: "시작 연도는 종료 연도보다 이전이어야 합니다.",
  });

export type ValidatedWorldBankRequest = z.infer<typeof WorldBankRequestSchema>;

export interface WorldBankNormalizedResponse {
  indicatorId: string;
  indicatorLabel: string;
  originalNameEn: string;
  unit: string;
  startYear: number;
  endYear: number;
  countries: Array<{ code: string; name: string }>;
  series: DataSeries[];
  cached: boolean;
  sourceUrl: string;
}

export interface WorldBankSearchItem {
  id: string;
  labelKo: string;
  nameEn: string;
  unitHint: string;
  topic: string;
  note: string;
  isCurated: boolean;
}

export interface WorldBankSearchResponse {
  query: string;
  translatedQuery: string;
  usedAutoTranslation: boolean;
  catalogSize: number;
  totalMatches: number;
  results: WorldBankSearchItem[];
}

interface CacheItem {
  value: WorldBankNormalizedResponse;
  expiresAt: number;
}
const wbCache = new Map<string, CacheItem>();
const WB_CACHE_TTL_MS = 60 * 60 * 1000;

interface RawWdiIndicator {
  id: string;
  name: string;
  sourceNote: string;
  topic: string;
}

let wdiCatalogCache: { items: RawWdiIndicator[]; expiresAt: number } | null =
  null;
const WDI_CATALOG_TTL_MS = 24 * 60 * 60 * 1000; // 24시간 캐시

/**
 * 영문 지표명에서 고등학생이 이해하기 쉬운 단위와 음수 가능 여부를 추론합니다.
 */
export function inferUnitAndScaleFromName(
  nameEn: string,
  maxAbsValue: number
): { unit: string; scale: number; decimals: number; nonNegative: boolean } {
  const lower = nameEn.toLowerCase();
  const canBeNegative =
    /growth|inflation|net |balance|change|rate of change|surplus|deficit|real interest/.test(
      lower
    );

  if (lower.includes("%") || lower.includes("percent")) {
    return { unit: "%", scale: 1, decimals: 2, nonNegative: !canBeNegative };
  }
  if (lower.includes("per 1,000") || lower.includes("per 1000")) {
    return { unit: "명/천 명", scale: 1, decimals: 2, nonNegative: true };
  }
  if (lower.includes("per 100,000")) {
    return { unit: "명/10만 명", scale: 1, decimals: 2, nonNegative: true };
  }
  if (lower.includes("per 100 people")) {
    return { unit: "건/100명", scale: 1, decimals: 2, nonNegative: true };
  }
  if (lower.includes("metric tons per capita") || lower.includes("t co2e/capita")) {
    return { unit: "톤/인", scale: 1, decimals: 2, nonNegative: true };
  }
  if (lower.includes("years") || lower.includes("life expectancy")) {
    return { unit: "세/년", scale: 1, decimals: 2, nonNegative: true };
  }

  const isUsd = lower.includes("us$") || lower.includes("usd");
  if (maxAbsValue >= 1e9) {
    return {
      unit: isUsd ? "억 달러" : "억",
      scale: 1e-8,
      decimals: 2,
      nonNegative: !canBeNegative,
    };
  }
  if (maxAbsValue >= 1e6) {
    return {
      unit: isUsd ? "만 달러" : "만",
      scale: 1e-4,
      decimals: 2,
      nonNegative: !canBeNegative,
    };
  }
  if (maxAbsValue >= 1e4 && isUsd) {
    return {
      unit: "천 달러",
      scale: 1e-3,
      decimals: 2,
      nonNegative: !canBeNegative,
    };
  }

  return {
    unit: isUsd ? "달러" : "값",
    scale: 1,
    decimals: maxAbsValue < 10 ? 3 : 2,
    nonNegative: !canBeNegative,
  };
}

/**
 * World Bank WDI 핵심 지표 목록(source=2, 약 1,460개)을 가져와 서버 메모리에 캐시합니다.
 */
async function loadWdiCatalog(
  fetchImpl: typeof fetch = fetch
): Promise<RawWdiIndicator[]> {
  if (wdiCatalogCache && wdiCatalogCache.expiresAt > Date.now()) {
    return wdiCatalogCache.items;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    const res = await fetchImpl(
      `${WORLD_BANK_BASE_URL}/indicator?source=2&format=json&per_page=2500`,
      {
        method: "GET",
        headers: { Accept: "application/json" },
        cache: "no-store",
        signal: controller.signal,
      }
    );
    clearTimeout(timer);

    if (!res.ok) return [];
    const json = (await res.json()) as unknown;
    if (!Array.isArray(json) || json.length < 2 || !Array.isArray(json[1])) {
      return [];
    }

    const items: RawWdiIndicator[] = (
      json[1] as Array<{
        id?: string;
        name?: string;
        sourceNote?: string;
        topics?: Array<{ value?: string }>;
      }>
    )
      .filter((x) => typeof x.id === "string" && typeof x.name === "string")
      .map((x) => ({
        id: x.id!.trim(),
        name: x.name!.trim(),
        sourceNote: (x.sourceNote ?? "").trim(),
        topic: x.topics?.[0]?.value?.trim() ?? "기타 통계",
      }));

    wdiCatalogCache = {
      items,
      expiresAt: Date.now() + WDI_CATALOG_TTL_MS,
    };
    return items;
  } catch {
    return [];
  }
}

/**
 * 한글 또는 영어 키워드로 World Bank WDI 전체 지표를 자유롭게 검색합니다.
 */
export async function searchWorldBankIndicators(
  rawQuery: string,
  limit: number = 18,
  fetchImpl: typeof fetch = fetch
): Promise<WorldBankSearchResponse> {
  const trimmed = rawQuery.trim();
  const { englishQuery, usedAutoTranslation } =
    await translateSearchQueryToEnglish(trimmed, fetchImpl);

  const catalog = await loadWdiCatalog(fetchImpl);
  const queryLower = trimmed.toLowerCase();
  const enTokens = englishQuery
    .toLowerCase()
    .split(/[\s,/]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);

  // 1) 큐레이션 한글 지표 매칭 (최우선 점수)
  const scored = new Map<
    string,
    { score: number; item: WorldBankSearchItem }
  >();

  for (const cur of WORLD_BANK_INDICATORS) {
    const hayKo = `${cur.label} ${cur.category} ${cur.description} ${cur.id}`.toLowerCase();
    let score = 0;
    if (queryLower && hayKo.includes(queryLower)) score += 120;
    for (const tok of queryLower.split(/\s+/).filter(Boolean)) {
      if (hayKo.includes(tok)) score += 40;
    }
    if (score > 0) {
      scored.set(cur.id, {
        score,
        item: {
          id: cur.id,
          labelKo: cur.label,
          nameEn: cur.id,
          unitHint: cur.unit,
          topic: cur.category,
          note: cur.description,
          isCurated: true,
        },
      });
    }
  }

  // 2) WDI 전체 약 1,460개 영문 지표 검색
  for (const ind of catalog) {
    const nameLower = ind.name.toLowerCase();
    const noteLower = ind.sourceNote.toLowerCase();
    const idLower = ind.id.toLowerCase();

    let score = 0;
    if (idLower === queryLower) score += 200;
    if (englishQuery.length >= 2 && nameLower.includes(englishQuery.toLowerCase())) {
      score += 100;
    }
    if (enTokens.length > 0) {
      let matchedInName = 0;
      let matchedInNote = 0;
      for (const tok of enTokens) {
        if (nameLower.includes(tok)) matchedInName++;
        else if (noteLower.includes(tok)) matchedInNote++;
      }
      if (matchedInName === enTokens.length) score += 80;
      else score += matchedInName * 28 + matchedInNote * 8;
    }

    if (score <= 0) continue;

    // 너무 세분화된 성별/연령 분기보다는 total/전체 지표를 약간 우선
    if (nameLower.includes("total") || !nameLower.includes("female") && !nameLower.includes("male")) {
      score += 6;
    }

    const existing = scored.get(ind.id);
    if (existing) {
      existing.score += score;
      existing.item.nameEn = ind.name;
    } else {
      const curSpec = getWorldBankIndicator(ind.id);
      const inferred = inferUnitAndScaleFromName(ind.name, 100);
      scored.set(ind.id, {
        score,
        item: {
          id: ind.id,
          labelKo: curSpec?.label ?? ind.name,
          nameEn: ind.name,
          unitHint: curSpec?.unit ?? inferred.unit,
          topic: curSpec?.category ?? ind.topic,
          note: curSpec?.description ?? ind.sourceNote.slice(0, 140),
          isCurated: Boolean(curSpec),
        },
      });
    }
  }

  const sortedAll = Array.from(scored.values()).sort((a, b) => b.score - a.score);
  const topSlice = sortedAll.slice(0, limit).map((s) => s.item);

  // 상위 결과 중 영문 제목인 항목만 최대 10건 병렬 한글 번역 (캐시 적중 시 0ms)
  const translatedResults = await Promise.all(
    topSlice.map(async (item, idx) => {
      if (item.isCurated || idx >= 10) return item;
      const koTitle = await translateIndicatorNameToKorean(
        item.nameEn,
        fetchImpl
      );
      return { ...item, labelKo: koTitle };
    })
  );

  return {
    query: trimmed,
    translatedQuery: englishQuery,
    usedAutoTranslation,
    catalogSize: catalog.length || WORLD_BANK_INDICATORS.length,
    totalMatches: sortedAll.length,
    results: translatedResults,
  };
}

interface RawWorldBankRecord {
  indicator?: { id?: string; value?: string };
  country?: { id?: string; value?: string };
  countryiso3code?: string;
  date?: string;
  value?: number | null;
}

export async function fetchWorldBankSeries(
  params: ValidatedWorldBankRequest,
  fetchImpl: typeof fetch = fetch
): Promise<
  | { ok: true; data: WorldBankNormalizedResponse }
  | { ok: false; status: number; code: string; message: string }
> {
  const uniqueCountries = Array.from(new Set(params.countries));
  const cacheKey = `${params.indicator}|${uniqueCountries.join(";")}|${params.startYear}:${params.endYear}|${params.label ?? ""}`;
  const hit = wbCache.get(cacheKey);
  if (hit && hit.expiresAt > Date.now()) {
    return { ok: true, data: { ...hit.value, cached: true } };
  }

  const catalogSpec = getWorldBankIndicator(params.indicator);
  const countryParam = uniqueCountries.join(";");
  const endpoint = `${WORLD_BANK_BASE_URL}/country/${encodeURIComponent(
    countryParam
  )}/indicator/${encodeURIComponent(
    params.indicator
  )}?date=${params.startYear}:${params.endYear}&format=json&per_page=500`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    const res = await fetchImpl(endpoint, {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!res.ok) {
      return {
        ok: false,
        status: 502,
        code: "UPSTREAM_ERROR",
        message: `World Bank API 응답 오류(HTTP ${res.status})가 발생했습니다. 잠시 후 다시 시도해 주세요.`,
      };
    }

    const rawJson = (await res.json()) as unknown;
    if (!Array.isArray(rawJson) || rawJson.length < 2 || !Array.isArray(rawJson[1])) {
      return {
        ok: false,
        status: 404,
        code: "NO_DATA",
        message: "선택한 지표 또는 연도 범위에 해당하는 World Bank 데이터가 없습니다.",
      };
    }

    const records = rawJson[1] as RawWorldBankRecord[];
    const originalNameEn =
      records.find((r) => r.indicator?.value)?.indicator?.value ??
      params.indicator;

    // 원시 값 중 최댓값 파악하여 임의 지표의 스마트 스케일/단위 추론
    let maxAbs = 0;
    for (const r of records) {
      if (typeof r.value === "number" && Number.isFinite(r.value)) {
        const a = Math.abs(r.value);
        if (a > maxAbs) maxAbs = a;
      }
    }

    const inferred = inferUnitAndScaleFromName(originalNameEn, maxAbs);
    const scale = catalogSpec?.scale ?? inferred.scale;
    const decimals = catalogSpec?.decimals ?? inferred.decimals;
    const unit = catalogSpec?.unit ?? inferred.unit;
    const nonNegative = catalogSpec?.nonNegative ?? inferred.nonNegative;
    const indicatorLabel =
      params.label?.trim() ||
      catalogSpec?.label ||
      (await translateIndicatorNameToKorean(originalNameEn, fetchImpl));

    const grouped = new Map<string, Array<{ date: string; value: number }>>();
    for (const c of uniqueCountries) {
      grouped.set(c, []);
    }

    for (const rec of records) {
      if (typeof rec.value !== "number" || !Number.isFinite(rec.value)) continue;
      const yearStr = String(rec.date ?? "").trim();
      if (!/^\d{4}$/.test(yearStr)) continue;
      const iso3 = (rec.countryiso3code || rec.country?.id || "").toUpperCase();
      const matchedCode =
        uniqueCountries.find((c) => c === iso3) ??
        (uniqueCountries.length === 1 ? uniqueCountries[0] : null);
      if (!matchedCode) continue;

      const scaledVal = Number((rec.value * scale).toFixed(decimals));
      grouped.get(matchedCode)?.push({
        date: `${yearStr}-01-01`,
        value: scaledVal,
      });
    }

    const series: DataSeries[] = [];
    const countriesMeta: Array<{ code: string; name: string }> = [];

    for (const code of uniqueCountries) {
      const pts = (grouped.get(code) ?? []).sort((a, b) =>
        a.date.localeCompare(b.date)
      );
      if (pts.length < 2) continue;
      const countryName = getWorldBankCountry(code)?.name ?? code;
      countriesMeta.push({ code, name: countryName });
      series.push({
        id: `wb-${code}-${params.indicator}`,
        name: `${countryName} · ${indicatorLabel}`,
        unit,
        metricKind: unit === "%" ? "rate" : "custom",
        nonNegative,
        points: pts,
      });
    }

    if (series.length === 0) {
      return {
        ok: false,
        status: 404,
        code: "NO_DATA",
        message:
          "선택한 국가·연도 범위에 유효한 통계가 2개 미만입니다. 연도 범위를 넓히거나 다른 지표를 선택해 보세요.",
      };
    }

    const normalized: WorldBankNormalizedResponse = {
      indicatorId: params.indicator,
      indicatorLabel,
      originalNameEn,
      unit,
      startYear: params.startYear,
      endYear: params.endYear,
      countries: countriesMeta,
      series,
      cached: false,
      sourceUrl: `https://data.worldbank.org/indicator/${encodeURIComponent(
        params.indicator
      )}?locations=${encodeURIComponent(uniqueCountries.join("-"))}`,
    };

    if (wbCache.size > 150) wbCache.clear();
    wbCache.set(cacheKey, {
      value: normalized,
      expiresAt: Date.now() + WB_CACHE_TTL_MS,
    });

    return { ok: true, data: normalized };
  } catch {
    return {
      ok: false,
      status: 504,
      code: "NETWORK_ERROR",
      message:
        "World Bank 서버에 연결하지 못했습니다. 잠시 후 다시 시도하거나 CSV/엑셀 업로드를 이용해 주세요.",
    };
  }
}

export function __clearWorldBankCacheForTest(): void {
  wbCache.clear();
  wdiCatalogCache = null;
}
