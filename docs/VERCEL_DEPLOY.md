# MDLAB Vercel 배포 가이드

MDLAB은 별도의 데이터베이스 서버나 필수 API 키 없이 Next.js App Router만으로 동작하므로 Vercel Hobby(무료) 플랜에서도 즉시 배포할 수 있습니다.

---

## 1. 사전 준비

1. 이 프로젝트 폴더(`MDLAB`)를 GitHub / GitLab / Bitbucket 저장소에 푸시합니다.
2. **주의:** `.env.local` 파일은 `.gitignore`에 포함되어 있어야 하며, 개인 API 키를 절대 Git에 커밋하지 마세요.

---

## 2. Vercel 프로젝트 생성 및 배포

1. [Vercel Dashboard](https://vercel.com/new)에서 저장소를 Import합니다.
2. **Framework Preset**이 `Next.js`로 자동 인식되는지 확인합니다.
3. **Environment Variables**는 **비워 두고 바로 Deploy**해도 World Bank 무료 통계 검색·CSV/엑셀 업로드·미분/적분 탐구·A4 보고서 전 기능이 정상 동작합니다.
   - *(선택)* **Gemini AI 맥락 귀띔**을 켜고 싶을 때만 추가:
     - `GEMINI_API_KEY` = `(Google AI Studio 키)`
     - `ENABLE_GEMINI_HINT` = `true`
   - *(선택)* 분산 호출 제한: `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`
4. **Deploy** 버튼을 클릭합니다.

---

## 3. 배포 후 체크리스트

- `https://<배포도메인>/` 메인 화면 정상 접속 확인
- `https://<배포도메인>/workspace?mode=new` 에서 World Bank 한글 통계 검색(예: `청년 실업`, `합계출산율`) 및 그래프 로딩 확인
- `https://<배포도메인>/workspace?sample=sample-calculus-benchmark` 에서 다항회귀, 도함수 검산(`-6x + 18`), 정적분 검산(`126`), A4 인쇄 미리보기 정상 동작 확인
- PC / 크롬북 / 태블릿 / 스마트폰에서 접속 및 인쇄(PDF 저장) 테스트
