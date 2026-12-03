/**
 * 서버리스 환경(Vercel 등) 대응 호출 빈도 제한(Rate Limit) 및 일일 한도 관리
 *
 * 1) UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN 이 설정된 경우:
 *    Upstash Redis REST API를 통해 여러 서버리스 인스턴스 간 분산 원자적 카운터를 유지합니다.
 * 2) Redis가 설정되지 않은 로컬/단일 인스턴스 환경:
 *    메모리 슬라이딩 윈도우 및 일일 한도 카운터로 폴백합니다.
 */

export interface RateLimitCheckResult {
  allowed: boolean;
  remaining: number;
  limit: number;
  resetAtMs: number;
  reason?: "IP_RATE_LIMIT" | "DAILY_QUOTA_EXCEEDED";
  backend: "upstash-redis" | "memory";
}

interface MemoryBucket {
  count: number;
  resetAtMs: number;
}

const memoryIpBuckets = new Map<string, MemoryBucket>();
const memoryDailyBuckets = new Map<string, { count: number; dateKey: string }>();

function getTodayKstKey(): string {
  const kst = new Date(Date.now() + 9 * 60 * 60 * 1000);
  return kst.toISOString().slice(0, 10);
}

/**
 * Upstash Redis REST API로 단일 키의 증가 및 TTL 설정을 수행합니다.
 */
async function incrementUpstashCounter(
  redisUrl: string,
  redisToken: string,
  key: string,
  ttlSeconds: number
): Promise<number | null> {
  try {
    const pipelineUrl = `${redisUrl.replace(/\/+$/, "")}/pipeline`;
    const res = await fetch(pipelineUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${redisToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        ["INCR", key],
        ["EXPIRE", key, ttlSeconds, "NX"],
      ]),
      cache: "no-store",
    });

    if (!res.ok) return null;
    const json = (await res.json()) as Array<{ result?: number }>;
    const count = json?.[0]?.result;
    return typeof count === "number" ? count : null;
  } catch {
    return null;
  }
}

export interface RateLimitOptions {
  namespace: string;
  identifier: string;
  windowSeconds: number;
  maxRequestsPerWindow: number;
  dailyGlobalLimit: number;
}

export async function checkRateLimit(
  options: RateLimitOptions
): Promise<RateLimitCheckResult> {
  const {
    namespace,
    identifier,
    windowSeconds,
    maxRequestsPerWindow,
    dailyGlobalLimit,
  } = options;

  const now = Date.now();
  const windowBucket = Math.floor(now / (windowSeconds * 1000));
  const resetAtMs = (windowBucket + 1) * windowSeconds * 1000;
  const dateKey = getTodayKstKey();

  const redisUrl = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();

  if (redisUrl && redisToken) {
    const ipKey = `mdlab:rl:${namespace}:ip:${identifier}:${windowBucket}`;
    const dailyKey = `mdlab:rl:${namespace}:daily:${dateKey}`;

    const [ipCount, dailyCount] = await Promise.all([
      incrementUpstashCounter(redisUrl, redisToken, ipKey, windowSeconds + 5),
      incrementUpstashCounter(redisUrl, redisToken, dailyKey, 60 * 60 * 26),
    ]);

    if (ipCount !== null && dailyCount !== null) {
      if (dailyCount > dailyGlobalLimit) {
        return {
          allowed: false,
          remaining: 0,
          limit: dailyGlobalLimit,
          resetAtMs,
          reason: "DAILY_QUOTA_EXCEEDED",
          backend: "upstash-redis",
        };
      }
      if (ipCount > maxRequestsPerWindow) {
        return {
          allowed: false,
          remaining: 0,
          limit: maxRequestsPerWindow,
          resetAtMs,
          reason: "IP_RATE_LIMIT",
          backend: "upstash-redis",
        };
      }
      return {
        allowed: true,
        remaining: Math.max(0, maxRequestsPerWindow - ipCount),
        limit: maxRequestsPerWindow,
        resetAtMs,
        backend: "upstash-redis",
      };
    }
  }

  // 메모리 폴백 (오래된 버킷 정리)
  if (memoryIpBuckets.size > 500) {
    for (const [k, v] of memoryIpBuckets.entries()) {
      if (v.resetAtMs <= now) memoryIpBuckets.delete(k);
    }
  }

  // 일일 글로벌 한도 확인
  const dailyBucketKey = `${namespace}:${dateKey}`;
  const currentDaily = memoryDailyBuckets.get(dailyBucketKey) ?? {
    count: 0,
    dateKey,
  };
  if (currentDaily.count >= dailyGlobalLimit) {
    return {
      allowed: false,
      remaining: 0,
      limit: dailyGlobalLimit,
      resetAtMs,
      reason: "DAILY_QUOTA_EXCEEDED",
      backend: "memory",
    };
  }

  // IP 단위 윈도우 한도 확인
  const ipMemKey = `${namespace}:${identifier}`;
  const existingIp = memoryIpBuckets.get(ipMemKey);
  let nextIpCount = 1;
  let nextReset = now + windowSeconds * 1000;

  if (existingIp && existingIp.resetAtMs > now) {
    nextIpCount = existingIp.count + 1;
    nextReset = existingIp.resetAtMs;
  }

  if (nextIpCount > maxRequestsPerWindow) {
    return {
      allowed: false,
      remaining: 0,
      limit: maxRequestsPerWindow,
      resetAtMs: nextReset,
      reason: "IP_RATE_LIMIT",
      backend: "memory",
    };
  }

  memoryIpBuckets.set(ipMemKey, { count: nextIpCount, resetAtMs: nextReset });
  memoryDailyBuckets.set(dailyBucketKey, {
    count: currentDaily.count + 1,
    dateKey,
  });

  return {
    allowed: true,
    remaining: Math.max(0, maxRequestsPerWindow - nextIpCount),
    limit: maxRequestsPerWindow,
    resetAtMs: nextReset,
    backend: "memory",
  };
}

/**
 * 테스트 격리를 위한 메모리 레이트 리미터 초기화 유틸리티
 */
export function __resetMemoryRateLimitForTest(): void {
  memoryIpBuckets.clear();
  memoryDailyBuckets.clear();
}

/**
 * 요청 객체에서 클라이언트 식별자(IP)를 안전하게 추출합니다.
 */
export function getClientIdentifier(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const firstIp = forwarded.split(",")[0]?.trim();
    if (firstIp) return firstIp.slice(0, 64);
  }
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 64);
  return "local-client";
}
