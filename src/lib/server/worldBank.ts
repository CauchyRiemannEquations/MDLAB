/**
 * World Bank Open Data API v2 서버 클라이언트 (무료 · API 키 불필요)
 *
 * 공식 엔드포인트:
 * GET https://api.worldbank.org/v2/country/{iso3;iso3}/indicator/{indicatorId}?date={start}:{end}&format=json&per_page=500
 */

import { z } from "zod";
import {
  getWorldBankCountry,
  getWorldBankIndicator,
} from "@/lib/data/worldBankCatalog";
import type { DataSeries } from "@/lib/data/types";

const WORLD_BANK_BASE_URL = "https://api.worldbank.org/v2";

export const WorldBankRequestSchema = z
  .object({
    indicator: z
      .string()
      .trim()
      .regex(/^[A-Z0-9._-]+$/i, "올바른 World Bank 지표 코드가 아닙니다.")
      .max(40),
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
  })
  .refine((v) => v.startYear < v.endYear, {
    message: "시작 연도는 종료 연도보다 이전이어야 합니다.",
  });

export type ValidatedWorldBankRequest = z.infer<typeof WorldBankRequestSchema>;

export interface WorldBankNormalizedResponse {
  indicatorId: string;
  indicatorLabel: string;
  unit: string;
  startYear: number;
  endYear: number;
  countries: Array<{ code: string; name: string }>;
  series: DataSeries[];
  cached: boolean;
  sourceUrl: string;
}

interface CacheItem {
  value: WorldBankNormalizedResponse;
  expiresAt: number;
}
const wbCache = new Map<string, CacheItem>();
const WB_CACHE_TTL_MS = 60 * 60 * 1000; // 연도별 공공 통계는 1시간 단기 캐시 (학급 30명 동시조회 즉시 응답)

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
  const cacheKey = `${params.indicator}|${uniqueCountries.join(";")}|${params.startYear}:${params.endYear}`;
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
    const scale = catalogSpec?.scale ?? 1;
    const decimals = catalogSpec?.decimals ?? 2;
    const unit = catalogSpec?.unit ?? "값";
    const indicatorLabel =
      catalogSpec?.label ?? records[0]?.indicator?.value ?? params.indicator;
    const nonNegative = catalogSpec?.nonNegative ?? false;

    const grouped = new Map<string, Array<{ date: string; value: number }>>();
    for (const c of uniqueCountries) {
      grouped.set(c, []);
    }

    for (const rec of records) {
      if (typeof rec.value !== "number" || !Number.isFinite(rec.value)) continue;
      const yearStr = String(rec.date ?? "").trim();
      if (!/^\d{4}$/.test(yearStr)) continue;
      const iso3 = (rec.countryiso3code || rec.country?.id || "").toUpperCase();
      // World Bank는 2자리/3자리 코드를 혼용할 수 있으므로 요청한 국가 코드와 매칭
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
          "선택한 기간에 유효한 연도별 통계가 2개 미만입니다. 연도 범위를 넓혀 다시 조회해 주세요.",
      };
    }

    const normalized: WorldBankNormalizedResponse = {
      indicatorId: params.indicator,
      indicatorLabel,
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
}
