"use client";

import React, { useSyncExternalStore } from "react";
import Link from "next/link";
import {
  ArrowRight,
  FileSpreadsheet,
  Globe2,
  GraduationCap,
  History,
  Play,
  Search,
  Trash2,
} from "lucide-react";
import { CAREER_TOPIC_CATEGORIES } from "@/lib/data/careerTopics";
import {
  deleteSavedProject,
  listSavedProjects,
  type ProjectSummaryMeta,
} from "@/lib/storage/projectStorage";
import { MathFormula } from "@/components/math/MathFormula";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/form-elements";

const STEP_LABELS: Record<string, string> = {
  topic: "1. 주제",
  collect: "2. 데이터",
  visualize: "3. 그래프",
  modeling: "4. 모델링",
  derivative: "5. 미분",
  integral: "6. 적분",
  summary: "7. 정리",
  report: "8. 보고서",
};

const EMPTY_PROJECTS: ProjectSummaryMeta[] = [];
let cachedRawIndex: string | null = null;
let cachedProjects: ProjectSummaryMeta[] = EMPTY_PROJECTS;
const listeners = new Set<() => void>();

function notifyProjectStore() {
  cachedRawIndex = null;
  for (const l of listeners) l();
}

function subscribeProjects(cb: () => void) {
  listeners.add(cb);
  const onStorage = () => notifyProjectStore();
  if (typeof window !== "undefined") {
    window.addEventListener("storage", onStorage);
  }
  return () => {
    listeners.delete(cb);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", onStorage);
    }
  };
}

function getProjectsSnapshot(): ProjectSummaryMeta[] {
  if (typeof window === "undefined") return EMPTY_PROJECTS;
  const raw = window.localStorage.getItem("mdlab_projects_index_v1") ?? "";
  if (raw !== cachedRawIndex) {
    cachedRawIndex = raw;
    cachedProjects = listSavedProjects();
  }
  return cachedProjects;
}

function getProjectsServerSnapshot(): ProjectSummaryMeta[] {
  return EMPTY_PROJECTS;
}

export function HomeClient() {
  const savedProjects = useSyncExternalStore(
    subscribeProjects,
    getProjectsSnapshot,
    getProjectsServerSnapshot
  );

  const handleDelete = (id: string) => {
    deleteSavedProject(id);
    notifyProjectStore();
  };

  const latestProject = savedProjects[0] ?? null;

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      {/* 간결한 상단 바 */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 font-mono text-xs font-bold text-white">
              ∫dx
            </span>
            <span className="text-base font-bold tracking-tight">MDLAB</span>
          </Link>
          <div className="flex items-center gap-2">
            <Button asChild variant="ghost" size="sm">
              <Link href="/teacher">
                <GraduationCap className="h-4 w-4" />
                교사 가이드
              </Link>
            </Button>
            <Button asChild size="sm">
              <Link href="/workspace?mode=new">탐구 시작</Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 space-y-8 px-4 py-8 sm:px-6 md:py-10">
        {/* 히어로: 핵심 행동 + 간단한 탐구 예시 1개 */}
        <section className="grid items-center gap-6 rounded-2xl border border-slate-200 bg-white p-6 md:p-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <Badge variant="indigo">고2 미적분Ⅰ · 무회원가입</Badge>
            <h1 className="text-2xl font-bold leading-snug tracking-tight text-slate-950 sm:text-3xl">
              실제 데이터로 직접 하는
              <br />
              <span className="text-indigo-600">미분·정적분</span> 탐구 실험실
            </h1>
            <p className="text-sm text-slate-600">
              실제 데이터를 다항함수로 근사하고, 미분·적분 검산부터 A4 보고서까지 한 번에 완성합니다.
            </p>
            <div className="flex flex-wrap gap-2.5 pt-1">
              <Button asChild size="lg">
                <Link href="/workspace?mode=new">
                  <Play className="h-4 w-4" />
                  새로운 탐구 시작
                </Link>
              </Button>
              {latestProject && (
                <Button asChild variant="teal" size="lg">
                  <Link href={`/workspace?project=${latestProject.id}`}>
                    <History className="h-4 w-4" />
                    이전 탐구 이어하기
                  </Link>
                </Button>
              )}
              <Button asChild variant="outline" size="lg">
                <Link href="/workspace?sample=sample-calculus-benchmark">
                  예시 미리보기
                </Link>
              </Button>
            </div>
          </div>

          {/* 우측: "이런 식으로 탐구한다" 1개 시각 예시 */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 lg:col-span-5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-600">탐구 흐름 예시</span>
              <Link
                href="/workspace?sample=sample-calculus-benchmark"
                className="font-semibold text-indigo-600 hover:underline"
              >
                직접 열어보기 →
              </Link>
            </div>
            <div className="mt-2.5 rounded-lg border border-slate-200 bg-white p-3.5 text-center">
              <MathFormula latex="f(x) = -3(x-3)^2 + 30" display />
              <div className="mt-2.5 grid grid-cols-2 gap-2 border-t border-slate-100 pt-2.5 text-xs">
                <div className="rounded-md bg-indigo-50/70 px-2.5 py-2">
                  <div className="text-[11px] font-semibold text-indigo-700">미분</div>
                  <MathFormula latex="f'(x)=-6x+18" />
                </div>
                <div className="rounded-md bg-teal-50/70 px-2.5 py-2">
                  <div className="text-[11px] font-semibold text-teal-700">정적분</div>
                  <MathFormula latex="\int_0^6 f(x)\,dx = 126" />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 실제 데이터 바로 시작 3종 */}
        <section className="space-y-3">
          <h2 className="text-sm font-bold text-slate-800">
            실제 데이터로 바로 시작하기
          </h2>
          <div className="grid gap-3 md:grid-cols-3">
            <Link
              href="/workspace?mode=new&source=worldbank"
              className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-indigo-400 hover:bg-indigo-50/20"
            >
              <div>
                <div className="flex items-center justify-between">
                  <Globe2 className="h-5 w-5 text-indigo-600" />
                  <Badge variant="teal">무료 · 즉시 조회</Badge>
                </div>
                <h3 className="mt-2.5 text-sm font-bold text-slate-900 group-hover:text-indigo-700">
                  World Bank 실제 통계
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  출산율·기대수명·1인당 GDP·CO₂·R&amp;D 국가별 비교
                </p>
              </div>
              <div className="mt-3 flex items-center text-xs font-semibold text-indigo-600">
                데이터 고르기 <ArrowRight className="ml-1 h-3.5 w-3.5" />
              </div>
            </Link>

            <Link
              href="/workspace?mode=new&source=naver"
              className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-indigo-400 hover:bg-indigo-50/20"
            >
              <div>
                <div className="flex items-center justify-between">
                  <Search className="h-5 w-5 text-teal-600" />
                  <Badge variant="default">트렌드 · 뉴스</Badge>
                </div>
                <h3 className="mt-2.5 text-sm font-bold text-slate-900 group-hover:text-indigo-700">
                  네이버 검색어 트렌드
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  키워드 관심도 비교 및 관련 뉴스 시점 탐색
                </p>
              </div>
              <div className="mt-3 flex items-center text-xs font-semibold text-indigo-600">
                키워드 조회하기 <ArrowRight className="ml-1 h-3.5 w-3.5" />
              </div>
            </Link>

            <Link
              href="/workspace?mode=new&source=upload"
              className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-indigo-400 hover:bg-indigo-50/20"
            >
              <div>
                <div className="flex items-center justify-between">
                  <FileSpreadsheet className="h-5 w-5 text-slate-700" />
                  <Badge variant="default">CSV · XLSX</Badge>
                </div>
                <h3 className="mt-2.5 text-sm font-bold text-slate-900 group-hover:text-indigo-700">
                  구글 트렌드 · 엑셀 업로드
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  구글 트렌드 CSV, 기상청·빅카인즈 파일 또는 붙여넣기
                </p>
              </div>
              <div className="mt-3 flex items-center text-xs font-semibold text-indigo-600">
                파일 올리기 <ArrowRight className="ml-1 h-3.5 w-3.5" />
              </div>
            </Link>
          </div>
        </section>

        {/* 저장된 이전 탐구 (있을 때만 노출) */}
        {savedProjects.length > 0 && (
          <section className="space-y-2.5">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-800">
              <History className="h-4 w-4 text-indigo-600" />
              이어서 하기 ({savedProjects.length})
            </h2>
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {savedProjects.slice(0, 6).map((proj) => (
                <div
                  key={proj.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5"
                >
                  <Link
                    href={`/workspace?project=${proj.id}`}
                    className="min-w-0 flex-1"
                  >
                    <div className="flex items-center gap-1.5">
                      <Badge variant="indigo" className="text-[10px]">
                        {STEP_LABELS[proj.currentStep] ?? proj.currentStep}
                      </Badge>
                      <span className="truncate text-xs font-bold text-slate-900 hover:text-indigo-700">
                        {proj.title}
                      </span>
                    </div>
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleDelete(proj.id)}
                    className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                    aria-label={`${proj.title} 삭제`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 진로별 추천 키워드 (초간결 컴팩트 칩) */}
        <section id="career-topics" className="space-y-3">
          <div className="flex items-baseline justify-between">
            <h2 className="text-sm font-bold text-slate-800">
              진로별 추천 키워드
            </h2>
            <span className="text-xs text-slate-500">
              클릭해 바로 시작 · 자유 주제 가능
            </span>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {CAREER_TOPIC_CATEGORIES.map((cat) => (
              <div
                key={cat.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5"
              >
                <span className="shrink-0 text-xs font-bold text-slate-800">
                  {cat.field}
                </span>
                <div className="flex flex-wrap justify-end gap-1">
                  {cat.keywords.map((kw) => (
                    <Link
                      key={kw}
                      href={`/workspace?mode=new&field=${encodeURIComponent(cat.field)}&keyword=${encodeURIComponent(kw)}`}
                      className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700 transition-colors hover:bg-indigo-600 hover:text-white"
                    >
                      {kw}
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 초간단 4단계 흐름 바 */}
        <section className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-white p-3.5 text-center text-xs sm:grid-cols-4">
          {[
            "1. 실제 데이터 수집",
            "2. 다항함수 근사",
            "3. 미분·정적분 직접 검산",
            "4. A4 보고서 저장",
          ].map((label) => (
            <div key={label} className="font-semibold text-slate-700">
              {label}
            </div>
          ))}
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white py-4 text-xs text-slate-500">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 sm:px-6">
          <span>MDLAB · 회원가입 없음 · 작성 내용은 브라우저에 자동 저장됩니다</span>
          <Link href="/teacher" className="font-medium text-indigo-600 hover:underline">
            교사용 수업 가이드 &amp; 평가 루브릭
          </Link>
        </div>
      </footer>
    </div>
  );
}
