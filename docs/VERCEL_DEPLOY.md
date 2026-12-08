# MDLAB Vercel 배포 가이드

MDLAB은 별도의 데이터베이스 서버 없이 Next.js App Router만으로 동작하므로 Vercel Hobby(무료) 플랜에서도 가볍게 배포해 운영할 수 있습니다.

---

## 1. 사전 준비

1. 이 프로젝트 폴더(`MDLAB`)를 GitHub / GitLab / Bitbucket 저장소에 푸시합니다.
2. **주의:** `.env.local` 파일은 `.gitignore`에 포함되어 있어야 하며, API 키를 절대 Git에 커밋하지 마세요.

---

## 2. Vercel 프로젝트 생성 및 배포

1. [Vercel Dashboard](https://vercel.com/new)에서 저장소를 Import합니다.
2. **Framework Preset**이 `Next.js`로 자동 인식되는지 확인합니다.
3. **Environment Variables** 섹션에 환경변수를 등록합니다.
   - **API 키 없이 바로 운영할 경우(추천 시작점)**:
     - `ENABLE_NAVER_API` = `false`
   - **실제 NAVER API HUB를 연동할 경우**:
     - `ENABLE_NAVER_API` = `true`
     - `NAVER_API_HUB_KEY_ID` = `(발급받은 Client ID)`
     - `NAVER_API_HUB_KEY` = `(발급받은 Client Secret)`
     - `NAVER_DAILY_LIMIT` = `600` (사용 규모에 맞게 조정)
     - (선택) `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`
   - **선택적 Gemini AI 맥락 귀띔을 켤 경우**:
     - `GEMINI_API_KEY` = `(Google AI Studio 키)`
     - `ENABLE_GEMINI_HINT` = `true`
4. **Deploy** 버튼을 클릭합니다.

---

## 3. 배포 후 체크리스트

- `https://<배포도메인>/` 메인 화면 정상 접속 확인
- `https://<배포도메인>/api/naver/status` 응답에서 `enabled` 값이 의도한 대로(`false` 또는 `true`) 표시되는지 확인 (비밀 키는 절대 응답에 포함되지 않음)
- `https://<배포도메인>/workspace?sample=sample-calculus-benchmark` 에서 그래프, 다항회귀, 도함수 검산(`-6x + 18`), 정적분 검산(`126`), A4 인쇄 미리보기 정상 동작 확인
- PC / 크롬북 / 태블릿 / 스마트폰에서 접속 및 인쇄(PDF 저장) 테스트
