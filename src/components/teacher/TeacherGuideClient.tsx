"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ClipboardPaste,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Globe2,
  Play,
  Printer,
  ShieldAlert,
  ShieldCheck,
  FileText,
} from "lucide-react";
import { MathFormula } from "@/components/math/MathFormula";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/form-elements";

export function TeacherGuideClient() {
  const [showAnswerKey, setShowAnswerKey] = useState(false);

  return (
    <div className="relative min-h-screen bg-[#f8fbfd] text-[#131b2e]">
      {/* Stitch 상단 햇살 스카이-민트 앰비언트 워시 */}
      <div
        aria-hidden="true"
        className="no-print pointer-events-none fixed inset-x-0 top-0 -z-0 h-96 bg-gradient-to-b from-[#cce5ff]/45 via-[#71f8e4]/18 to-transparent"
      />

      {/* 슬림 반투명 헤더 */}
      <header className="no-print sticky top-0 z-30 border-b border-[#d5e2ec]/60 bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-5 sm:px-8">
          <nav aria-label="Breadcrumb" className="flex items-center gap-2.5 text-sm">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 font-semibold text-[#131b2e] transition-colors hover:text-[#006194]"
            >
              <ArrowLeft className="h-4 w-4 text-[#3f4850]" />
              MDLAB 메인
            </Link>
            <span className="text-[#c1d0dc]">|</span>
            <span className="font-semibold text-[#006194]">활용 가이드</span>
          </nav>

          <div className="flex items-center gap-2.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => window.print()}
            >
              <Printer className="h-4 w-4 text-[#3f4850]" />
              가이드 인쇄
            </Button>
            <Button asChild size="sm">
              <Link href="/workspace?sample=sample-calculus-benchmark">
                <Play className="h-3.5 w-3.5" />
                실습 모델 열기
              </Link>
            </Button>
          </div>
        </div>
      </header>

      {/* 에디토리얼 단일 컬럼 본문 */}
      <main className="relative z-10 mx-auto max-w-5xl space-y-14 px-5 pb-24 pt-12 sm:px-8">
        {/* 개요 */}
        <section>
          <h1 className="text-3xl font-bold tracking-tight text-[#131b2e] sm:text-[38px] sm:leading-[1.2]">
            수학적 모델링 · 데이터 탐구 활용 가이드
          </h1>
          <p className="mt-4 max-w-3xl break-keep text-sm leading-relaxed text-[#3f4850] sm:text-base">
            MDLAB은 회원가입이나 별도 설정 없이 접속 주소만으로 바로 사용할 수 있는 데이터 기반 수학적 모델링 실험실입니다. 개인정보는 서버에 저장되지 않으며, AI 자동 작성 대신 실제 데이터를 함수로 근사하고 미분·적분을 직접 계산하고 해석하도록 돕습니다.
          </p>
          <nav
            aria-label="가이드 목차"
            className="no-print mt-7 flex flex-wrap items-center gap-x-6 gap-y-2 border-y border-[#d5e2ec]/80 py-3.5 text-sm font-medium text-[#3f4850]"
          >
            {[
              { href: "#workflow-plan", label: "탐구 진행 예시" },
              { href: "#activity-guide", label: "유의사항·보고서 구성" },
              { href: "#differentiation", label: "수준별 탐구" },
              { href: "#no-api", label: "무키 데이터 활용" },
              { href: "#rubric", label: "점검 기준" },
              { href: "#example-report", label: "예시 보고서" },
              { href: "#answer-key", label: "검산 해설" },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="transition-colors hover:text-[#006194]"
              >
                {item.label}
              </a>
            ))}
          </nav>
        </section>

        {/* 1. 탐구 진행 구성 예시 */}
        <section id="workflow-plan" className="scroll-mt-24 space-y-5">
          <h2 className="text-2xl font-bold tracking-tight text-[#131b2e]">
            1. 탐구 진행 구성 예시
          </h2>

          <div className="grid gap-6 md:grid-cols-2">
            <div className="rounded-2xl border border-[#d5e2ec]/80 border-t-4 border-t-[#006194] bg-white p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-bold text-[#131b2e]">
                  기본 집중 구성 · 약 2시간
                </h3>
                <Badge variant="indigo">핵심 흐름</Badge>
              </div>
              <p className="text-xs leading-relaxed text-[#3f4850]">
                데이터 수집부터 다항함수 근사, 미분·정적분 계산과 보고서 저장까지 한 번에 완결하는 집중형 흐름입니다.
              </p>
              <ol className="space-y-3 text-xs leading-relaxed text-[#3f4850]">
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#cce5ff]/70 font-mono text-xs font-semibold text-[#004b73]">
                    1
                  </span>
                  <div>
                    <p className="font-semibold text-[#131b2e]">도입 및 데이터 수집 (30분)</p>
                    <p>표준 실습 모델로 흐름을 익힌 뒤 World Bank 통계·CSV·API로 실제 시계열 데이터 확보</p>
                  </div>
                </li>
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#cce5ff]/70 font-mono text-xs font-semibold text-[#004b73]">
                    2
                  </span>
                  <div>
                    <p className="font-semibold text-[#131b2e]">구간 선택 및 다항함수 모델링 (25분)</p>
                    <p>1~3차 다항회귀 그래프, 결정계수(R²), 잔차 및 끝부분 거동을 비교해 함수 선택</p>
                  </div>
                </li>
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#cce5ff]/70 font-mono text-xs font-semibold text-[#004b73]">
                    3
                  </span>
                  <div>
                    <p className="font-semibold text-[#131b2e]">미분·정적분 분석 및 A4 정리 (65분)</p>
                    <p>변화율·도함수·정적분을 직접 계산·검산하고 모델 한계와 결론을 보고서로 완성</p>
                  </div>
                </li>
              </ol>
            </div>

            <div className="rounded-2xl border border-[#d5e2ec]/80 border-t-4 border-t-[#006b5f] bg-white p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-bold text-[#131b2e]">
                  심화 프로젝트 구성 · 3단계 확장
                </h3>
                <Badge variant="teal">확장 탐구</Badge>
              </div>
              <p className="text-xs leading-relaxed text-[#3f4850]">
                두 국가 또는 두 기간의 데이터를 깊이 비교하고, 현실 배경 조사와 모델 오차 분석까지 확장하는 프로젝트형 흐름입니다.
              </p>
              <ol className="space-y-3 text-xs leading-relaxed text-[#3f4850]">
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#71f8e4]/60 font-mono text-xs font-semibold text-[#005048]">
                    1
                  </span>
                  <div>
                    <p className="font-semibold text-[#131b2e]">1단계: 탐구 설계 및 다중 데이터 수집</p>
                    <p>탐구 질문 수립, World Bank 2개국 비교 또는 공공데이터 CSV/XLSX 정제·시각화</p>
                  </div>
                </li>
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#71f8e4]/60 font-mono text-xs font-semibold text-[#005048]">
                    2
                  </span>
                  <div>
                    <p className="font-semibold text-[#131b2e]">2단계: 심화 미분·적분 비교 분석</p>
                    <p>최댓값 시점 vs 증가 속도 최댓값 시점 구분, 전후 두 기간 및 두 곡선 사이의 넓이 계산</p>
                  </div>
                </li>
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#71f8e4]/60 font-mono text-xs font-semibold text-[#005048]">
                    3
                  </span>
                  <div>
                    <p className="font-semibold text-[#131b2e]">3단계: 배경 검증 및 결과 공유</p>
                    <p>상관관계와 인과관계 구분 검토, 다항함수 모델의 구조적 한계 정리 및 발표</p>
                  </div>
                </li>
              </ol>
            </div>
          </div>
        </section>

        {/* 2. 탐구 시 핵심 유의사항 & 보고서 구성 */}
        <section id="activity-guide" className="scroll-mt-24 space-y-5">
          <h2 className="text-2xl font-bold tracking-tight text-[#131b2e]">
            2. 탐구 시 핵심 유의사항 및 보고서 구성
          </h2>
          <div className="grid gap-6 rounded-2xl border border-[#d5e2ec]/80 bg-white p-6 shadow-xs md:grid-cols-2 md:divide-x md:divide-[#e5edf5]">
            <div className="space-y-3 text-xs leading-relaxed text-[#3f4850]">
              <h3 className="flex items-center gap-2 text-sm font-bold text-[#131b2e]">
                <ShieldCheck className="h-4 w-4 text-[#006194]" />
                탐구 시 핵심 유의사항
              </h3>
              <ul className="list-disc space-y-2.5 pl-4">
                <li>
                  <strong className="text-[#131b2e]">파일 백업 습관:</strong> 공용 PC를 사용할 경우 작업 종료 전 반드시 상단의{" "}
                  <strong>&lsquo;파일 백업(.mdlab.json)&rsquo;</strong>을 개인 저장소나 클라우드에 보관하세요.
                </li>
                <li>
                  <strong className="text-[#131b2e]">단위와 상대지수 구분:</strong> 검색어 트렌드의 0~100 값은 실제 검색 횟수가 아닌{" "}
                  <strong>상대적 관심도</strong>입니다. 정적분값도 &lsquo;누적 관심도 지표&rsquo;로 정확히 서술하세요.
                </li>
                <li>
                  <strong className="text-[#131b2e]">직접 풀이 후 검산:</strong> 도함수와 정적분 계산은 먼저 손으로 풀이 과정을 적은 뒤 MDLAB에 입력해 검산하고, 과정을 보고서에 기록하세요.
                </li>
                <li>
                  <strong className="text-[#131b2e]">과적합·외삽 주의:</strong> 차수가 높다고 항상 좋은 함수는 아닙니다. 구간 끝부분의 출렁임과 음수 예측 여부를 확인하세요.
                </li>
              </ul>
            </div>

            <div className="space-y-3 text-xs leading-relaxed text-[#3f4850] md:pl-6">
              <h3 className="flex items-center gap-2 text-sm font-bold text-[#131b2e]">
                <FileText className="h-4 w-4 text-[#006b5f]" />
                탐구보고서 구성 항목
              </h3>
              <ol className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {[
                  "탐구 제목",
                  "탐구 동기 및 배경",
                  "탐구 질문",
                  "데이터 출처와 수집 조건",
                  "수집 데이터 그래프",
                  "선택한 근사함수 및 이유",
                  "미분 분석과 계산 과정",
                  "정적분 분석과 계산 과정",
                  "실제 현상과의 연관성",
                  "수학적 모델의 한계",
                  "탐구 결론 및 느낀 점",
                ].map((item, idx) => (
                  <li key={item} className="flex items-center gap-2">
                    <span className="font-mono text-[11px] font-semibold text-[#006b5f]">
                      {String(idx + 1).padStart(2, "0")}.
                    </span>
                    <span className="text-[#131b2e]">{item}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        {/* 3. 수준별 탐구 안내 */}
        <section id="differentiation" className="scroll-mt-24 space-y-4">
          <h2 className="text-2xl font-bold tracking-tight text-[#131b2e]">
            3. 수준별(기초 · 기본 · 심화) 탐구 안내
          </h2>
          <div className="space-y-3">
            <div className="flex flex-col gap-3 rounded-2xl border border-[#d5e2ec]/80 bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:gap-6">
              <div className="w-36 shrink-0">
                <Badge variant="indigo">Level 1</Badge>
                <h3 className="mt-1.5 text-sm font-bold text-[#131b2e]">기초 수준</h3>
              </div>
              <p className="text-xs leading-relaxed text-[#3f4850]">
                &lsquo;여름철 기온 변화&rsquo; 또는 &lsquo;표준 포물선 실습 데이터&rsquo;로 2차 다항회귀를 적용합니다. 도함수(일차식), 꼭짓점에서의 극댓값, 전체 구간 정적분 1회를 손으로 정확히 계산하는 데 집중합니다.
              </p>
            </div>

            <div className="flex flex-col gap-3 rounded-2xl border border-[#d5e2ec]/80 bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:gap-6">
              <div className="w-36 shrink-0">
                <Badge variant="teal">Level 2 · 권장</Badge>
                <h3 className="mt-1.5 text-sm font-bold text-[#131b2e]">기본 수준</h3>
              </div>
              <p className="text-xs leading-relaxed text-[#3f4850]">
                관심 주제의 실제 데이터(World Bank 통계, 검색어 트렌드, 공공데이터 등)를 2차·3차 함수로 비교한 뒤, 도함수 부호 변화로 증가·감소 구간을 나누고{" "}
                <strong className="text-[#131b2e]">값이 최대인 시점과 증가 속도가 최대인 시점의 차이</strong> 및 전후 두 기간의 정적분을 비교합니다.
              </p>
            </div>

            <div className="flex flex-col gap-3 rounded-2xl border border-[#d5e2ec]/80 bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:gap-6">
              <div className="w-36 shrink-0">
                <Badge variant="amber">Level 3</Badge>
                <h3 className="mt-1.5 text-sm font-bold text-[#131b2e]">심화 수준</h3>
              </div>
              <p className="text-xs leading-relaxed text-[#3f4850]">
                4차 다항함수와 3차 함수의 과적합 여부를 비교하거나 수동 모델링으로 계수 민감도를 탐구합니다. 두 국가 통계 또는 2개 비교 계열 데이터를 이용해 교점을 찾고 구간을 나누어{" "}
                <strong className="text-[#131b2e]">두 함수 사이의 넓이</strong>를 분석합니다.
              </p>
            </div>
          </div>
        </section>

        {/* 4. 별도 API 키 없이 실제 데이터 탐구하기 */}
        <section id="no-api" className="scroll-mt-24 space-y-5">
          <h2 className="text-2xl font-bold tracking-tight text-[#131b2e]">
            4. 별도 API 키 없이 실제 데이터 탐구하는 방법
          </h2>
          <div className="rounded-2xl border border-[#d5e2ec]/70 bg-[#eef5fb]/70 p-6 space-y-5">
            <p className="text-xs leading-relaxed text-[#3f4850]">
              별도의 유료 API 키를 발급받지 않거나 서버 환경변수를{" "}
              <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[#004b73]">
                ENABLE_NAVER_API=false
              </code>
              로 유지해도 아래 세 가지 경로로 실제 데이터 모델링 전 과정을 무료로 진행할 수 있습니다.
            </p>
            <div className="grid gap-4 md:grid-cols-3">
              <div className="rounded-xl border border-[#d5e2ec]/70 bg-white p-5 shadow-2xs space-y-2">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#cce5ff]/60 text-[#006194]">
                  <Globe2 className="h-4 w-4" />
                </span>
                <h3 className="text-sm font-bold text-[#131b2e]">
                  World Bank 무료 실시간 검색
                </h3>
                <p className="text-xs leading-relaxed text-[#3f4850]">
                  API 키 없이 한글·영어로 약 1,460종의 세계은행 공식 지표를 검색하고 최대 2개 국가 데이터를 즉시 불러와 비교합니다.
                </p>
              </div>
              <div className="rounded-xl border border-[#d5e2ec]/70 bg-white p-5 shadow-2xs space-y-2">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#71f8e4]/50 text-[#006b5f]">
                  <FileSpreadsheet className="h-4 w-4" />
                </span>
                <h3 className="text-sm font-bold text-[#131b2e]">
                  CSV / XLSX 업로드
                </h3>
                <p className="text-xs leading-relaxed text-[#3f4850]">
                  구글 트렌드(multiTimeline.csv), 기상청, KOSIS, 공공데이터포털에서 내려받은 파일을 그대로 올려 시각화합니다.
                </p>
              </div>
              <div className="rounded-xl border border-[#d5e2ec]/70 bg-white p-5 shadow-2xs space-y-2">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#cce5ff]/45 text-[#004b73]">
                  <ClipboardPaste className="h-4 w-4" />
                </span>
                <h3 className="text-sm font-bold text-[#131b2e]">엑셀 붙여넣기</h3>
                <p className="text-xs leading-relaxed text-[#3f4850]">
                  엑셀이나 구글 스프레드시트에서 정리한 날짜·수치 표를 복사(Ctrl+C)해 붙여넣기(Ctrl+V)만으로 모델링을 시작합니다.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 5. 점검 기준(루브릭) */}
        <section id="rubric" className="scroll-mt-24 space-y-5">
          <h2 className="text-2xl font-bold tracking-tight text-[#131b2e]">
            5. 수학적 모델링 탐구보고서 점검 기준 (루브릭 예시)
          </h2>
          <div className="overflow-x-auto rounded-2xl border border-[#d5e2ec]/80 bg-white shadow-xs">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#f1f6fb] text-[#131b2e]">
                <tr>
                  <th className="w-32 px-4 py-3 font-semibold">점검 영역</th>
                  <th className="px-4 py-3 font-semibold text-[#006194]">탁월 (A)</th>
                  <th className="px-4 py-3 font-semibold">우수 (B)</th>
                  <th className="px-4 py-3 font-semibold">보통 (C)</th>
                  <th className="px-4 py-3 font-semibold">보완 필요 (D)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e6eef5] text-[#3f4850]">
                <tr>
                  <td className="px-4 py-3 font-semibold text-[#131b2e]">주제 선정 및 데이터 이해</td>
                  <td className="px-4 py-3">탐구 동기와 질문이 분명하며 데이터 출처·단위·지표 특성을 정확히 명시함</td>
                  <td className="px-4 py-3">적절한 시계열 데이터를 수집하고 출처와 분석 구간을 명확히 기록함</td>
                  <td className="px-4 py-3">데이터를 수집했으나 단위나 상대지표의 의미를 일부 부정확하게 서술함</td>
                  <td className="px-4 py-3">데이터 출처·구간이 누락되거나 주제와 무관한 자료를 사용함</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-semibold text-[#131b2e]">다항함수 모델링 타당성</td>
                  <td className="px-4 py-3">복수 차수를 비교하고 과적합·음수 예측 등을 고려해 선택 근거를 논리적으로 제시함</td>
                  <td className="px-4 py-3">적합한 차수를 고르고 그래프 모양과 R²/RMSE를 근거로 설명함</td>
                  <td className="px-4 py-3">함수를 선택했으나 단순히 R²가 크다는 이유만으로 선택함</td>
                  <td className="px-4 py-3">모델 선택 이유가 없거나 데이터 추세와 현저히 어긋남</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-semibold text-[#131b2e]">미분 탐구 및 계산 정확성</td>
                  <td className="px-4 py-3">도함수·증감·극값·끝점을 정확히 계산하고 최댓값 시점과 최대 증가율 시점을 구분해 해석함</td>
                  <td className="px-4 py-3">도함수와 극값을 정확히 계산하고 증가·감소 구간을 현상과 연결함</td>
                  <td className="px-4 py-3">미분 계산은 대체로 맞으나 변화율의 단위나 끝점 고려가 미흡함</td>
                  <td className="px-4 py-3">도함수 계산에 중대한 오류가 있거나 해석이 누락됨</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-semibold text-[#131b2e]">정적분 탐구 및 누적 해석</td>
                  <td className="px-4 py-3">정적분 풀이 과정이 정확하며 부호·넓이·평균값 또는 두 곡선 비교를 현상과 타당하게 연결함</td>
                  <td className="px-4 py-3">정적분 계산이 정확하고 구간 누적량의 의미를 올바른 단위로 해석함</td>
                  <td className="px-4 py-3">정적분값은 구했으나 검색 관심도 적분을 실제 검색 횟수로 오해함</td>
                  <td className="px-4 py-3">정적분 계산 과정이 없거나 잘못된 구간·공식을 적용함</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-semibold text-[#131b2e]">모델 한계 및 비판적 성찰</td>
                  <td className="px-4 py-3">외삽 한계, 잔차 원인, 상관관계와 인과관계 구분까지 깊이 있게 성찰함</td>
                  <td className="px-4 py-3">다항함수 모델의 한계와 실제 사건의 배경을 1가지 이상 구체적으로 서술함</td>
                  <td className="px-4 py-3">모델의 한계를 일반적 문장 수준으로 간략히 언급함</td>
                  <td className="px-4 py-3">한계 성찰 없이 수학적 근사를 절대적 사실로 단정함</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* 6. 완성된 예시 탐구보고서 */}
        <section id="example-report" className="scroll-mt-24 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-2xl font-bold tracking-tight text-[#131b2e]">
              6. [예시] 표준 포물선 관심도 모델의 미분·정적분 탐구
            </h2>
            <Badge variant="amber">예시 데이터 기반</Badge>
          </div>

          <div className="space-y-4 rounded-2xl border border-[#d5e2ec]/80 bg-white p-6 shadow-xs text-xs leading-relaxed text-[#3f4850]">
            <div>
              <strong className="text-[#131b2e]">1. 탐구 동기 및 배경 (예시):</strong>
              <p className="mt-1">
                감염병 유행 초기에 대중의 검색 관심도가 얼마나 빠르게 증가하는지 수학적으로 파악하면 보건 홍보와 예방접종 안내 시기를 정하는 데 도움이 될 것이라 생각하여, 6일간의 유행 정점기 예시 관심도 데이터를 다항함수 모델링과 미분·정적분으로 분석해 보았다.
              </p>
            </div>
            <div>
              <strong className="text-[#131b2e]">2. 데이터 출처 및 근사 다항함수:</strong>
              <p className="mt-1">
                MDLAB 학습용 가상 데이터(표준 포물선 모델, 2026-05-01 ~ 2026-05-07, 경과 시간 <MathFormula latex="0 \le x \le 6" />일)를 이차함수로 근사한 결과 다음과 같은 식을 얻었다.
              </p>
              <div className="my-2.5 rounded-xl bg-[#f1f6fb] p-3 text-center">
                <MathFormula latex="f(x) = -3x^2 + 18x + 3 = -3(x - 3)^2 + 30 \quad (0 \le x \le 6)" display />
              </div>
            </div>
            <div>
              <strong className="text-[#131b2e]">3. 미분 분석 및 계산 과정:</strong>
              <ul className="mt-1.5 list-disc space-y-1 pl-4">
                <li>
                  도함수: <MathFormula latex="f'(x) = -6x + 18 = -6(x - 3)" />
                </li>
                <li>
                  증가·감소 및 극값: <MathFormula latex="0 \le x < 3" />에서 <MathFormula latex="f'(x) > 0" />(증가), <MathFormula latex="3 < x \le 6" />에서 <MathFormula latex="f'(x) < 0" />(감소)이므로 <MathFormula latex="x = 3" />일 때 극댓값이자 최댓값 <MathFormula latex="f(3) = 30" />을 갖는다. 양 끝점 값은 <MathFormula latex="f(0)=3, f(6)=3" />이다.
                </li>
                <li>
                  <strong className="text-[#131b2e]">최댓값 시점 vs 증가 속도 최댓값 시점:</strong> 관심도 자체는 <MathFormula latex="x=3" />일에 최대(30)이지만, 증가 속도 <MathFormula latex="f'(x) = -6x + 18" />은 기울기가 음수인 일차함수이므로 닫힌구간 <MathFormula latex="[0, 6]" />의 왼쪽 끝점 <MathFormula latex="x = 0" />일 때 최댓값 <MathFormula latex="f'(0) = 18" />(지수/일)을 갖는다.
                </li>
              </ul>
            </div>
            <div>
              <strong className="text-[#131b2e]">4. 정적분 분석 및 계산 과정:</strong>
              <p className="mt-1">
                부정적분 <MathFormula latex="F(x) = -x^3 + 9x^2 + 3x" />를 이용하면 전체 구간의 정적분값은 다음과 같다.
              </p>
              <div className="my-2.5 rounded-xl bg-[#f1f6fb] p-3 text-center">
                <MathFormula latex="\int_0^6 (-3x^2 + 18x + 3)\,dx = \left[-x^3 + 9x^2 + 3x\right]_0^6 = (-216 + 324 + 18) - 0 = 126" display />
              </div>
              <p>
                구간 길이가 6일이므로 평균 관심도 지수는 <MathFormula latex="126 / 6 = 21" />이다. 이 값은 실제 검색 횟수의 총합이 아니라 6일간 관심도가 축적된 상대 지표이며, 일반적으로 구간 양 끝점을 중복 포함하거나 시간 간격이 1이 아닌 실제 데이터에서는 이산 합계와 연속 정적분값에 차이가 발생한다.
              </p>
            </div>
            <div>
              <strong className="text-[#131b2e]">5. 수학적 모델의 한계 및 결론:</strong>
              <p className="mt-1">
                이차함수는 <MathFormula latex="x > 6.16" /> 이후 음수를 예측하므로 분석 구간 밖으로 외삽할 수 없다. 또한 검색 관심도 상승이 실제 감염자 수 증가의 직접 원인이라고 단정할 수 없으며, 보도나 계절 요인을 함께 검토해야 함을 알게 되었다.
              </p>
            </div>
          </div>
        </section>

        {/* 7. 표준 실습 모델 검산 정답 및 오개념 안내 (분리 보관) */}
        <section
          id="answer-key"
          className="scroll-mt-24 space-y-4 rounded-2xl border border-[#ffb875]/65 bg-[#ffdcc0]/30 p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#894d00]" />
              <div>
                <h2 className="text-base font-bold text-[#2d1600]">
                  7. 표준 실습 모델 검산 정답 및 오개념 안내 (분리 보관)
                </h2>
                <p className="mt-0.5 text-xs text-[#6b3b00]">
                  스스로 계산하는 기본 워크스페이스에는 정답이 자동 노출되지 않습니다. 검산이나 피드백이 필요할 때만 아래 버튼을 눌러 확인하세요.
                </p>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="border-[#e6b98a] bg-white text-[#6b3b00] hover:bg-[#fff8f2]"
              onClick={() => setShowAnswerKey((v) => !v)}
            >
              {showAnswerKey ? (
                <>
                  <EyeOff className="h-4 w-4" />
                  검산 해설 숨기기
                </>
              ) : (
                <>
                  <Eye className="h-4 w-4" />
                  검산 해설 펼치기
                </>
              )}
            </Button>
          </div>

          {showAnswerKey && (
            <div className="space-y-4 rounded-xl border border-[#ffdcc0] bg-white p-5 text-xs leading-relaxed text-[#3f4850]">
              <div>
                <h3 className="text-sm font-bold text-[#131b2e]">
                  A. 표준 실습 데이터 <MathFormula latex="f(x) = -3(x-3)^2 + 30" /> (<MathFormula latex="0 \le x \le 6" />) 정답표
                </h3>
                <ul className="mt-2 list-disc space-y-1 pl-5">
                  <li>전개식: <MathFormula latex="f(x) = -3x^2 + 18x + 3" /> (결정계수 <MathFormula latex="R^2 = 1.0000" />)</li>
                  <li>도함수: <MathFormula latex="f'(x) = -6x + 18" /> (동치식 예시: <code>18 - 6x</code>, <code>-6(x-3)</code>)</li>
                  <li>평균변화율 예시: <MathFormula latex="[0, 3]" />에서 <MathFormula latex="\frac{30-3}{3-0} = 9" />, <MathFormula latex="[0, 6]" />에서 <MathFormula latex="0" /></li>
                  <li>증가·감소 구간: <MathFormula latex="[0, 3]" /> 증가, <MathFormula latex="[3, 6]" /> 감소</li>
                  <li>극댓값 및 최댓값: <MathFormula latex="x = 3" />에서 <MathFormula latex="30" /> (양 끝점 <MathFormula latex="f(0) = f(6) = 3" /> 최솟값)</li>
                  <li>가장 빠르게 증가하는 시점: <MathFormula latex="f'(x)" />는 감소함수이므로 왼쪽 끝점 <MathFormula latex="x = 0" />에서 최대 (<MathFormula latex="f'(0) = 18" />)</li>
                  <li>정적분값: <MathFormula latex="\int_0^6 f(x)\,dx = 126" />, 전반기 <MathFormula latex="\int_0^3 f(x)\,dx = 63" />, 후반기 <MathFormula latex="\int_3^6 f(x)\,dx = 63" /></li>
                </ul>
              </div>
              <div className="border-t border-[#eef3f8] pt-3">
                <h3 className="text-sm font-bold text-[#131b2e]">
                  B. 모델링·미적분 해석 시 자주 나오는 오개념 체크리스트
                </h3>
                <ul className="mt-1.5 list-disc space-y-1 pl-5">
                  <li>
                    <strong className="text-[#131b2e]">오개념 1:</strong> &ldquo;관심도가 최대인 날에 관심도가 가장 빠르게 증가한다.&rdquo; → 최대 시점(극대)에서는 순간변화율이 <strong>0</strong>임을 접선 슬라이더(탐구 B)로 직관적으로 확인하세요.
                  </li>
                  <li>
                    <strong className="text-[#131b2e]">오개념 2:</strong> &ldquo;R²가 가장 큰 4차 함수가 무조건 정답이다.&rdquo; → 4차 함수 양 끝의 급격한 휘어짐과 음수 예측 경고를 비교하며 모델 단순성(해석 가능성)의 가치를 검토하세요.
                  </li>
                  <li>
                    <strong className="text-[#131b2e]">오개념 3:</strong> &ldquo;정적분값 126은 6일 동안 126명이 검색했다는 뜻이다.&rdquo; → 상대 관심도 지수(0~100)의 정의를 확인하고, 두 기간의 &lsquo;상대적 누적량 비교&rsquo;로 표현하세요.
                  </li>
                </ul>
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
