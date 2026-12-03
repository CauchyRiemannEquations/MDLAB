"use client";

import React, { useSyncExternalStore } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Compass,
  Database,
  FileText,
  FlaskConical,
  GraduationCap,
  History,
  LineChart,
  Play,
  ShieldCheck,
  Sigma,
  Trash2,
} from "lucide-react";
import { CAREER_TOPIC_CATEGORIES } from "@/lib/data/careerTopics";
import { SAMPLE_DATASETS } from "@/lib/data/sampleDatasets";
import {
  deleteSavedProject,
  listSavedProjects,
  type ProjectSummaryMeta,
} from "@/lib/storage/projectStorage";
import { MathFormula } from "@/components/math/MathFormula";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/form-elements";

const STEP_LABELS: Record<string, string> = {
  topic: "1. 탐구 주제",
  collect: "2. 데이터 수집",
  visualize: "3. 시각화",
  modeling: "4. 다항함수 모델링",
  derivative: "5. 미분 탐구",
  integral: "6. 적분 탐구",
  summary: "7. 결과 정리",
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
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* 상단 내비게이션 */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 font-mono text-xs font-bold text-white">
              ∫dx
            </span>
            <div>
              <span className="text-base font-bold tracking-tight text-slate-900">
                MDLAB
              </span>
              <span className="ml-2 hidden text-xs text-slate-500 sm:inline">
                고등학교 미적분Ⅰ 데이터 탐구 실험실
              </span>
            </div>
          </Link>
          <nav className="flex items-center gap-2">
            <a
              href="#how-to"
              className="hidden rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 sm:inline-block"
            >
              이용 방법
            </a>
            <a
              href="#career-topics"
              className="hidden rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 sm:inline-block"
            >
              진로별 주제
            </a>
            <Button asChild variant="outline" size="sm">
              <Link href="/teacher">
                <GraduationCap className="h-4 w-4" />
                교사 가이드
              </Link>
            </Button>
            <Button asChild size="sm">
              <Link href="/workspace?mode=new">탐구 시작</Link>
            </Button>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-12 px-4 py-8 sm:px-6 md:py-12">
        {/* 히어로 섹션: 서비스 소개 + 핵심 행동 버튼 */}
        <section className="grid items-center gap-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs md:p-10 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="indigo">고등학교 2학년 미적분Ⅰ</Badge>
              <Badge variant="teal">회원가입 없음 · 무료 수업용</Badge>
            </div>
            <h1 className="text-3xl font-bold leading-tight tracking-tight text-slate-950 sm:text-4xl">
              실제 데이터를 다항함수로 모델링하고,
              <br />
              <span className="text-indigo-600">미분과 정적분</span>으로 직접 탐구하세요
            </h1>
            <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
              <strong>MDLAB</strong>은 진로·관심 분야의 실제 시계열 데이터를 수집해 그래프로 시각화하고, 일차~사차 다항함수로 근사한 뒤 학생이{" "}
              <strong>직접 도함수·극값·정적분을 계산하고 해석</strong>하여 A4 탐구보고서까지 완성하는 교육용 수학 실험실입니다.
            </p>

            <div className="flex flex-wrap gap-3 pt-1">
              <Button asChild size="lg">
                <Link href="/workspace?mode=new">
                  <Play className="h-4 w-4" />
                  새로운 탐구 시작
                </Link>
              </Button>
              {latestProject ? (
                <Button asChild variant="teal" size="lg">
                  <Link href={`/workspace?project=${latestProject.id}`}>
                    <History className="h-4 w-4" />
                    이전 탐구 이어서 하기
                  </Link>
                </Button>
              ) : (
                <Button asChild variant="outline" size="lg">
                  <Link href="/workspace?sample=sample-flu-wave">
                    <FlaskConical className="h-4 w-4" />
                    예시 데이터로 체험하기
                  </Link>
                </Button>
              )}
              <Button asChild variant="secondary" size="lg">
                <Link href="/workspace?sample=sample-calculus-benchmark">
                  <Sigma className="h-4 w-4" />
                  기초 검산 실습
                </Link>
              </Button>
            </div>
          </div>

          {/* 우측: 수리 실험실 핵심 흐름 시각 미리보기 */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 lg:col-span-5">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
              수학 탐구 예시 · 다항함수 모델링
            </div>
            <div className="mt-3 rounded-lg border border-slate-200 bg-white p-4 text-center">
              <MathFormula latex="f(x) = -3(x-3)^2 + 30 \quad (0 \le x \le 6)" display />
              <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 text-left text-xs">
                <div className="rounded-md bg-indigo-50/70 p-2.5">
                  <div className="font-semibold text-indigo-800">미분 탐구</div>
                  <div className="mt-1 text-slate-700">
                    <MathFormula latex="f'(x) = -6x + 18" />
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500">
                    극대 x = 3 (최댓값 30)
                  </div>
                </div>
                <div className="rounded-md bg-teal-50/70 p-2.5">
                  <div className="font-semibold text-teal-800">정적분 탐구</div>
                  <div className="mt-1 text-slate-700">
                    <MathFormula latex="\int_0^6 f(x)\,dx = 126" />
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500">
                    구간 누적 관심도 지표
                  </div>
                </div>
              </div>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-slate-600">
              그래프와 다항회귀는 자동화하고, 도함수·극값·정적분 계산과 사회적 의미 해석은 학생이 직접 수행하도록 설계되었습니다.
            </p>
          </div>
        </section>

        {/* 이전 탐구 이어서 하기 목록 (로컬 저장 프로젝트 존재 시) */}
        {savedProjects.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
                <History className="h-5 w-5 text-indigo-600" />
                이 브라우저에 저장된 탐구 프로젝트 ({savedProjects.length})
              </h2>
              <span className="text-xs text-slate-500">
                로컬 저장소에 자동 보관됩니다
              </span>
            </div>
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {savedProjects.slice(0, 6).map((proj) => (
                <div
                  key={proj.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="indigo">
                        {STEP_LABELS[proj.currentStep] ?? proj.currentStep}
                      </Badge>
                      {proj.isSample && (
                        <Badge variant="amber">가상 데이터</Badge>
                      )}
                    </div>
                    <h3 className="mt-2 truncate text-sm font-bold text-slate-900">
                      {proj.title}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">
                      분야: {proj.careerField} · 최근 수정:{" "}
                      {new Date(proj.updatedAt).toLocaleString("ko-KR", {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                    <Button asChild size="sm" className="flex-1">
                      <Link href={`/workspace?project=${proj.id}`}>
                        이어서 하기
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-slate-400 hover:text-rose-600"
                      onClick={() => handleDelete(proj.id)}
                      aria-label={`${proj.title} 삭제`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 예시 데이터로 체험하기 */}
        <section id="samples" className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-xl font-bold text-slate-900">
                <FlaskConical className="h-5 w-5 text-teal-600" />
                예시 데이터로 바로 체험하기
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                API 키가 없어도 아래 &lsquo;학습용 가상 데이터&rsquo;로 데이터 시각화부터 미분·적분 탐구, A4 보고서 인쇄까지 모든 기능을 체험할 수 있습니다.
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {SAMPLE_DATASETS.map((ds) => (
              <Link
                key={ds.id}
                href={`/workspace?sample=${ds.id}`}
                className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-indigo-400 hover:bg-indigo-50/20"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="amber">{ds.badge}</Badge>
                    <Badge variant="default">{ds.careerField}</Badge>
                  </div>
                  <h3 className="mt-2.5 text-sm font-bold text-slate-900 group-hover:text-indigo-700">
                    {ds.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {ds.summary}
                  </p>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs font-semibold text-indigo-600">
                  <span>
                    {ds.series[0].points.length}개 시점 · 권장 {ds.recommendedDegree}차
                  </span>
                  <span className="inline-flex items-center gap-1">
                    체험하기 <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* 진로별 추천 탐구 주제 */}
        <section id="career-topics" className="space-y-4">
          <div>
            <h2 className="flex items-center gap-2 text-xl font-bold text-slate-900">
              <Compass className="h-5 w-5 text-indigo-600" />
              진로별 추천 탐구 주제
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              아래 키워드는 탐구 출발 예시입니다. 관심 키워드를 클릭해 바로 시작하거나, 워크스페이스에서 원하는 주제를 자유롭게 입력할 수 있습니다.
            </p>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {CAREER_TOPIC_CATEGORIES.map((cat) => (
              <div
                key={cat.id}
                className="rounded-xl border border-slate-200 bg-white p-4"
              >
                <div className="text-sm font-bold text-slate-900">{cat.field}</div>
                <p className="mt-1 text-xs text-slate-500">{cat.description}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {cat.keywords.map((kw) => (
                    <Link
                      key={kw}
                      href={`/workspace?mode=new&field=${encodeURIComponent(cat.field)}&keyword=${encodeURIComponent(kw)}`}
                      className="rounded-md border border-indigo-200 bg-indigo-50/50 px-2.5 py-1 text-xs font-medium text-indigo-700 transition-colors hover:bg-indigo-600 hover:text-white"
                    >
                      {kw}
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 이용 방법 (2~3차시 탐구 흐름) */}
        <section id="how-to" className="space-y-4">
          <h2 className="flex items-center gap-2 text-xl font-bold text-slate-900">
            <BookOpen className="h-5 w-5 text-indigo-600" />
            MDLAB 이용 방법 (2~3차시 탐구 활동)
          </h2>
          <div className="grid gap-4 md:grid-cols-4">
            {[
              {
                step: "1~2단계",
                title: "주제 선정 및 데이터 수집",
                desc: "진로 관련 키워드를 정하고 네이버 검색어 트렌드, CSV/엑셀 업로드, 또는 학습용 가상 데이터를 불러옵니다.",
                icon: Database,
              },
              {
                step: "3~4단계",
                title: "시각화 및 다항함수 모델링",
                desc: "특정 분석 구간을 드래그해 선택하고 일차·이차·삼차(·사차) 다항함수를 비교해 가장 타당한 모델을 선택합니다.",
                icon: LineChart,
              },
              {
                step: "5~6단계",
                title: "미분·정적분 직접 탐구",
                desc: "평균변화율, 순간변화율, 도함수 f'(x), 극값, 정적분과 두 곡선 사이의 넓이를 직접 계산하고 검산합니다.",
                icon: Sigma,
              },
              {
                step: "7~8단계",
                title: "현상 해석 및 A4 보고서",
                desc: "관련 뉴스와 모델의 한계를 스스로 정리한 뒤 A4 인쇄/PDF, Markdown, PNG 그래프 파일로 제출합니다.",
                icon: FileText,
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="rounded-xl border border-slate-200 bg-white p-5"
                >
                  <div className="flex items-center justify-between">
                    <Badge variant="indigo">{item.step}</Badge>
                    <Icon className="h-4 w-4 text-slate-400" />
                  </div>
                  <h3 className="mt-3 text-sm font-bold text-slate-900">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* 데이터 출처 및 개인정보·이용 안내 */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <div className="flex items-center gap-2 text-base font-bold text-slate-900">
            <ShieldCheck className="h-5 w-5 text-teal-600" />
            데이터 출처 및 이용 안내
          </div>
          <div className="mt-3 grid gap-4 text-xs leading-relaxed text-slate-600 md:grid-cols-3">
            <div>
              <strong className="text-slate-900">NAVER API HUB 데이터 안내</strong>
              <p className="mt-1">
                검색어 트렌드 수치는 실제 검색 횟수가 아니라 조회 구간 내 최댓값을 100으로 둔 상대적 관심도입니다. 뉴스 검색은 원문 링크 중심으로 제공하며 조회 결과를 기간 내 전체 기사 수로 해석하지 않습니다.
              </p>
            </div>
            <div>
              <strong className="text-slate-900">공공·학습용 데이터 활용</strong>
              <p className="mt-1">
                빅카인즈 뉴스 통계, 기상청 기상자료개방포털, 공공데이터포털에서 내려받은 CSV/XLSX 파일을 업로드하거나 엑셀에서 복사·붙여넣기하여 탐구할 수 있습니다. 가상 데이터에는 항상 &lsquo;학습용 가상 데이터&rsquo;가 표기됩니다.
              </p>
            </div>
            <div>
              <strong className="text-slate-900">개인정보 보호 및 로컬 저장</strong>
              <p className="mt-1">
                학생 회원가입이 없으며 이름·학번·보고서 내용은 서버에 저장하지 않습니다. 모든 작성 내용은 사용 중인 브라우저에 자동 저장되며, 기기를 옮길 때는 프로젝트 파일(.mdlab.json)로 백업할 수 있습니다.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-500">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 sm:px-6">
          <span>MDLAB — 고등학교 미적분Ⅰ 진로 연계 데이터 탐구 플랫폼</span>
          <div className="flex items-center gap-4">
            <Link href="/workspace?mode=new" className="hover:text-indigo-600">
              탐구 워크스페이스
            </Link>
            <Link href="/teacher" className="hover:text-indigo-600">
              교사용 수업 운영 가이드
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
