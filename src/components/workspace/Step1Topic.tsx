"use client";

import React, { useState } from "react";
import { ArrowRight, Compass, Plus, Sparkles, X } from "lucide-react";
import { CAREER_TOPIC_CATEGORIES } from "@/lib/data/careerTopics";
import type { InquiryProject } from "@/lib/data/types";
import { Button } from "@/components/ui/button";
import { Badge, Input, Textarea } from "@/components/ui/form-elements";

interface Step1TopicProps {
  project: InquiryProject;
  onUpdate: (updater: (prev: InquiryProject) => InquiryProject) => void;
  onNext: () => void;
}

export function Step1Topic({ project, onUpdate, onNext }: Step1TopicProps) {
  const [newKeyword, setNewKeyword] = useState("");

  const addRelatedKeyword = () => {
    const trimmed = newKeyword.trim();
    if (!trimmed) return;
    if (project.topic.relatedKeywords.includes(trimmed)) {
      setNewKeyword("");
      return;
    }
    onUpdate((prev) => ({
      ...prev,
      topic: {
        ...prev.topic,
        relatedKeywords: [...prev.topic.relatedKeywords, trimmed].slice(0, 10),
      },
    }));
    setNewKeyword("");
  };

  const removeRelatedKeyword = (kw: string) => {
    onUpdate((prev) => ({
      ...prev,
      topic: {
        ...prev.topic,
        relatedKeywords: prev.topic.relatedKeywords.filter((k) => k !== kw),
      },
    }));
  };

  const selectCategoryKeyword = (field: string, keyword: string, sampleQuestion: string) => {
    onUpdate((prev) => ({
      ...prev,
      topic: {
        ...prev.topic,
        careerField: field,
        mainKeyword: keyword,
        title:
          prev.topic.title.trim() === ""
            ? `${keyword} 데이터의 수학적 모델링 탐구`
            : prev.topic.title,
        researchQuestions:
          prev.topic.researchQuestions.length === 1 &&
          prev.topic.researchQuestions[0].trim() === ""
            ? [sampleQuestion]
            : prev.topic.researchQuestions,
      },
    }));
  };

  const updateQuestion = (index: number, value: string) => {
    onUpdate((prev) => {
      const next = [...prev.topic.researchQuestions];
      next[index] = value;
      return { ...prev, topic: { ...prev.topic, researchQuestions: next } };
    });
  };

  const addQuestionField = () => {
    onUpdate((prev) => ({
      ...prev,
      topic: {
        ...prev.topic,
        researchQuestions: [...prev.topic.researchQuestions, ""],
      },
    }));
  };

  const removeQuestionField = (index: number) => {
    onUpdate((prev) => ({
      ...prev,
      topic: {
        ...prev.topic,
        researchQuestions:
          prev.topic.researchQuestions.length > 1
            ? prev.topic.researchQuestions.filter((_, i) => i !== index)
            : [""],
      },
    }));
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#d5e2ec]/80 pb-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#006194]">
            <Compass className="h-4 w-4" />
            Step 6 · 보고서 주제·동기 설정
          </div>
          <h1 className="mt-1 text-2xl font-bold text-[#131b2e]">
            분석한 데이터를 바탕으로 보고서 주제·동기 정리하기
          </h1>
          <p className="mt-1 text-sm text-[#3f4850]">
            앞선 단계에서 수집하고 미분·정적분으로 탐구한 결과를 바탕으로 보고서 제목, 탐구 동기, 핵심 질문을 정리합니다.
          </p>
        </div>
        <Button onClick={onNext} variant="gradient" size="lg">
          다음: 탐구 결과 정리
          <ArrowRight className="h-4 w-4" />
        </Button>
      </div>

      {/* 현재 탐구 중인 데이터 요약 (자료 탐색 후 보고서 설정 시 참고용) */}
      {project.dataset.series.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#b8dfff]/70 bg-[#cce5ff]/25 px-4 py-3 text-xs text-[#004b73]">
          <div>
            <strong>현재 분석 중인 데이터:</strong>{" "}
            {project.dataset.series.map((s) => s.name).join(" vs ")}
            {project.dataset.source?.sourceLabel && (
              <span className="ml-1.5 text-[#3f4850]">
                ({project.dataset.source.sourceLabel})
              </span>
            )}
          </div>
          <span className="font-mono text-[#006194]">
            {project.dataset.series[0]?.points.length ?? 0}개 시점
          </span>
        </div>
      )}

      {/* 입력 영역 */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-5 rounded-2xl border border-[#d5e2ec]/80 bg-white/95 p-6 shadow-xs lg:col-span-7">
          <div>
            <label htmlFor="topic-title" className="block text-sm font-semibold text-slate-800">
              탐구 제목
            </label>
            <Input
              id="topic-title"
              className="mt-1.5"
              placeholder="예: 겨울철 독감 검색 관심도의 변화율과 누적 관심도 탐구"
              value={project.topic.title}
              onChange={(e) =>
                onUpdate((prev) => ({
                  ...prev,
                  topic: { ...prev.topic, title: e.target.value },
                  report: {
                    ...prev.report,
                    reportTitle:
                      prev.report.reportTitle || e.target.value,
                  },
                }))
              }
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="career-field" className="block text-sm font-semibold text-slate-800">
                탐구 분야
              </label>
              <select
                id="career-field"
                className="mt-1.5 flex h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                value={project.topic.careerField}
                onChange={(e) =>
                  onUpdate((prev) => ({
                    ...prev,
                    topic: { ...prev.topic, careerField: e.target.value },
                  }))
                }
              >
                {CAREER_TOPIC_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.field}>
                    {c.field}
                  </option>
                ))}
                <option value="기타·직접 입력">기타·자유 분야</option>
              </select>
            </div>

            <div>
              <label htmlFor="main-keyword" className="block text-sm font-semibold text-slate-800">
                핵심 탐구 키워드 (자유 입력 가능)
              </label>
              <Input
                id="main-keyword"
                className="mt-1.5"
                placeholder="예: 독감, 생성형 AI, 전기차"
                value={project.topic.mainKeyword}
                onChange={(e) =>
                  onUpdate((prev) => ({
                    ...prev,
                    topic: { ...prev.topic, mainKeyword: e.target.value },
                  }))
                }
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-800">
              유사 검색어 / 비교 키워드 메모 (선택)
            </label>
            <div className="mt-1.5 flex gap-2">
              <Input
                placeholder="함께 묶거나 비교할 단어 입력 후 추가"
                value={newKeyword}
                onChange={(e) => setNewKeyword(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addRelatedKeyword();
                  }
                }}
              />
              <Button type="button" variant="secondary" onClick={addRelatedKeyword}>
                <Plus className="h-4 w-4" />
                추가
              </Button>
            </div>
            {project.topic.relatedKeywords.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {project.topic.relatedKeywords.map((kw) => (
                  <Badge key={kw} variant="indigo" className="pr-1.5">
                    {kw}
                    <button
                      type="button"
                      onClick={() => removeRelatedKeyword(kw)}
                      className="ml-1 rounded-full p-0.5 hover:bg-indigo-200"
                      aria-label={`${kw} 삭제`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            )}
          </div>

          <div>
            <label htmlFor="topic-motivation" className="block text-sm font-semibold text-slate-800">
              탐구 동기 및 배경 (직접 작성)
            </label>
            <Textarea
              id="topic-motivation"
              className="mt-1.5 min-h-[110px]"
              placeholder="이 현상을 수학적 모델링으로 탐구하려는 이유와 배경을 구체적으로 작성해 보세요."
              value={project.topic.motivation}
              onChange={(e) =>
                onUpdate((prev) => ({
                  ...prev,
                  topic: { ...prev.topic, motivation: e.target.value },
                }))
              }
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="block text-sm font-semibold text-slate-800">
                탐구 질문 (미분·적분으로 확인하고 싶은 점)
              </label>
              <Button type="button" variant="ghost" size="sm" onClick={addQuestionField}>
                <Plus className="h-3.5 w-3.5" />
                질문 추가
              </Button>
            </div>
            <div className="mt-1.5 space-y-2">
              {project.topic.researchQuestions.map((q, idx) => (
                <div key={idx} className="flex gap-2">
                  <Input
                    placeholder={`탐구 질문 ${idx + 1} (예: 관심도가 가장 빠르게 증가한 시점은 언제인가?)`}
                    value={q}
                    onChange={(e) => updateQuestion(idx, e.target.value)}
                  />
                  {project.topic.researchQuestions.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => removeQuestionField(idx)}
                      aria-label="질문 삭제"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 분야별 추천 주제 패널 */}
        <div className="space-y-3 rounded-2xl border border-[#d5e2ec]/80 bg-white/95 p-5 shadow-xs lg:col-span-5">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-teal-600" />
            <h2 className="text-sm font-bold text-slate-900">
              분야별 탐구 키워드 예시 (클릭하여 적용)
            </h2>
          </div>
          <p className="text-xs text-slate-500">
            추천 키워드는 참고 예시입니다. 왼쪽 입력란에 자신이 관심 있는 어떤 주제든 자유롭게 적을 수 있습니다.
          </p>
          <div className="max-h-[500px] space-y-2.5 overflow-y-auto pr-1">
            {CAREER_TOPIC_CATEGORIES.map((cat) => (
              <div
                key={cat.id}
                className="rounded-lg border border-slate-200 bg-slate-50/70 p-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">
                    {cat.field}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-500">{cat.description}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {cat.keywords.map((kw) => (
                    <button
                      key={kw}
                      type="button"
                      onClick={() =>
                        selectCategoryKeyword(cat.field, kw, cat.sampleQuestion)
                      }
                      className="rounded-md border border-indigo-200 bg-white px-2.5 py-1 text-xs font-medium text-indigo-700 transition-colors hover:bg-indigo-600 hover:text-white cursor-pointer"
                    >
                      {kw}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
