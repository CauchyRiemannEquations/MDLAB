"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  CheckSquare,
  Clock,
  Eye,
  EyeOff,
  FileSpreadsheet,
  GraduationCap,
  Layers,
  Printer,
  ShieldAlert,
} from "lucide-react";
import { MathFormula } from "@/components/math/MathFormula";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/form-elements";

export function TeacherGuideClient() {
  const [showAnswerKey, setShowAnswerKey] = useState(false);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="no-print sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-indigo-600"
            >
              <ArrowLeft className="h-4 w-4" />
              MDLAB 메인
            </Link>
            <span className="text-slate-300">|</span>
            <span className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
              <GraduationCap className="h-4 w-4 text-indigo-600" />
              교사 지원 자료실
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => window.print()}
            >
              <Printer className="h-4 w-4" />
              가이드 인쇄
            </Button>
            <Button asChild size="sm">
              <Link href="/workspace?sample=sample-calculus-benchmark">
                실습 모델 열기
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6">
        {/* 개요 */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 md:p-8">
          <Badge variant="indigo">교사용 수업 운영 가이드</Badge>
          <h1 className="mt-2 text-2xl font-bold text-slate-950 sm:text-3xl">
            고등학교 2학년 미적분Ⅰ 기말고사 이후 진로 연계 데이터 탐구
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            MDLAB은 학생 로그인이나 별도의 LMS 설정 없이 접속 주소만 공유하면 즉시 수업에 투입할 수 있도록 설계되었습니다. 학생 이름·학번·성적 등 개인정보는 서버에 일절 저장되지 않으며, AI 보고서 자동 생성 기능 대신 학생이 미분·적분을 직접 계산하고 해석하도록 돕습니다.
          </p>
          <div className="no-print mt-4 flex flex-wrap gap-2 text-xs">
            {[
              { href: "#lesson-plan", label: "2·3차시 수업안" },
              { href: "#student-guide", label: "학생 활동 안내" },
              { href: "#differentiation", label: "기초·기본·심화" },
              { href: "#no-api", label: "API 없이 수업하기" },
              { href: "#rubric", label: "평가 루브릭" },
              { href: "#example-report", label: "완성 예시 보고서" },
              { href: "#teacher-answers", label: "교사용 정답·해설 (분리)" },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 font-medium text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
              >
                {item.label}
              </a>
            ))}
          </div>
        </section>

        {/* 1. 2차시 / 3차시 수업 운영 가이드 */}
        <section id="lesson-plan" className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <Clock className="h-5 w-5 text-indigo-600" />
            1. 2차시 및 3차시 수업 운영 가이드 (50분 수업 기준)
          </h2>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-indigo-900">2차시 집중 운영안</h3>
                <Badge variant="indigo">100분</Badge>
              </div>
              <ul className="space-y-2 text-xs leading-relaxed text-slate-700">
                <li>
                  <strong>1차시 (0~15분):</strong> 교사 시연 — &lsquo;표준 포물선 실습 데이터&rsquo;로 다항함수 근사·도함수 입력·정적분 검산 시범
                </li>
                <li>
                  <strong>1차시 (15~35분):</strong> 1~3단계 — 진로 주제 선정, 데이터 수집(가상 데이터·CSV·API), 분석 구간 드래그 선택
                </li>
                <li>
                  <strong>1차시 (35~50분):</strong> 4단계 — 일차·이차·삼차 모델 비교 및 선택 이유 작성 (자동 저장 확인)
                </li>
                <li>
                  <strong>2차시 (0~30분):</strong> 5~6단계 — 평균·순간변화율, 도함수 직접 계산, 정적분 계산 및 단위 해석
                </li>
                <li>
                  <strong>2차시 (30~50분):</strong> 7~8단계 — 모델 한계 성찰, A4 PDF 저장 또는 인쇄 제출
                </li>
              </ul>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-teal-900">3차시 심화 탐구안 (권장)</h3>
                <Badge variant="teal">150분</Badge>
              </div>
              <ul className="space-y-2 text-xs leading-relaxed text-slate-700">
                <li>
                  <strong>1차시:</strong> 탐구 주제 설계 + 실제 데이터 수집(빅카인즈·기상청·네이버 트렌드) + 3~4단계 구간 선택·다항회귀 비교
                </li>
                <li>
                  <strong>2차시:</strong> 5~6단계 미분·정적분 실험실 집중 수행 — 종이 풀이 병행, 탐구 D(최댓값 vs 증가 속도 최댓값) 및 두 기간/두 곡선 비교
                </li>
                <li>
                  <strong>3차시:</strong> 관련 뉴스·사회적 배경 조사(상관 vs 인과 토론) + 7~8단계 보고서 완성 + 모둠별 2분 발표 및 동료 피드백
                </li>
              </ul>
            </div>
          </div>
        </section>

        {/* 2. 학생용 활동 안내 & 보고서 양식 */}
        <section id="student-guide" className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <BookOpen className="h-5 w-5 text-indigo-600" />
            2. 학생용 활동 안내 및 탐구보고서 양식
          </h2>
          <div className="grid gap-4 md:grid-cols-2 text-xs leading-relaxed text-slate-700">
            <div className="rounded-xl border border-slate-200 p-4 space-y-2">
              <h3 className="text-sm font-bold text-slate-900">학생 배포용 핵심 유의사항</h3>
              <ol className="list-decimal space-y-1.5 pl-4">
                <li>별도 로그인 없이 시작하되, 교실 공용 PC를 사용할 경우 수업 종료 전 반드시 <strong>&lsquo;파일 백업(.mdlab.json)&rsquo;</strong>을 USB·클라우드에 보관하세요.</li>
                <li>검색어 트렌드의 0~100 숫자는 실제 검색 횟수가 아닌 <strong>상대적 관심도</strong>입니다. 정적분값도 &lsquo;총 검색 횟수&rsquo;가 아니라 &lsquo;누적 관심도 지표&rsquo;로 서술하세요.</li>
                <li>도함수와 정적분 계산은 연습장에 먼저 풀이 과정을 적은 뒤 MDLAB에 입력해 검산하고, 풀이 과정을 보고서 작성란에 옮겨 적으세요.</li>
                <li>차수가 높다고 항상 좋은 함수는 아닙니다. 그래프 끝부분의 과도한 출렁임과 음수 예측 여부를 꼭 확인하세요.</li>
              </ol>
            </div>
            <div className="rounded-xl border border-slate-200 p-4 space-y-2">
              <h3 className="text-sm font-bold text-slate-900">탐구보고서 필수 11개 구성 항목</h3>
              <ol className="grid grid-cols-1 gap-1 list-decimal pl-4 sm:grid-cols-2">
                <li>탐구 제목</li>
                <li>탐구 동기 및 진로 연계성</li>
                <li>탐구 질문</li>
                <li>데이터 출처와 수집 조건</li>
                <li>수집 데이터 그래프</li>
                <li>선택한 근사함수 및 이유</li>
                <li>미분 분석과 계산 과정</li>
                <li>정적분 분석과 계산 과정</li>
                <li>실제 현상과의 연관성</li>
                <li>수학적 모델의 한계</li>
                <li>탐구 결론 및 느낀 점</li>
              </ol>
            </div>
          </div>
        </section>

        {/* 3. 기초·기본·심화 탐구 안내 */}
        <section id="differentiation" className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <Layers className="h-5 w-5 text-teal-600" />
            3. 수준별(기초 · 기본 · 심화) 탐구 안내
          </h2>
          <div className="grid gap-4 md:grid-cols-3 text-xs leading-relaxed">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1.5">
              <Badge variant="default">기초 수준</Badge>
              <h3 className="pt-1 text-sm font-bold text-slate-900">이차함수 중심 핵심 개념</h3>
              <p className="text-slate-600">
                &lsquo;여름철 기온 변화&rsquo; 또는 &lsquo;표준 포물선 실습 데이터&rsquo;를 선택해 2차 다항회귀를 적용합니다. 도함수(일차식), 꼭짓점에서의 극댓값, 전체 구간 정적분 1회를 손으로 정확히 계산하는 데 집중합니다.
              </p>
            </div>
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-1.5">
              <Badge variant="indigo">기본 수준 (권장)</Badge>
              <h3 className="pt-1 text-sm font-bold text-slate-900">삼차함수 + 미분·적분 전 과정</h3>
              <p className="text-slate-600">
                진로 분야 데이터(독감·AI·수능·스포츠 등)를 2차·3차 함수로 비교한 뒤, 도함수 부호 변화로 증가·감소 구간을 나누고, <strong>관심도 최댓값 시점과 증가 속도 최댓값 시점의 차이</strong>, 전후 두 기간의 정적분을 비교합니다.
              </p>
            </div>
            <div className="rounded-xl border border-teal-200 bg-teal-50/40 p-4 space-y-1.5">
              <Badge variant="teal">심화 수준</Badge>
              <h3 className="pt-1 text-sm font-bold text-slate-900">사차함수 · 수동 모델링 · 두 곡선 넓이</h3>
              <p className="text-slate-600">
                4차 다항함수와 3차 함수의 과적합 여부를 비교하거나 수동 모델링으로 계수 민감도를 탐구합니다. &lsquo;전기차 vs 하이브리드&rsquo; 등 2개 계열 데이터를 이용해 교점을 찾고 구간을 나누어 <strong>두 함수 사이의 넓이</strong>를 분석합니다.
              </p>
            </div>
          </div>
        </section>

        {/* 4. API 없이 수업하는 방법 */}
        <section id="no-api" className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <FileSpreadsheet className="h-5 w-5 text-amber-600" />
            4. 외부 API 키 없이 안전하게 수업하는 방법
          </h2>
          <p className="text-xs leading-relaxed text-slate-700">
            학교 방화벽, API 과금 우려, 또는 30명 이상 동시 접속 시 호출 한도 부담을 없애려면 서버 환경변수에{" "}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono">ENABLE_NAVER_API=false</code>로 배포하세요. 외부 호출이 완전히 차단되어도 아래 3가지 방법으로 실제 수업 전 과정을 100% 진행할 수 있습니다.
          </p>
          <ul className="list-disc space-y-1.5 pl-5 text-xs text-slate-700">
            <li>
              <strong>기본 내장 학습용 가상 데이터 7종:</strong> 의학·AI·환경·체육·교육·공학·검산 실습 주제를 원클릭으로 불러와 즉시 미적분 탐구 진행
            </li>
            <li>
              <strong>공공데이터 CSV / XLSX 업로드:</strong> 기상청 기상자료개방포털(일별 기온·강수량), 빅카인즈(기간별 뉴스 건수 통계 CSV/XLSX), KOSIS·공공데이터포털 자료를 학생이 내려받아 직접 업로드
            </li>
            <li>
              <strong>엑셀 / 구글 스프레드시트 붙여넣기:</strong> 교사가 학급용 구글 시트에 날짜·수치 데이터를 미리 준비해 두고, 학생이 Ctrl+C / Ctrl+V만으로 MDLAB에 붙여넣어 분석
            </li>
          </ul>
        </section>

        {/* 5. 평가 루브릭 */}
        <section id="rubric" className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <CheckSquare className="h-5 w-5 text-indigo-600" />
            5. 미적분Ⅰ 탐구보고서 평가 루브릭 (예시)
          </h2>
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 text-slate-800">
                <tr>
                  <th className="w-28 px-3 py-2.5">평가 영역</th>
                  <th className="px-3 py-2.5">탁월 (A)</th>
                  <th className="px-3 py-2.5">우수 (B)</th>
                  <th className="px-3 py-2.5">보통 (C)</th>
                  <th className="px-3 py-2.5">노력 요함 (D)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                <tr>
                  <td className="px-3 py-2.5 font-bold">주제 선정 및 데이터 이해</td>
                  <td className="px-3 py-2.5">진로 연계성이 뚜렷하며 데이터 출처·단위·상대지수 특성을 정확히 명시함</td>
                  <td className="px-3 py-2.5">적절한 시계열 데이터를 수집하고 출처와 분석 구간을 명확히 기록함</td>
                  <td className="px-3 py-2.5">데이터를 수집했으나 단위나 상대지표의 의미를 일부 부정확하게 서술함</td>
                  <td className="px-3 py-2.5">데이터 출처·구간이 누락되거나 주제와 무관한 자료를 사용함</td>
                </tr>
                <tr>
                  <td className="px-3 py-2.5 font-bold">다항함수 모델링 타당성</td>
                  <td className="px-3 py-2.5">복수 차수를 비교하고 과적합·음수 예측 등을 고려해 선택 근거를 논리적으로 제시함</td>
                  <td className="px-3 py-2.5">적합한 차수를 고르고 그래프 모양과 R²/RMSE를 근거로 설명함</td>
                  <td className="px-3 py-2.5">함수를 선택했으나 단순히 R²가 크다는 이유만으로 선택함</td>
                  <td className="px-3 py-2.5">모델 선택 이유가 없거나 데이터 추세와 현저히 어긋남</td>
                </tr>
                <tr>
                  <td className="px-3 py-2.5 font-bold">미분 탐구 및 계산 정확성</td>
                  <td className="px-3 py-2.5">도함수·증감·극값·끝점을 정확히 계산하고 최댓값 시점과 최대 증가율 시점을 구분해 해석함</td>
                  <td className="px-3 py-2.5">도함수와 극값을 정확히 계산하고 증가·감소 구간을 현상과 연결함</td>
                  <td className="px-3 py-2.5">미분 계산은 대체로 맞으나 변화율의 단위나 끝점 고려가 미흡함</td>
                  <td className="px-3 py-2.5">도함수 계산에 중대한 오류가 있거나 해석이 누락됨</td>
                </tr>
                <tr>
                  <td className="px-3 py-2.5 font-bold">정적분 탐구 및 누적 해석</td>
                  <td className="px-3 py-2.5">정적분 풀이 과정이 정확하며 부호·넓이·평균값 또는 두 곡선 비교를 현상과 타당하게 연결함</td>
                  <td className="px-3 py-2.5">정적분 계산이 정확하고 구간 누적량의 의미를 올바른 단위로 해석함</td>
                  <td className="px-3 py-2.5">정적분값은 구했으나 검색 관심도 적분을 실제 검색 횟수로 오해함</td>
                  <td className="px-3 py-2.5">정적분 계산 과정이 없거나 잘못된 구간·공식을 적용함</td>
                </tr>
                <tr>
                  <td className="px-3 py-2.5 font-bold">모델 한계 및 비판적 성찰</td>
                  <td className="px-3 py-2.5">외삽 한계, 잔차 원인, 상관관계와 인과관계 구분까지 깊이 있게 성찰함</td>
                  <td className="px-3 py-2.5">다항함수 모델의 한계와 실제 사건의 배경을 1가지 이상 구체적으로 서술함</td>
                  <td className="px-3 py-2.5">모델의 한계를 일반적 문장 수준으로 간략히 언급함</td>
                  <td className="px-3 py-2.5">한계 성찰 없이 수학적 근사를 절대적 사실로 단정함</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* 6. 완성된 예시 탐구보고서 */}
        <section id="example-report" className="rounded-2xl border border-indigo-200 bg-white p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <Badge variant="teal">완성 예시 탐구보고서</Badge>
              <h2 className="mt-1.5 text-lg font-bold text-slate-900">
                6. [예시] 표준 포물선 관심도 모델의 미분·정적분 탐구
              </h2>
            </div>
            <Badge variant="amber">학습용 가상 데이터 기반 예시</Badge>
          </div>

          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-5 text-xs leading-relaxed text-slate-700">
            <div>
              <strong className="text-slate-900">1. 탐구 동기 및 진로 연계성 (의학·보건 희망 학생 예시):</strong>
              <p className="mt-0.5">
                감염병 유행 초기에 대중의 검색 관심도가 얼마나 빠르게 증가하는지 수학적으로 파악하면 보건 홍보와 예방접종 안내 시기를 정하는 데 도움이 될 것이라 생각하여, 6일간의 유행 정점기 가상 관심도 데이터를 미적분Ⅰ 개념으로 분석해 보았다.
              </p>
            </div>
            <div>
              <strong className="text-slate-900">2. 데이터 출처 및 근사 다항함수:</strong>
              <p className="mt-0.5">
                MDLAB 학습용 가상 데이터(표준 포물선 모델, 2026-05-01 ~ 2026-05-07, 경과 시간 <MathFormula latex="0 \le x \le 6" />일)를 이차함수로 근사한 결과 다음과 같은 식을 얻었다.
              </p>
              <div className="my-2 rounded-lg bg-white p-2.5 text-center">
                <MathFormula latex="f(x) = -3x^2 + 18x + 3 = -3(x - 3)^2 + 30 \quad (0 \le x \le 6)" display />
              </div>
            </div>
            <div>
              <strong className="text-slate-900">3. 미분 분석 및 계산 과정:</strong>
              <ul className="mt-1 list-disc space-y-1 pl-4">
                <li>
                  도함수: <MathFormula latex="f'(x) = -6x + 18 = -6(x - 3)" />
                </li>
                <li>
                  증가·감소 및 극값: <MathFormula latex="0 \le x < 3" />에서 <MathFormula latex="f'(x) > 0" />(증가), <MathFormula latex="3 < x \le 6" />에서 <MathFormula latex="f'(x) < 0" />(감소)이므로 <MathFormula latex="x = 3" />일 때 극댓값이자 최댓값 <MathFormula latex="f(3) = 30" />을 갖는다. 양 끝점 값은 <MathFormula latex="f(0)=3, f(6)=3" />이다.
                </li>
                <li>
                  <strong>최댓값 시점 vs 증가 속도 최댓값 시점:</strong> 관심도 자체는 <MathFormula latex="x=3" />일에 최대(30)이지만, 증가 속도 <MathFormula latex="f'(x) = -6x + 18" />은 기울기가 음수인 일차함수이므로 닫힌구간 <MathFormula latex="[0, 6]" />의 왼쪽 끝점 <MathFormula latex="x = 0" />일 때 최댓값 <MathFormula latex="f'(0) = 18" />(지수/일)을 갖는다. 즉, 유행 초기에 관심도가 가장 가파르게 치솟다가 정점에 가까워질수록 증가세가 둔화된다.
                </li>
              </ul>
            </div>
            <div>
              <strong className="text-slate-900">4. 정적분 분석 및 계산 과정:</strong>
              <p className="mt-0.5">
                부정적분 <MathFormula latex="F(x) = -x^3 + 9x^2 + 3x" />를 이용하면 전체 구간의 정적분값은 다음과 같다.
              </p>
              <div className="my-2 rounded-lg bg-white p-2.5 text-center">
                <MathFormula latex="\int_0^6 (-3x^2 + 18x + 3)\,dx = \left[-x^3 + 9x^2 + 3x\right]_0^6 = (-216 + 324 + 18) - 0 = 126" display />
              </div>
              <p>
                구간 길이가 6일이므로 평균 관심도 지수는 <MathFormula latex="126 / 6 = 21" />이다. 이 값은 실제 검색 횟수의 총합이 아니라 6일간 관심도가 축적된 상대 지표이며, 이 표준 포물선에서는 양 끝점을 포함한 7개 점의 합계(126)와 우연히 같지만, 일반적으로 구간 양 끝점을 중복 포함하거나 시간 간격이 1이 아닌 실제 데이터에서는 이산 합계와 연속 정적분값에 차이가 발생한다.
              </p>
            </div>
            <div>
              <strong className="text-slate-900">5. 수학적 모델의 한계 및 결론:</strong>
              <p className="mt-0.5">
                이차함수는 <MathFormula latex="x > 6.16" /> 이후 음수를 예측하므로 분석 구간 밖으로 외삽할 수 없다. 또한 검색 관심도 상승이 실제 감염자 수 증가의 직접 원인이라고 단정할 수 없으며, 뉴스 보도나 계절 요인을 함께 검토해야 함을 알게 되었다.
              </p>
            </div>
          </div>
        </section>

        {/* 7. 교사용 정답 및 해설 예시 (학생 기본 탐구 흐름과 분리) */}
        <section
          id="teacher-answers"
          className="rounded-2xl border border-amber-300 bg-amber-50/60 p-6 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
              <div>
                <h2 className="text-base font-bold text-amber-950">
                  7. 교사용 정답 및 해설 예시 (학생 탐구 흐름과 분리됨)
                </h2>
                <p className="text-xs text-amber-900">
                  학생이 스스로 계산하는 기본 워크스페이스에는 정답이 자동 노출되지 않습니다. 수업 중 교사가 검산·피드백할 때만 아래 버튼을 눌러 확인하세요.
                </p>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowAnswerKey((v) => !v)}
            >
              {showAnswerKey ? (
                <>
                  <EyeOff className="h-4 w-4" />
                  교사용 해설 숨기기
                </>
              ) : (
                <>
                  <Eye className="h-4 w-4" />
                  교사용 해설 펼치기
                </>
              )}
            </Button>
          </div>

          {showAnswerKey && (
            <div className="space-y-4 rounded-xl border border-amber-200 bg-white p-5 text-xs leading-relaxed text-slate-700">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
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
              <div className="border-t border-slate-100 pt-3">
                <h3 className="text-sm font-bold text-slate-900">
                  B. 지도 시 자주 발생하는 학생 오개념 체크리스트
                </h3>
                <ul className="mt-1.5 list-disc space-y-1 pl-5">
                  <li>
                    <strong>오개념 1:</strong> &ldquo;관심도가 최대인 날에 관심도가 가장 빠르게 증가한다.&rdquo; → 최대 시점(극대)에서는 순간변화율이 <strong>0</strong>임을 접선 슬라이더(탐구 B)로 직관적으로 보여주세요.
                  </li>
                  <li>
                    <strong>오개념 2:</strong> &ldquo;R²가 가장 큰 4차 함수가 무조건 정답이다.&rdquo; → 4차 함수 양 끝의 급격한 휘어짐과 음수 예측 경고를 비교시켜 모델 단순성(해석 가능성)의 가치를 토론하세요.
                  </li>
                  <li>
                    <strong>오개념 3:</strong> &ldquo;정적분값 126은 6일 동안 126명이 검색했다는 뜻이다.&rdquo; → 상대 관심도 지수(0~100)의 정의를 다시 확인하고, 두 기간의 &lsquo;상대적 누적량 비교&rsquo;로 표현하도록 안내하세요.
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
