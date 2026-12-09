# MDLAB — 데이터 기반 수학적 모델링 실험실

> **실제 시계열 데이터를 다항함수로 모델링하고, 미분과 정적분으로 직접 탐구하는 수학적 모델링 웹 애플리케이션**

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FCauchyRiemannEquations%2FMDLAB&project-name=mdlab&repository-name=MDLAB)

MDLAB은 단순 통계 대시보드나 AI 보고서 자동 생성기가 아니라, 사용자가 관심 있는 분야의 실제 시계열 데이터를 수집하고 다항함수로 근사한 뒤 **도함수·극값·정적분 계산과 현실적 의미 해석을 직접 수행**하여 A4 탐구보고서까지 완성하도록 설계된 수학적 모델링 실험실입니다.

---

## 주요 특징 및 설계 원칙

- **실제 데이터 중심 · 무키 실시간 통계 지원**: API 키 없이 무료로 실시간 조회되는 **World Bank 공식 통계 API**(약 1,460종 한글/영어 자유 검색 + 2개 국가 동시 비교), **Our World in Data (OWID) 공식 공개 API**(전기차·태양광·AI·우주·CO₂·지구 기온 등 수천 종 한글/영어 검색 + 2개 국가/전세계 비교), **CSV·XLSX 파일 업로드**, **엑셀/스프레드시트 붙여넣기**를 모두 지원합니다. (예시 데이터는 사용법 확인용 보조 체험으로 분리)
- **사용자 주도 수학 탐구**: 데이터 수집·시각화·다항회귀는 자동화하되, 평균변화율·순간변화율·도함수 $f'(x)$·극값·정적분 계산과 해석은 직접 수행합니다. 기본 모드에서 정답을 선공개하지 않고 단계별 힌트와 수학적 동치 검증, 데이터 특성별 의미 귀띔을 제공합니다.
- **투명한 수학적 모델링**: 과도한 블랙박스 없이 다항회귀, 잔차, $R^2$·RMSE, 외삽 한계와 부호·단위 해석까지 직관적으로 탐구할 수 있습니다.
- **무회원가입 · 저비용 운영**: 별도 DB 없이 브라우저 `localStorage` 자동 저장과 `.mdlab.json` 파일 백업을 사용하며, 개인정보를 서버에 저장하지 않습니다.

---

## 기술 스택

| 구분 | 기술 |
|---|---|
| 프레임워크 | Next.js 16 (App Router) · React 19 · TypeScript 5 |
| 스타일 / UI | Tailwind CSS v4 · Radix UI 기반 컴포넌트 · Lucide Icons |
| 그래프 시각화 | Apache ECharts 6 (확대/축소, 드래그 구간 선택, 잔차·할선·접선·정적분 음영, PNG 내보내기) |
| 수식 렌더링 | KaTeX |
| 수치·기호 수학 엔진 | 자체 구현 정규화 + Householder QR 다항회귀(0~4차), Rolle의 정리 기반 실근 탐색, 다항식 파서 및 수학적 동치 검증기 |
| 파일 파싱 | PapaParse (CSV/TSV/붙여넣기), `read-excel-file/universal` (XLSX) |
| API 검증·보안 | Zod v4, XSS 태그/URL 정제기, Upstash Redis REST / 메모리 하이브리드 Rate Limiter |
| 테스트 | Vitest 5 (단위 테스트 33건) · Playwright (E2E 및 반응형/인쇄/동시접속 테스트 6건) |
| 배포 | Vercel |

---

## 주요 화면 미리보기

| 미니멀 메인 화면 | 다항함수 모델링 (자동 회귀 & 수동 모드) |
| :---: | :---: |
| ![메인 화면](docs/screenshots/01-home-desktop.png) | ![다항함수 모델링](docs/screenshots/02-modeling-desktop.png) |

| 미분 탐구 실험실 (도함수 동치 검증) | 정적분 탐구 실험실 (음영 및 검산) |
| :---: | :---: |
| ![미분 탐구](docs/screenshots/03-derivative-lab.png) | ![정적분 탐구](docs/screenshots/04-integral-lab.png) |

| A4 탐구보고서 미리보기 및 내보내기 | 모바일 워크스페이스 |
| :---: | :---: |
| ![A4 보고서](docs/screenshots/05-report-a4.png) | ![모바일 워크스페이스](docs/screenshots/07-mobile-workspace.png) |

---

## 빠른 시작 (로컬 실행)

### 1. 설치 및 개발 서버 실행

```bash
npm install
cp .env.example .env.local
npm run dev
```

브라우저에서 `http://localhost:3000`에 접속합니다. 별도의 API 키 없이도 World Bank 무료 실시간 통계 검색과 CSV/XLSX/붙여넣기 업로드의 모든 수학적 모델링·미적분 탐구 기능을 즉시 사용할 수 있습니다.

### 2. 검증 스크립트

```bash
npm run typecheck   # TypeScript 정적 타입 검사
npm run lint        # ESLint 검사
npm run test        # Vitest 단위 테스트 (33개)
npm run build       # Next.js 프로덕션 빌드
npm run test:e2e    # Playwright E2E + 반응형 + 인쇄 + 동시 접속 테스트 (6개)
```

---

## 문서 안내

- [API 키 발급 및 환경변수 설정 안내 (`docs/API_SETUP.md`)](docs/API_SETUP.md)
- [Vercel 배포 가이드 (`docs/VERCEL_DEPLOY.md`)](docs/VERCEL_DEPLOY.md)
- [사용자 안내서 (`docs/STUDENT_GUIDE.md`)](docs/STUDENT_GUIDE.md)

---

## 구현 기능 현황

### 구현 완료 기능
- **핵심 모델링 워크스페이스**
  - 미니멀 메인 화면(새 탐구 시작, 이전 탐구 이어하기, 예시 둘러보기)
  - 8단계 탐구 워크스페이스 및 자유로운 단계 이동
  - CSV/TSV/XLSX 파일 업로드, 엑셀/스프레드시트 붙여넣기, 데이터 미리보기, 오류 행 안내, 누락값/중복 날짜 처리
  - ECharts 시계열 꺾은선/산점도, 확대/축소, 드래그 구간 선택, 원본 데이터 표, PNG 저장, 불규칙 날짜 간격 경과 시간 $x$ 반영
  - 일차·이차·삼차 다항회귀(좌표 정규화 + Householder QR), 잔차 표시, $R^2$·RMSE 직관적 설명, 음수 예측 경고, 외삽 제한, 반올림 식/고정밀 원식 검산 기준 일관화
  - 미분 탐구 실험실(탐구 A 평균변화율·할선, 탐구 B 순간변화율·접선, 탐구 C 도함수 수식 입력·실시간 KaTeX 미리보기·수학적 동치 검증, 탐구 D 최댓값 시점 vs 증가 속도 최댓값 시점·끝점 고려 안내, 규칙 기반 의미 귀띔 + 선택적 Gemini 소크라테스 힌트)
  - 정적분 탐구 실험실(양/음 영역 구분 음영, 슬라이더, 자동 수식 구성, 검산, 풀이·해석 작성, 실제 데이터 합계 비교, 두 기간 누적/평균 비교)
  - A4 탐구보고서 자동 구성, A4 인쇄/PDF, Markdown(`.md`), 일반 텍스트(`.txt`), PNG, CSV(약관 허용 출처), `.mdlab.json` 저장·불러오기
  - 브라우저 `localStorage` 자동 저장 및 새로고침 복구
- **외부 데이터 및 보안**
  - World Bank Open Data API v2 무료 실시간 조회 및 약 1,460종 한글/영문 자동 번역 검색 (`/api/worldbank`, `/api/worldbank/search`)
  - Our World in Data (OWID) 무료 실시간 차트 검색 및 Grapher CSV/메타데이터 파싱 (`/api/owid`, `/api/owid/search`)
  - 선택적 Gemini 소크라테스식 해석 귀띔 API (`/api/ai/status`, `/api/ai/hint`, `GEMINI_API_KEY` 미설정 시 숨김)
  - XLSX 파일 업로드 및 다중 시트 선택 (`read-excel-file/universal`)
  - 서버 전용 키 관리, Zod 파라미터 검증, XSS 태그/URL 정제, Upstash Redis REST + 메모리 폴백 호출 제한
- **심화 기능**
  - 수동 함수 모델링 모드(실시간 계수 슬라이더/입력)
  - 사차함수(심화) 모델링 및 과적합 주의 안내
  - 두 함수 사이의 넓이(Rolle 정리 기반 교점 탐색 및 구간 분할)
  - 규칙 기반 수학적 탐구 질문 추천 엔진(무LLM, 상관관계≠인과관계 안내)
  - 모바일 반응형 레이아웃 및 접근성 개선

### 설계상 제외 사항
- **복잡한 계정/관리 대시보드**: 의도적으로 범위에서 제외하여 무로그인·저비용·개인정보 비저장 원칙을 지켰습니다.

---

## 알려진 제한 사항 및 개선 과제

1. **브라우저 로컬 저장소 한계**: 공용 PC에서 브라우저 캐시를 초기화하면 로컬 데이터가 삭제됩니다. 작업 종료 전 상단 `파일 백업(.mdlab.json)`을 내려받아 보관하는 것을 권장합니다.
2. **차트 스냅샷 영구 저장**: `localStorage` 용량 제한(약 5MB)을 초과하지 않도록 고해상도 PNG 스냅샷은 세션 메모리에만 유지합니다. 페이지를 새로고침한 뒤 인쇄할 경우 2~5단계를 한 번씩 거쳐 그래프를 다시 캡처하면 보고서에 최신 그림이 삽입됩니다.
3. **서버리스 환경 Rate Limit**: Upstash Redis 환경변수가 비어 있을 때는 서버리스 인스턴스별 메모리 제한으로 동작합니다. 다수 동시 접속 규모로 외부 API를 켜는 경우 무료 Upstash Redis REST 연동을 권장합니다.

---

## 향후 개발 로드맵

- **v1.1**: 읽기 전용 데이터 템플릿 URL 공유(CSV URL 불러오기), 보고서 내 수식 PNG/SVG 고해상도 인쇄 최적화
- **v1.2**: 다항식 외 지수·로그·삼각함수 모델링(확장 모델링 모듈), 잔차 플롯 전용 탭
- **v1.3**: 빅카인즈·기상청 CSV 프리셋 원클릭 컬럼 자동 매핑 강화, 오프라인 PWA 지원
