"use client";

import React, { useEffect, useState } from "react";
import { ChevronDown, ChevronUp, Compass, Sparkles } from "lucide-react";
import type {
  DerivativeMeaningGuide,
  IntegralMeaningGuide,
} from "@/lib/math/interpretationGuide";
import { Button } from "@/components/ui/button";

interface AiHintData {
  meaningHint: string;
  realWorldClues: string[];
  thinkingQuestions: string[];
  caution: string;
  cached: boolean;
}

export interface AiHintContextPayload {
  stage: "derivative" | "integral";
  seriesName: string;
  comparisonName?: string;
  unit: string;
  timeUnitLabel: string;
  startDate: string;
  endDate: string;
  degree: number;
  shapeSummary: string;
  extraNote?: string;
}

interface InterpretationGuideBoxProps {
  stage: "derivative" | "integral";
  derivativeGuide?: DerivativeMeaningGuide;
  integralGuide?: IntegralMeaningGuide;
  aiContext: AiHintContextPayload;
}

export function InterpretationGuideBox({
  stage,
  derivativeGuide,
  integralGuide,
  aiContext,
}: InterpretationGuideBoxProps) {
  const [expanded, setExpanded] = useState(true);
  const [aiAvailable, setAiAvailable] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiHint, setAiHint] = useState<AiHintData | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/ai/status")
      .then((r) => r.json())
      .then((d: { enabled?: boolean }) => {
        if (active) setAiAvailable(Boolean(d.enabled));
      })
      .catch(() => {
        if (active) setAiAvailable(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // 데이터나 단계가 바뀌면 이전 AI 힌트 초기화
  const contextSignature = `${aiContext.stage}|${aiContext.seriesName}|${aiContext.startDate}|${aiContext.endDate}|${aiContext.degree}`;
  const [lastSignature, setLastSignature] = useState(contextSignature);
  if (contextSignature !== lastSignature) {
    setLastSignature(contextSignature);
    setAiHint(null);
    setAiError(null);
  }

  const handleFetchAiHint = async () => {
    setAiError(null);
    setAiLoading(true);
    try {
      const res = await fetch("/api/ai/hint", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(aiContext),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setAiError(
          json.message || "AI 맥락 귀띔을 불러오지 못했습니다."
        );
        return;
      }
      setAiHint(json.data as AiHintData);
    } catch {
      setAiError("네트워크 오류로 AI 귀띔을 불러오지 못했습니다.");
    } finally {
      setAiLoading(false);
    }
  };

  const title =
    stage === "derivative"
      ? "이 그래프에서 미분 f'(x)가 뜻하는 것"
      : "이 그래프에서 정적분이 뜻하는 것";

  return (
    <div className="mt-4 rounded-2xl border border-[#4fdbc8]/55 bg-[#71f8e4]/18 p-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex items-center gap-1.5 font-bold text-[#003b34] transition-colors hover:text-[#006194] cursor-pointer"
        >
          <Compass className="h-4 w-4 text-[#006b5f]" />
          <span>{title}</span>
          {expanded ? (
            <ChevronUp className="h-3.5 w-3.5 text-[#006b5f]/70" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5 text-[#006b5f]/70" />
          )}
        </button>

        {aiAvailable && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 rounded-full border-[#b8d4e6] bg-white/95 px-3 text-[11px] text-[#006194] hover:bg-[#cce5ff]/35"
            disabled={aiLoading}
            onClick={() => {
              setExpanded(true);
              handleFetchAiHint();
            }}
          >
            <Sparkles className="h-3.5 w-3.5 text-[#007bb9]" />
            {aiLoading
              ? "맥락 귀띔 생성 중..."
              : aiHint
                ? "AI 맥락 귀띔 새로고침"
                : "AI 맥락 귀띔 받기"}
          </Button>
        )}
      </div>

      {expanded && (
        <div className="mt-3 space-y-2.5 border-t border-[#4fdbc8]/35 pt-3 leading-relaxed text-[#2d3b45]">
          {/* 규칙 기반 미분 해석 귀띔 */}
          {stage === "derivative" && derivativeGuide && (
            <>
              <p className="font-semibold text-[#131b2e]">
                {derivativeGuide.headline}
              </p>
              <p className="text-[#3f4850]">{derivativeGuide.unitMeaning}</p>
              <div className="grid gap-2 sm:grid-cols-3">
                <div className="flex items-start gap-2 rounded-xl border border-[#d5e2ec]/70 bg-white/90 px-3 py-2 text-[11px]">
                  <span className="shrink-0 rounded-full bg-[#cce5ff] px-2 py-0.5 font-semibold text-[#004b73]">
                    양수(+)
                  </span>
                  <span className="text-[#3f4850]">
                    {derivativeGuide.signReading.positive.replace(/^f'\(x\)\s*>\s*0\s*:\s*/, "")}
                  </span>
                </div>
                <div className="flex items-start gap-2 rounded-xl border border-[#d5e2ec]/70 bg-white/90 px-3 py-2 text-[11px]">
                  <span className="shrink-0 rounded-full bg-[#ffdcc0] px-2 py-0.5 font-semibold text-[#6b3b00]">
                    0
                  </span>
                  <span className="text-[#3f4850]">
                    {derivativeGuide.signReading.zero.replace(/^f'\(x\)\s*=\s*0\s*:\s*/, "")}
                  </span>
                </div>
                <div className="flex items-start gap-2 rounded-xl border border-[#d5e2ec]/70 bg-white/90 px-3 py-2 text-[11px]">
                  <span className="shrink-0 rounded-full bg-[#71f8e4]/70 px-2 py-0.5 font-semibold text-[#005048]">
                    음수(-)
                  </span>
                  <span className="text-[#3f4850]">
                    {derivativeGuide.signReading.negative.replace(/^f'\(x\)\s*<\s*0\s*:\s*/, "")}
                  </span>
                </div>
              </div>
              <p className="text-[11px] text-[#3f4850]">
                <strong className="text-[#131b2e]">핵심 포인트:</strong>{" "}
                {derivativeGuide.maxVsFastestTip}
              </p>
            </>
          )}

          {/* 규칙 기반 정적분 해석 귀띔 */}
          {stage === "integral" && integralGuide && (
            <>
              <p className="font-semibold text-[#131b2e]">
                {integralGuide.headline}
              </p>
              <p className="text-[#3f4850]">{integralGuide.howToRead}</p>
              <div className="rounded-xl border border-[#4fdbc8]/55 bg-white/90 px-3.5 py-2.5 text-[11px] text-[#2d3b45]">
                <strong className="text-[#005048]">평균값으로 읽기:</strong>{" "}
                {integralGuide.averageValueTip}
              </div>
              {integralGuide.negativeWarningTip && (
                <p className="text-[11px] text-[#6b3b00]">
                  <strong>부호 주의:</strong> {integralGuide.negativeWarningTip}
                </p>
              )}
            </>
          )}

          {/* 선택적 Gemini AI 소크라테스 귀띔 결과 */}
          {aiError && (
            <div
              role="alert"
              className="rounded-xl border border-[#ffb4ab] bg-[#ffdad6]/50 px-3 py-2 text-[11px] text-[#93000a]"
            >
              {aiError}
            </div>
          )}

          {aiHint && (
            <div className="space-y-2 rounded-xl border border-[#93ccff]/70 bg-white/95 p-3.5 text-xs shadow-2xs">
              <div className="flex items-center justify-between text-[11px] font-bold text-[#006194]">
                <span className="inline-flex items-center gap-1">
                  <Sparkles className="h-3.5 w-3.5" />
                  AI 소크라테스 맥락 귀띔
                </span>
                <span className="font-normal text-[#6f7e8c]">
                  생각의 실마리 (직접 확인 필요)
                </span>
              </div>
              <p className="text-[#131b2e]">{aiHint.meaningHint}</p>
              {aiHint.realWorldClues.length > 0 && (
                <div>
                  <div className="font-semibold text-[#3f4850]">
                    연결해 조사해 볼 만한 배경
                  </div>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[11px] text-[#3f4850]">
                    {aiHint.realWorldClues.map((c, idx) => (
                      <li key={idx}>{c}</li>
                    ))}
                  </ul>
                </div>
              )}
              {aiHint.thinkingQuestions.length > 0 && (
                <div>
                  <div className="font-semibold text-[#3f4850]">
                    스스로 생각해 볼 질문
                  </div>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[11px] text-[#004b73]">
                    {aiHint.thinkingQuestions.map((q, idx) => (
                      <li key={idx}>{q}</li>
                    ))}
                  </ul>
                </div>
              )}
              <p className="border-t border-[#e5edf5] pt-1.5 text-[10px] text-[#6f7e8c]">
                {aiHint.caution}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
