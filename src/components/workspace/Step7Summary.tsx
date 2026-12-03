"use client";

import React, { useMemo } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BookOpenCheck,
  ExternalLink,
  HelpCircle,
  Sparkles,
} from "lucide-react";
import {
  CAUSATION_CAUTION_MESSAGE,
  generateInquiryQuestions,
} from "@/lib/data/questionEngine";
import type {
  AreaBetweenCurvesAnalysis,
  DefiniteIntegralAnalysis,
  IntervalCalculusAnalysis,
} from "@/lib/math/calculus";
import type { PolynomialRegressionSuccess } from "@/lib/math/regression";
import type { DataSeries, InquiryProject } from "@/lib/data/types";
import { Button } from "@/components/ui/button";
import { Badge, Textarea } from "@/components/ui/form-elements";

interface Step7SummaryProps {
  project: InquiryProject;
  primarySeries: DataSeries | null;
  comparisonSeries: DataSeries | null;
  regression: PolynomialRegressionSuccess | null;
  calculus: IntervalCalculusAnalysis | null;
  integral: DefiniteIntegralAnalysis | null;
  areaBetween: AreaBetweenCurvesAnalysis | null;
  onUpdate: (updater: (prev: InquiryProject) => InquiryProject) => void;
  onNext: () => void;
}

export function Step7Summary({
  project,
  primarySeries,
  comparisonSeries,
  regression,
  calculus,
  integral,
  areaBetween,
  onUpdate,
  onNext,
}: Step7SummaryProps) {
  const recommendedQuestions = useMemo(
    () =>
      generateInquiryQuestions({
        metricKind: primarySeries?.metricKind ?? "custom",
        seriesName: primarySeries?.name ?? project.topic.mainKeyword,
        timeUnit: project.visualization.timeUnit,
        regression,
        calculus,
        integral,
        areaBetween,
        comparisonSeries,
        hasNewsArticles: project.dataset.newsArticles.length > 0,
      }),
    [
      primarySeries,
      project.topic.mainKeyword,
      project.visualization.timeUnit,
      regression,
      calculus,
      integral,
      areaBetween,
      comparisonSeries,
      project.dataset.newsArticles.length,
    ]
  );

  const toggleQuestion = (qText: string) => {
    onUpdate((prev) => {
      const exists = prev.summary.selectedQuestions.includes(qText);
      const nextSelected = exists
        ? prev.summary.selectedQuestions.filter((q) => q !== qText)
        : [...prev.summary.selectedQuestions, qText];
      return {
        ...prev,
        summary: {
          ...prev.summary,
          selectedQuestions: nextSelected,
        },
      };
    });
  };

  const updateAnswer = (qText: string, answer: string) => {
    onUpdate((prev) => ({
      ...prev,
      summary: {
        ...prev.summary,
        questionAnswers: {
          ...prev.summary.questionAnswers,
          [qText]: answer,
        },
      },
    }));
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-indigo-600">
            <BookOpenCheck className="h-4 w-4" />
            Step 7 · 탐구 결과 정리
          </div>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">
            수학적 분석 결과를 실제 현상과 연결해 정리하기
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            규칙 기반 탐구 질문을 참고하여 스스로 답을 정리하고, 수학적 모델의 한계와 느낀 점을 직접 서술해 보세요. (MDLAB은 결론을 자동 생성하지 않습니다.)
          </p>
        </div>
        <Button onClick={onNext} size="lg">
          다음: 보고서 미리보기 및 내보내기
          <ArrowRight className="h-4 w-4" />
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* 좌측: 규칙 기반 추천 탐구 질문 */}
        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-teal-600" />
              <h2 className="text-sm font-bold text-slate-900">
                분석 기반 추천 탐구 질문 (규칙 기반)
              </h2>
            </div>
            <p className="text-xs text-slate-500">
              보고서에 포함할 질문을 선택하고 직접 답을 작성해 보세요.
            </p>
            <div className="space-y-2">
              {recommendedQuestions.map((rq) => {
                const selected = project.summary.selectedQuestions.includes(
                  rq.question
                );
                return (
                  <div
                    key={rq.id}
                    className={`rounded-lg border p-3 transition-colors ${
                      selected
                        ? "border-indigo-400 bg-indigo-50/50"
                        : "border-slate-200 bg-slate-50/60"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <Badge variant="default" className="text-[10px]">
                        {rq.category}
                      </Badge>
                      <button
                        type="button"
                        onClick={() => toggleQuestion(rq.question)}
                        className={`rounded px-2 py-0.5 text-[11px] font-semibold cursor-pointer ${
                          selected
                            ? "bg-indigo-600 text-white"
                            : "border border-indigo-200 bg-white text-indigo-700 hover:bg-indigo-50"
                        }`}
                      >
                        {selected ? "선택됨" : "답변 추가"}
                      </button>
                    </div>
                    <p className="mt-1.5 text-xs font-semibold text-slate-900">
                      {rq.question}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500">
                      힌트: {rq.hint}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 관련 뉴스 기사 참고 패널 */}
          {project.dataset.newsArticles.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5">
              <h3 className="text-sm font-bold text-slate-900">
                수집된 관련 뉴스 시점 참고
              </h3>
              <div className="max-h-60 divide-y divide-slate-100 overflow-y-auto text-xs">
                {project.dataset.newsArticles.slice(0, 8).map((art) => (
                  <div key={art.id} className="py-2">
                    <div className="font-mono text-[11px] text-amber-700">
                      {art.pubDateIso || art.pubDate}
                    </div>
                    <div className="font-semibold text-slate-800">{art.title}</div>
                    {(art.originallink || art.link) && (
                      <a
                        href={art.originallink || art.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-indigo-600 hover:underline"
                      >
                        원문 보기
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* 우측: 학생 직접 서술 영역 */}
        <div className="space-y-4 lg:col-span-7">
          {/* 인과관계 오해 방지 안내 */}
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <span>{CAUSATION_CAUTION_MESSAGE}</span>
          </div>

          {/* 선택한 추천 질문 답변란 */}
          {project.summary.selectedQuestions.length > 0 && (
            <div className="rounded-xl border border-indigo-200 bg-white p-4 space-y-4">
              <div className="flex items-center gap-2">
                <HelpCircle className="h-4 w-4 text-indigo-600" />
                <h2 className="text-sm font-bold text-slate-900">
                  선택한 탐구 질문에 대한 나의 답
                </h2>
              </div>
              {project.summary.selectedQuestions.map((qText, idx) => (
                <div key={idx} className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-800">
                    Q{idx + 1}. {qText}
                  </label>
                  <Textarea
                    className="min-h-[78px] text-xs"
                    placeholder="미분·적분 계산 결과와 그래프 근거를 들어 스스로 답을 작성해 보세요."
                    value={project.summary.questionAnswers[qText] ?? ""}
                    onChange={(e) => updateAnswer(qText, e.target.value)}
                  />
                </div>
              ))}
            </div>
          )}

          {/* 실제 현상과의 연관성 */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
            <label
              htmlFor="real-world"
              className="block text-sm font-bold text-slate-900"
            >
              실제 현상·사회적 사건과의 연관성 (직접 작성)
            </label>
            <Textarea
              id="real-world"
              className="min-h-[105px] text-xs"
              placeholder="관심도나 관측값이 급등·극대·급감한 시점에 어떤 사회적 사건이나 계절적·정책적 배경이 있었는지 정리해 보세요. (상관관계와 인과관계를 구분하여 서술)"
              value={project.summary.realWorldConnection}
              onChange={(e) =>
                onUpdate((prev) => ({
                  ...prev,
                  summary: { ...prev.summary, realWorldConnection: e.target.value },
                }))
              }
            />
          </div>

          {/* 수학적 모델의 한계 */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
            <label
              htmlFor="model-limits"
              className="block text-sm font-bold text-slate-900"
            >
              수학적 모델(다항함수 근사)의 한계 (직접 작성)
            </label>
            <Textarea
              id="model-limits"
              className="min-h-[105px] text-xs"
              placeholder="예: 다항함수는 구간 밖으로 나가면 급격히 발산하여 미래 예측에 한계가 있다 / 검색어 트렌드는 상대 지수이므로 절대 검색량을 알 수 없다 / 특정 날짜의 돌발 급증을 매끄러운 곡선이 완전히 포착하지 못했다 등"
              value={project.summary.modelLimitations}
              onChange={(e) =>
                onUpdate((prev) => ({
                  ...prev,
                  summary: { ...prev.summary, modelLimitations: e.target.value },
                }))
              }
            />
          </div>

          {/* 탐구 결론 및 느낀 점 */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
            <label
              htmlFor="conclusion"
              className="block text-sm font-bold text-slate-900"
            >
              탐구 결론 및 느낀 점 (직접 작성)
            </label>
            <Textarea
              id="conclusion"
              className="min-h-[115px] text-xs"
              placeholder="미적분Ⅰ에서 배운 도함수·극값·정적분 개념을 실제 데이터에 적용하며 새롭게 깨달은 점과 진로 분야에의 활용 가능성을 정리해 보세요."
              value={project.summary.conclusion}
              onChange={(e) =>
                onUpdate((prev) => ({
                  ...prev,
                  summary: { ...prev.summary, conclusion: e.target.value },
                }))
              }
            />
          </div>
        </div>
      </div>
    </div>
  );
}
