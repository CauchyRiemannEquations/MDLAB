/**
 * NAVER API HUB (2026+ NCP API Gateway 규격) 서버 전용 클라이언트 및 설정 검증
 *
 * 공식 문서:
 * - https://api.ncloud-docs.com/docs/naver-api-hub-overview
 * - https://api.ncloud-docs.com/docs/naver-api-hub-search-trend
 * - https://api.ncloud-docs.com/docs/naver-api-hub-search-news
 *
 * 보안 원칙:
 * - 인증 키는 오직 서버 환경변수에서만 읽으며 클라이언트 번들에 절대 노출하지 않습니다.
 * - API 오류 발생 시 학습용 가상 데이터를 실제 데이터처럼 자동 대체하지 않습니다.
 */

import { z } from "zod";
import {
  sanitizeExternalUrl,
  sanitizeKeywordInput,
  stripHtmlToPlainText,
} from "./sanitize";
import { parseFlexibleDate } from "@/lib/data/timeAxis";
import type { NewsArticle } from "@/lib/data/types";

export const DEFAULT_NAVER_API_HUB_BASE_URL =
  "https://naverapihub.apigw.ntruss.com";

export interface NaverApiConfigStatus {
  enabled: boolean;
  configured: boolean;
  mode: "live" | "disabled" | "missing_keys";
  message: string;
}

export function getNaverApiConfigStatus(): NaverApiConfigStatus {
  const enableFlag = process.env.ENABLE_NAVER_API?.trim().toLowerCase();
  const isFlagEnabled = enableFlag === "true" || enableFlag === "1";

  const keyId = process.env.NAVER_API_HUB_KEY_ID?.trim();
  const apiKey = process.env.NAVER_API_HUB_KEY?.trim();
  const hasKeys = Boolean(keyId && apiKey);

  if (!isFlagEnabled) {
    return {
      enabled: false,
      configured: hasKeys,
      mode: "disabled",
      message:
        "현재 서버 설정(ENABLE_NAVER_API)에서 외부 네이버 API 호출이 비활성화되어 있습니다. World Bank 공식 통계 또는 CSV/XLSX 파일 업로드로 모든 모델링·미적분 탐구 기능을 이용할 수 있습니다.",
    };
  }

  if (!hasKeys) {
    return {
      enabled: false,
      configured: false,
      mode: "missing_keys",
      message:
        "NAVER API HUB 인증 키(NAVER_API_HUB_KEY_ID, NAVER_API_HUB_KEY)가 설정되지 않았습니다. World Bank 통계나 CSV/XLSX 업로드 기능을 이용해 주세요.",
    };
  }

  return {
    enabled: true,
    configured: true,
    mode: "live",
    message: "NAVER API HUB 연동이 활성화되어 있습니다.",
  };
}

function getAuthHeaders(): Record<string, string> {
  const keyId = process.env.NAVER_API_HUB_KEY_ID?.trim() ?? "";
  const apiKey = process.env.NAVER_API_HUB_KEY?.trim() ?? "";
  return {
    "X-NCP-APIGW-API-KEY-ID": keyId,
    "X-NCP-APIGW-API-KEY": apiKey,
    "Content-Type": "application/json",
  };
}

function getBaseUrl(): string {
  return (
    process.env.NAVER_API_HUB_BASE_URL?.trim().replace(/\/+$/, "") ||
    DEFAULT_NAVER_API_HUB_BASE_URL
  );
}

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const VALID_AGE_CODES = new Set([
  "1",
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
  "8",
  "9",
  "10",
  "11",
]);

export const TrendRequestSchema = z
  .object({
    startDate: z.string().regex(ISO_DATE_REGEX, "시작일은 YYYY-MM-DD 형식이어야 합니다."),
    endDate: z.string().regex(ISO_DATE_REGEX, "종료일은 YYYY-MM-DD 형식이어야 합니다."),
    timeUnit: z.enum(["date", "week", "month"]),
    keywordGroups: z
      .array(
        z.object({
          groupName: z.string().trim().min(1, "주제어 이름을 입력해 주세요.").max(40),
          keywords: z
            .array(z.string().trim().min(1).max(60))
            .min(1, "검색어를 1개 이상 입력해 주세요.")
            .max(20, "주제어당 검색어는 최대 20개입니다."),
        })
      )
      .min(1, "최소 1개의 주제어 묶음이 필요합니다.")
      .max(5, "한 번에 비교할 수 있는 주제어는 최대 5개입니다."),
    device: z.enum(["", "pc", "mo"]).optional(),
    gender: z.enum(["", "m", "f"]).optional(),
    ages: z
      .array(z.string())
      .refine(
        (arr) => arr.every((code) => VALID_AGE_CODES.has(code)),
        "올바르지 않은 연령대 코드가 포함되어 있습니다."
      )
      .optional(),
  })
  .refine((data) => data.startDate <= data.endDate, {
    message: "조회 시작일은 종료일보다 같거나 이전이어야 합니다.",
  })
  .refine((data) => data.startDate >= "2016-01-01", {
    message: "네이버 검색어 트렌드는 2016-01-01 이후 데이터부터 조회할 수 있습니다.",
  });

export type ValidatedTrendRequest = z.infer<typeof TrendRequestSchema>;

export const NewsRequestSchema = z.object({
  query: z.string().trim().min(1, "뉴스 검색어를 입력해 주세요.").max(80),
  display: z.coerce.number().int().min(1).max(30).default(15),
  start: z.coerce.number().int().min(1).max(100).default(1),
  sort: z.enum(["sim", "date"]).default("sim"),
});

export type ValidatedNewsRequest = z.infer<typeof NewsRequestSchema>;

// 단기 메모리 캐시 (수업 중 30명이 동일 키워드를 조회할 때 중복 호출 완화; 약관 준수를 위해 기본 TTL 180초 제한, 0이면 비활성화)
interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}
const trendShortCache = new Map<string, CacheEntry<NaverTrendNormalizedResponse>>();

export interface NaverTrendNormalizedResponse {
  startDate: string;
  endDate: string;
  timeUnit: "date" | "week" | "month";
  results: Array<{
    title: string;
    keywords: string[];
    data: Array<{ period: string; ratio: number }>;
  }>;
  cached: boolean;
  notice: string;
}

export interface NaverApiFailure {
  ok: false;
  status: number;
  code:
    | "API_DISABLED"
    | "MISSING_KEYS"
    | "INVALID_PARAMS"
    | "RATE_LIMITED"
    | "AUTH_FAILED"
    | "QUOTA_EXCEEDED"
    | "UPSTREAM_ERROR"
    | "NETWORK_ERROR";
  message: string;
}

export async function fetchNaverSearchTrend(
  params: ValidatedTrendRequest,
  fetchImpl: typeof fetch = fetch
): Promise<
  | { ok: true; data: NaverTrendNormalizedResponse }
  | NaverApiFailure
> {
  const status = getNaverApiConfigStatus();
  if (!status.enabled) {
    return {
      ok: false,
      status: 503,
      code: status.mode === "disabled" ? "API_DISABLED" : "MISSING_KEYS",
      message: status.message,
    };
  }

  // 입력값 정제
  const payload: Record<string, unknown> = {
    startDate: params.startDate,
    endDate: params.endDate,
    timeUnit: params.timeUnit,
    keywordGroups: params.keywordGroups.map((g) => ({
      groupName: sanitizeKeywordInput(g.groupName, 40),
      keywords: g.keywords
        .map((k) => sanitizeKeywordInput(k, 60))
        .filter((k) => k.length > 0),
    })),
  };
  if (params.device) payload.device = params.device;
  if (params.gender) payload.gender = params.gender;
  if (params.ages && params.ages.length > 0) payload.ages = params.ages;

  const cacheTtlSec = Math.min(
    600,
    Math.max(0, Number(process.env.NAVER_TREND_CACHE_TTL_SECONDS ?? "180") || 0)
  );
  const cacheKey = JSON.stringify(payload);
  if (cacheTtlSec > 0) {
    const hit = trendShortCache.get(cacheKey);
    if (hit && hit.expiresAt > Date.now()) {
      return {
        ok: true,
        data: { ...hit.value, cached: true },
      };
    }
  }

  const endpoint = `${getBaseUrl()}/search-trend/v1/search`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    const res = await fetchImpl(endpoint, {
      method: "POST",
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
      cache: "no-store",
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (res.status === 401 || res.status === 403) {
      return {
        ok: false,
        status: 502,
        code: "AUTH_FAILED",
        message:
          "NAVER API HUB 인증에 실패했습니다. 서버 환경변수(X-NCP-APIGW-API-KEY-ID / KEY)와 NCP 콘솔의 서비스 구독 상태를 확인해 주세요.",
      };
    }
    if (res.status === 429) {
      return {
        ok: false,
        status: 429,
        code: "QUOTA_EXCEEDED",
        message:
          "NAVER API HUB 호출 한도를 초과했습니다. 잠시 후 다시 시도하거나 CSV/XLSX·학습용 가상 데이터 모드를 이용해 주세요.",
      };
    }
    if (!res.ok) {
      return {
        ok: false,
        status: 502,
        code: "UPSTREAM_ERROR",
        message: `NAVER API HUB 검색어 트렌드 응답 오류(HTTP ${res.status})가 발생했습니다. 조회 조건을 확인한 뒤 다시 시도해 주세요.`,
      };
    }

    const rawJson = (await res.json()) as {
      startDate?: string;
      endDate?: string;
      timeUnit?: "date" | "week" | "month";
      results?: Array<{
        title?: string;
        keywords?: string[];
        data?: Array<{ period?: string; ratio?: number }>;
      }>;
    };

    const normalized: NaverTrendNormalizedResponse = {
      startDate: rawJson.startDate ?? params.startDate,
      endDate: rawJson.endDate ?? params.endDate,
      timeUnit: rawJson.timeUnit ?? params.timeUnit,
      results: (rawJson.results ?? []).map((r) => ({
        title: stripHtmlToPlainText(r.title ?? ""),
        keywords: (r.keywords ?? []).map((k) => stripHtmlToPlainText(k)),
        data: (r.data ?? [])
          .filter(
            (d) =>
              typeof d.period === "string" &&
              typeof d.ratio === "number" &&
              Number.isFinite(d.ratio)
          )
          .map((d) => ({
            period: d.period!,
            ratio: d.ratio!,
          })),
      })),
      cached: false,
      notice:
        "검색어 트렌드 지수(0~100)는 실제 검색 횟수가 아니라 조회 기간 중 최댓값을 100으로 정규화한 상대적 검색 관심도입니다.",
    };

    if (cacheTtlSec > 0) {
      if (trendShortCache.size > 100) trendShortCache.clear();
      trendShortCache.set(cacheKey, {
        value: normalized,
        expiresAt: Date.now() + cacheTtlSec * 1000,
      });
    }

    return { ok: true, data: normalized };
  } catch {
    return {
      ok: false,
      status: 504,
      code: "NETWORK_ERROR",
      message:
        "NAVER API HUB 서버에 연결하지 못했습니다. 네트워크 상태를 확인하거나 파일 업로드·학습용 가상 데이터 모드를 이용해 주세요.",
    };
  }
}

export interface NaverNewsNormalizedResponse {
  query: string;
  lastBuildDate: string;
  totalReported: number;
  start: number;
  display: number;
  items: NewsArticle[];
  notice: string;
}

export async function fetchNaverNews(
  params: ValidatedNewsRequest,
  fetchImpl: typeof fetch = fetch
): Promise<
  | { ok: true; data: NaverNewsNormalizedResponse }
  | NaverApiFailure
> {
  const status = getNaverApiConfigStatus();
  if (!status.enabled) {
    return {
      ok: false,
      status: 503,
      code: status.mode === "disabled" ? "API_DISABLED" : "MISSING_KEYS",
      message: status.message,
    };
  }

  const cleanQuery = sanitizeKeywordInput(params.query, 80);
  const qs = new URLSearchParams({
    query: cleanQuery,
    display: String(params.display),
    start: String(params.start),
    sort: params.sort,
    format: "json",
  });
  const endpoint = `${getBaseUrl()}/search/v1/news?${qs.toString()}`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    const res = await fetchImpl(endpoint, {
      method: "GET",
      headers: {
        "X-NCP-APIGW-API-KEY-ID": process.env.NAVER_API_HUB_KEY_ID?.trim() ?? "",
        "X-NCP-APIGW-API-KEY": process.env.NAVER_API_HUB_KEY?.trim() ?? "",
      },
      cache: "no-store",
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (res.status === 401 || res.status === 403) {
      return {
        ok: false,
        status: 502,
        code: "AUTH_FAILED",
        message:
          "NAVER API HUB 뉴스 검색 인증에 실패했습니다. 서버 키 설정과 Search API 구독 여부를 확인해 주세요.",
      };
    }
    if (res.status === 429) {
      return {
        ok: false,
        status: 429,
        code: "QUOTA_EXCEEDED",
        message: "NAVER API HUB 뉴스 검색 호출 한도를 초과했습니다. 잠시 후 다시 시도해 주세요.",
      };
    }
    if (!res.ok) {
      return {
        ok: false,
        status: 502,
        code: "UPSTREAM_ERROR",
        message: `NAVER API HUB 뉴스 검색 응답 오류(HTTP ${res.status})가 발생했습니다.`,
      };
    }

    const rawJson = (await res.json()) as {
      lastBuildDate?: string;
      total?: number;
      start?: number;
      display?: number;
      items?: Array<{
        title?: string;
        originallink?: string;
        link?: string;
        description?: string;
        pubDate?: string;
      }>;
    };

    const items: NewsArticle[] = (rawJson.items ?? []).map((item, idx) => {
      const pubDateRaw = stripHtmlToPlainText(item.pubDate ?? "");
      return {
        id: `news-${params.start}-${idx}`,
        title: stripHtmlToPlainText(item.title ?? ""),
        description: stripHtmlToPlainText(item.description ?? ""),
        pubDate: pubDateRaw,
        pubDateIso: parseFlexibleDate(pubDateRaw),
        originallink: sanitizeExternalUrl(item.originallink),
        link: sanitizeExternalUrl(item.link),
        isSample: false,
      };
    });

    return {
      ok: true,
      data: {
        query: cleanQuery,
        lastBuildDate: stripHtmlToPlainText(rawJson.lastBuildDate ?? ""),
        totalReported: typeof rawJson.total === "number" ? rawJson.total : items.length,
        start: rawJson.start ?? params.start,
        display: rawJson.display ?? items.length,
        items,
        notice:
          "뉴스 검색 API는 조회 개수 및 페이지네이션 제한이 있으므로 표시된 기사 목록을 해당 기간의 전체 기사 수로 해석하지 마세요. 원문 링크를 통해 사회적 배경을 확인하는 용도로 활용합니다.",
      },
    };
  } catch {
    return {
      ok: false,
      status: 504,
      code: "NETWORK_ERROR",
      message: "NAVER API HUB 뉴스 검색 서버에 연결하지 못했습니다.",
    };
  }
}

export function __clearTrendCacheForTest(): void {
  trendShortCache.clear();
}
