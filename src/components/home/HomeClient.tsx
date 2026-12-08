"use client";

import React, { useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowRight, History, Trash2 } from "lucide-react";
import {
  deleteSavedProject,
  listSavedProjects,
  type ProjectSummaryMeta,
} from "@/lib/storage/projectStorage";
import { Button } from "@/components/ui/button";

const STEP_LABELS: Record<string, string> = {
  topic: "1단계 · 주제",
  collect: "2단계 · 데이터",
  visualize: "3단계 · 그래프",
  modeling: "4단계 · 모델링",
  derivative: "5단계 · 미분",
  integral: "6단계 · 적분",
  summary: "7단계 · 정리",
  report: "8단계 · 보고서",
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
    <div className="flex min-h-screen flex-col bg-white text-slate-900">
      {/* 미니멀 상단 바 */}
      <header className="border-b border-slate-100">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between px-5">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-indigo-600 font-mono text-xs font-bold text-white">
              ∫dx
            </span>
            <span className="text-base font-bold tracking-tight">MDLAB</span>
          </Link>
          <Link
            href="/teacher"
            className="text-sm font-medium text-slate-500 transition-colors hover:text-slate-900"
          >
            활용 가이드
          </Link>
        </div>
      </header>

      {/* 여백 중심 중앙 본문 */}
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center px-5 py-16 text-center">
        <h1 className="text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
          실제 데이터로 탐구하는 수학적 모델링
        </h1>
        <p className="mt-4 max-w-lg break-keep text-sm leading-relaxed text-slate-500 sm:text-base">
          시계열 데이터 수집부터 다항함수 근사, 미분·정적분 계산, 보고서 작성까지
          단계별로 직접 탐구합니다.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Button asChild size="lg" className="h-11 px-6">
            <Link href="/workspace?mode=new">
              새로운 탐구 시작
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
          {latestProject && (
            <Button asChild variant="outline" size="lg" className="h-11 px-5">
              <Link href={`/workspace?project=${latestProject.id}`}>
                <History className="h-4 w-4" />
                이전 탐구 이어하기
              </Link>
            </Button>
          )}
        </div>

        <div className="mt-5">
          <Link
            href="/workspace?sample=sample-calculus-benchmark"
            className="text-xs font-medium text-slate-400 underline-offset-4 transition-colors hover:text-indigo-600 hover:underline"
          >
            먼저 예시로 둘러보기
          </Link>
        </div>

        {/* 저장된 탐구가 있을 때만 조용히 표시 */}
        {savedProjects.length > 0 && (
          <section className="mt-12 w-full max-w-md border-t border-slate-100 pt-6 text-left">
            <div className="text-xs font-semibold text-slate-400">
              최근 작업
            </div>
            <ul className="mt-2.5 divide-y divide-slate-100">
              {savedProjects.slice(0, 5).map((proj) => (
                <li
                  key={proj.id}
                  className="flex items-center justify-between gap-3 py-2.5"
                >
                  <Link
                    href={`/workspace?project=${proj.id}`}
                    className="min-w-0 flex-1 group"
                  >
                    <div className="truncate text-sm font-medium text-slate-800 group-hover:text-indigo-600">
                      {proj.title}
                    </div>
                    <div className="text-xs text-slate-400">
                      {STEP_LABELS[proj.currentStep] ?? proj.currentStep}
                    </div>
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleDelete(proj.id)}
                    className="rounded p-1.5 text-slate-300 transition-colors hover:bg-slate-100 hover:text-rose-600 cursor-pointer"
                    aria-label={`${proj.title} 삭제`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>

      <footer className="py-5 text-center text-xs text-slate-400">
        회원가입 없이 사용 가능 · 작성 내용은 브라우저에 자동 저장됩니다
      </footer>
    </div>
  );
}
