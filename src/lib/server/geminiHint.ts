/**
 * 선택적 Gemini 소크라테스식 해석 귀띔 서버 모듈
 *
 * - 공식 @google/genai SDK (Interactions API, v1) 및 최신 저비용 모델 gemini-3.5-flash-lite 사용
 * - GEMINI_API_KEY 가 서버 환경변수에 설정되고 ENABLE_GEMINI_HINT !== "false" 일 때만 활성화
 * - 보안·교육 원칙:
 *   1) 학생 이름·학번·작성 메모 등 개인정보는 절대 전송하지 않음
 *   2) 계산 정답을 선공개하거나 보고서 결론을 대신 작성하지 않음
 *   3) 오직 "그래프의 미분/정적분 의미 귀띔 + 생각해 볼 사회적 배경 힌트 + 탐구 질문"만 JSON으로 반환
 *   4) 동일 지표·구간 요청은 1시간 캐싱하여 학급 30명 동시 접속 시 비용과 RPM 부담 최소화
 */

import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { stripHtmlToPlainText } from "./sanitize";

export const DEFAULT_GEMINI_HINT_MODEL = "gemini-3.5-flash-lite";

export interface GeminiHintConfigStatus {
  enabled: boolean;
  model: string;
}

export function getGeminiHintStatus(): GeminiHintConfigStatus {
  const flag = process.env.ENABLE_GEMINI_HINT?.trim().toLowerCase();
  const hasKey = Boolean(process.env.GEMINI_API_KEY?.trim());
  const enabled = hasKey && flag !== "false" && flag !== "0";
  const model =
    process.env.GEMINI_HINT_MODEL?.trim() || DEFAULT_GEMINI_HINT_MODEL;
  return { enabled, model };
}

export const GeminiHintRequestSchema = z.object({
  stage: z.enum(["derivative", "integral"]),
  seriesName: z.string().trim().min(1).max(120),
  comparisonName: z.string().trim().max(120).optional(),
  unit: z.string().trim().min(1).max(40),
  timeUnitLabel: z.string().trim().min(1).max(12),
  startDate: z.string().trim().min(4).max(20),
  endDate: z.string().trim().min(4).max(20),
  degree: z.number().int().min(1).max(4),
  /** 추세 방향 요약(예: "전반적으로 하락", "상승 후 하락") — 정답 수치는 미전송 */
  shapeSummary: z.string().trim().min(1).max(240),
  /** 추가 참고 (예: 비교 구간 존재 여부, 음수 영역 포함 여부) */
  extraNote: z.string().trim().max(200).optional(),
});

export type ValidatedGeminiHintRequest = z.infer<
  typeof GeminiHintRequestSchema
>;

export interface GeminiSocraticHint {
  meaningHint: string;
  realWorldClues: string[];
  thinkingQuestions: string[];
  caution: string;
  cached: boolean;
  model: string;
}

interface HintCacheItem {
  value: GeminiSocraticHint;
  expiresAt: number;
}
const hintCache = new Map<string, HintCacheItem>();
const HINT_CACHE_TTL_MS = 60 * 60 * 1000; // 1시간 캐시

const SYSTEM_INSTRUCTION = `당신은 대한민국 고등학교 2학년 미적분Ⅰ 수업을 돕는 소크라테스식 수학 튜터입니다.
학생이 실제 시계열 데이터를 다항함수로 근사한 그래프를 보고, 미분 또는 정적분이 현실에서 어떤 의미를 갖는지 감을 잡도록 짧은 귀띔만 제공합니다.

반드시 지킬 규칙:
1. 보고서 문장이나 결론을 대신 써주지 마세요. 학생이 스스로 생각할 실마리만 짧고 친절한 한국어로 주세요.
2. 정확한 도함수 식이나 정적분 계산 정답 숫자를 만들어내거나 추측하지 마세요.
3. 검색어 트렌드(0~100)라면 실제 검색 횟수가 아닌 상대적 관심도임을 지키고, 사회적 사건 언급 시 상관관계와 인과관계를 단정하지 마세요.
4. 반드시 아래 JSON 형식으로만 응답하세요 (마크다운 코드블록 없이 순수 JSON 객체):
{
  "meaningHint": "이 데이터에서 미분(또는 정적분)이 현실적으로 무엇을 뜻하는지 고등학생 눈높이 2~3문장 설명",
  "realWorldClues": ["그래프 변화와 연결해 조사해 볼 만한 실제 사회·경제·과학적 배경 키워드 또는 시기 힌트 2~3개 (각 1문장)"],
  "thinkingQuestions": ["학생이 직접 답을 고민해 볼 탐구 질문 2개"]
}`;

function extractJsonObject(rawText: string): {
  meaningHint?: string;
  realWorldClues?: string[];
  thinkingQuestions?: string[];
} | null {
  const cleaned = rawText
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return null;

  try {
    return JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    return null;
  }
}

export type GeminiInteractionRunner = (params: {
  apiKey: string;
  model: string;
  systemInstruction: string;
  input: string;
}) => Promise<string | null>;

async function defaultGeminiRunner(params: {
  apiKey: string;
  model: string;
  systemInstruction: string;
  input: string;
}): Promise<string | null> {
  const client = new GoogleGenAI({ apiKey: params.apiKey });
  const interaction = await client.interactions.create({
    model: params.model,
    system_instruction: params.systemInstruction,
    input: params.input,
    store: false,
    generation_config: {
      max_output_tokens: 500,
    },
  });
  return interaction.output_text ?? null;
}

export async function generateGeminiSocraticHint(
  req: ValidatedGeminiHintRequest,
  runner: GeminiInteractionRunner = defaultGeminiRunner
): Promise<
  | { ok: true; data: GeminiSocraticHint }
  | { ok: false; status: number; code: string; message: string }
> {
  const status = getGeminiHintStatus();
  if (!status.enabled) {
    return {
      ok: false,
      status: 503,
      code: "GEMINI_DISABLED",
      message:
        "현재 서버에 Gemini AI 힌트 키가 설정되어 있지 않습니다. 기본 제공되는 규칙 기반 해석 귀띔을 이용해 주세요.",
    };
  }

  const cacheKey = JSON.stringify(req);
  const hit = hintCache.get(cacheKey);
  if (hit && hit.expiresAt > Date.now()) {
    return { ok: true, data: { ...hit.value, cached: true } };
  }

  const stageLabel =
    req.stage === "derivative" ? "미분(변화율·증감·극값)" : "정적분(누적·평균값·넓이)";

  const userPrompt = [
    `[탐구 단계] ${stageLabel}`,
    `[주 데이터] ${stripHtmlToPlainText(req.seriesName)} (세로축 단위: ${stripHtmlToPlainText(req.unit)})`,
    ...(req.comparisonName
      ? [`[비교 데이터] ${stripHtmlToPlainText(req.comparisonName)}`]
      : []),
    `[기간 및 시간축] ${req.startDate} ~ ${req.endDate} (가로축 단위: ${req.timeUnitLabel})`,
    `[모델 차수] ${req.degree}차 다항함수`,
    `[관찰된 추세 요약] ${stripHtmlToPlainText(req.shapeSummary)}`,
    ...(req.extraNote ? [`[추가 특징] ${stripHtmlToPlainText(req.extraNote)}`] : []),
    "위 데이터를 처음 보는 고등학교 2학년 학생에게 해석 귀띔을 JSON으로 제공해 주세요.",
  ].join("\n");

  try {
    const rawOutput = await runner({
      apiKey: process.env.GEMINI_API_KEY!.trim(),
      model: status.model,
      systemInstruction: SYSTEM_INSTRUCTION,
      input: userPrompt,
    });

    if (!rawOutput) {
      return {
        ok: false,
        status: 502,
        code: "EMPTY_RESPONSE",
        message: "AI 귀띔 응답이 비어 있습니다. 잠시 후 다시 시도해 주세요.",
      };
    }

    const parsed = extractJsonObject(rawOutput);
    const meaningHint = stripHtmlToPlainText(
      parsed?.meaningHint || rawOutput.slice(0, 320)
    );
    const realWorldClues = Array.isArray(parsed?.realWorldClues)
      ? parsed!.realWorldClues
          .map((s) => stripHtmlToPlainText(String(s)))
          .filter(Boolean)
          .slice(0, 3)
      : [];
    const thinkingQuestions = Array.isArray(parsed?.thinkingQuestions)
      ? parsed!.thinkingQuestions
          .map((s) => stripHtmlToPlainText(String(s)))
          .filter(Boolean)
          .slice(0, 3)
      : [];

    const result: GeminiSocraticHint = {
      meaningHint,
      realWorldClues,
      thinkingQuestions,
      caution:
        "AI 귀띔은 생각의 실마리일 뿐입니다. 실제 사건과 데이터 변화의 인과관계는 뉴스·공공자료로 직접 확인하고 자신의 말로 정리하세요.",
      cached: false,
      model: status.model,
    };

    if (hintCache.size > 200) hintCache.clear();
    hintCache.set(cacheKey, {
      value: result,
      expiresAt: Date.now() + HINT_CACHE_TTL_MS,
    });

    return { ok: true, data: result };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (/429|RESOURCE_EXHAUSTED|quota/i.test(msg)) {
      return {
        ok: false,
        status: 429,
        code: "QUOTA_EXCEEDED",
        message:
          "현재 AI 힌트 동시 요청이 많습니다. 10~20초 뒤 다시 시도하거나 위의 기본 해석 귀띔을 참고해 주세요.",
      };
    }
    return {
      ok: false,
      status: 502,
      code: "GEMINI_ERROR",
      message:
        "AI 맥락 귀띔을 불러오지 못했습니다. 위의 기본 해석 귀띔을 참고해 탐구를 계속 진행해 주세요.",
    };
  }
}

export function __clearGeminiHintCacheForTest(): void {
  hintCache.clear();
}
