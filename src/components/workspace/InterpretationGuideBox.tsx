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
    <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex items-center gap-1.5 font-bold text-slate-800 hover:text-indigo-700 cursor-pointer"
        >
          <Compass className="h-4 w-4 text-indigo-600" />
          <span>{title}</span>
          {expanded ? (
            <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
          )}
        </button>

        {aiAvailable && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 px-2.5 text-[11px]"
            disabled={aiLoading}
            onClick={() => {
              setExpanded(true);
              handleFetchAiHint();
            }}
          >
            <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
            {aiLoading
              ? "맥락 귀띔 생성 중..."
              : aiHint
                ? "AI 맥락 귀띔 새로고침"
                : "AI 맥락 귀띔 받기"}
          </Button>
        )}
      </div>

      {expanded && (
        <div className="mt-2.5 space-y-2.5 leading-relaxed text-slate-700">
          {/* 규칙 기반 미분 해석 귀띔 */}
          {stage === "derivative" && derivativeGuide && (
            <>
              <p className="font-semibold text-slate-900">
                {derivativeGuide.headline}
              </p>
              <p className="text-slate-600">{derivativeGuide.unitMeaning}</p>
              <div className="grid gap-1.5 sm:grid-cols-3">
                <div className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px]">
                  <span className="font-semibold text-emerald-700">양수(+)</span>{" "}
                  {derivativeGuide.signReading.positive.replace(/^f'\(x\)\s*>\s*0\s*:\s*/, "")}
                </div>
                <div className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px]">
                  <span className="font-semibold text-slate-700">0</span>{" "}
                  {derivativeGuide.signReading.zero.replace(/^f'\(x\)\s*=\s*0\s*:\s*/, "")}
                </div>
                <div className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px]">
                  <span className="font-semibold text-rose-700">음수(-)</span>{" "}
                  {derivativeGuide.signReading.negative.replace(/^f'\(x\)\s*<\s*0\s*:\s*/, "")}
                </div>
              </div>
              <p className="text-[11px] text-slate-600">
                <strong className="text-slate-800">핵심 포인트:</strong>{" "}
                {derivativeGuide.maxVsFastestTip}
              </p>
            </>
          )}

          {/* 규칙 기반 정적분 해석 귀띔 */}
          {stage === "integral" && integralGuide && (
            <>
              <p className="font-semibold text-slate-900">
                {integralGuide.headline}
              </p>
              <p className="text-slate-600">{integralGuide.howToRead}</p>
              <div className="rounded-lg border border-teal-200/80 bg-white px-3 py-2 text-[11px] text-slate-700">
                <strong className="text-teal-800">평균값으로 읽기:</strong>{" "}
                {integralGuide.averageValueTip}
              </div>
              {integralGuide.negativeWarningTip && (
                <p className="text-[11px] text-amber-900">
                  <strong>부호 주의:</strong> {integralGuide.negativeWarningTip}
                </p>
              )}
            </>
          )}

          {/* 선택적 Gemini AI 소크라테스 귀띔 결과 */}
          {aiError && (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] text-rose-800"
            >
              {aiError}
            </div>
          )}

          {aiHint && (
            <div className="space-y-2 rounded-xl border border-indigo-200 bg-white p-3.5 text-xs">
              <div className="flex items-center justify-between text-[11px] font-bold text-indigo-700">
                <span className="inline-flex items-center gap-1">
                  <Sparkles className="h-3.5 w-3.5" />
                  AI 소크라테스 맥락 귀띔
                </span>
                <span className="font-normal text-slate-400">
                  생각의 실마리 (직접 확인 필요)
                </span>
              </div>
              <p className="text-slate-800">{aiHint.meaningHint}</p>
              {aiHint.realWorldClues.length > 0 && (
                <div>
                  <div className="font-semibold text-slate-700">
                    연결해 조사해 볼 만한 배경
                  </div>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[11px] text-slate-600">
                    {aiHint.realWorldClues.map((c, idx) => (
                      <li key={idx}>{c}</li>
                    ))}
                  </ul>
                </div>
              )}
              {aiHint.thinkingQuestions.length > 0 && (
                <div>
                  <div className="font-semibold text-slate-700">
                    스스로 생각해 볼 질문
                  </div>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[11px] text-indigo-900">
                    {aiHint.thinkingQuestions.map((q, idx) => (
                      <li key={idx}>{q}</li>
                    ))}
                  </ul>
                </div>
              )}
              <p className="border-t border-slate-100 pt-1.5 text-[10px] text-slate-400">
                {aiHint.caution}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
