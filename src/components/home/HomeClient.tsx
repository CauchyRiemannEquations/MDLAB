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
    <div className="relative flex min-h-screen flex-col overflow-x-hidden bg-[#f8fbfd] text-[#131b2e]">
      {/* Stitch 상단 햇살 스카이-민트 앰비언트 워시 */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 -z-0 h-[500px] bg-gradient-to-b from-[#cce5ff]/55 via-[#71f8e4]/20 to-transparent"
      />

      {/* 미니멀 반투명 상단 바 */}
      <header className="sticky top-0 z-30 w-full border-b border-[#d5e2ec]/50 bg-white/75 backdrop-blur-md">
        <div className="mx-auto flex h-15 max-w-6xl items-center justify-between px-6 sm:px-8">
          <Link
            href="/"
            className="flex items-center gap-2.5 transition-transform active:scale-95"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#007bb9] to-[#006b5f] font-mono text-xs font-semibold text-white shadow-sm shadow-[#006194]/20">
              ∫dx
            </span>
            <span className="text-lg font-bold tracking-tight text-[#131b2e]">
              MDLAB
            </span>
          </Link>
          <Link
            href="/teacher"
            className="text-sm font-medium text-[#3f4850] transition-colors hover:text-[#006194]"
          >
            활용 가이드
          </Link>
        </div>
      </header>

      {/* 여백 중심 중앙 본문 */}
      <main className="relative z-10 flex w-full flex-1 flex-col items-center justify-center">
        <section className="relative mx-auto flex w-full max-w-4xl flex-col items-center px-6 pb-16 pt-20 text-center sm:px-8 sm:pt-24">
          {/* 미세 좌표격자 워터마크 */}
          <div
            aria-hidden="true"
            className="coordinate-grid pointer-events-none absolute inset-0 -z-10 [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_76%)]"
          />
          {/* 부드러운 포물선 곡선 워터마크 */}
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-10 h-full w-full opacity-35"
            fill="none"
            preserveAspectRatio="xMidYMid slice"
            viewBox="0 0 900 420"
          >
            <path
              d="M 40 360 Q 450 24 860 360"
              stroke="#87c8fa"
              strokeDasharray="6 6"
              strokeWidth="1.5"
            />
            <path
              d="M 105 380 Q 450 84 795 380"
              stroke="#4fdbc8"
              strokeWidth="1.35"
            />
          </svg>

          <h1 className="max-w-3xl break-keep text-3xl font-bold tracking-tight text-[#131b2e] sm:text-[42px] sm:leading-[1.2]">
            실제 데이터로 탐구하는 수학적 모델링
          </h1>
          <p className="mt-5 max-w-xl break-keep text-sm leading-relaxed text-[#3f4850] sm:text-base">
            시계열 데이터 수집부터 다항함수 근사, 미분·정적분 계산, 보고서 작성까지
            <br className="hidden sm:inline" /> 단계별로 직접 탐구합니다.
          </p>

          <div className="mt-9 flex flex-wrap items-center justify-center gap-3.5">
            <Button
              asChild
              size="lg"
              className="h-11 px-6 shadow-md shadow-[#006194]/20 hover:-translate-y-0.5"
            >
              <Link href="/workspace?mode=new">
                새로운 탐구 시작
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            {latestProject && (
              <Button
                asChild
                variant="outline"
                size="lg"
                className="h-11 bg-white/90 px-5"
              >
                <Link href={`/workspace?project=${latestProject.id}`}>
                  <History className="h-4 w-4 text-[#006194]" />
                  이전 탐구 이어하기
                </Link>
              </Button>
            )}
          </div>

          <div className="mt-6">
            <Link
              href="/workspace?sample=sample-calculus-benchmark"
              className="text-xs font-medium text-[#52606d] underline decoration-[#b8cad8] underline-offset-4 transition-colors hover:text-[#006194] hover:decoration-[#006194]"
            >
              먼저 예시로 둘러보기
            </Link>
          </div>
        </section>

        {/* 저장된 탐구가 있을 때만 조용히 표시 */}
        {savedProjects.length > 0 && (
          <section className="mx-auto w-full max-w-xl border-t border-[#d5e2ec]/70 px-6 pb-16 pt-8 text-left sm:px-8">
            <h2 className="text-xs font-semibold tracking-wide text-[#5a6875]">
              최근 작업
            </h2>
            <ul className="mt-3 divide-y divide-[#e2ebf2]">
              {savedProjects.slice(0, 5).map((proj, idx) => (
                <li
                  key={proj.id}
                  className="group -mx-2.5 flex items-center justify-between gap-3 rounded-xl px-2.5 py-3 transition-colors hover:bg-white/85"
                >
                  <Link
                    href={`/workspace?project=${proj.id}`}
                    className="flex min-w-0 flex-1 items-center justify-between gap-3"
                  >
                    <span className="truncate text-sm font-medium text-[#131b2e] transition-colors group-hover:text-[#006194]">
                      {proj.title}
                    </span>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                        idx % 2 === 0
                          ? "bg-[#71f8e4]/40 text-[#005048]"
                          : "bg-[#cce5ff]/60 text-[#004b73]"
                      }`}
                    >
                      {STEP_LABELS[proj.currentStep] ?? proj.currentStep}
                    </span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleDelete(proj.id)}
                    className="rounded-lg p-1.5 text-[#7d8b99] opacity-65 transition-colors hover:bg-[#ffdad6]/50 hover:text-[#ba1a1a] group-hover:opacity-100 cursor-pointer"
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

      <footer className="relative z-10 py-6 text-center text-xs text-[#5a6875]">
        회원가입 없이 사용 가능 · 작성 내용은 브라우저에 자동 저장됩니다
      </footer>
    </div>
  );
}
