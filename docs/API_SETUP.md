# MDLAB 선택적 환경변수 설정 안내

MDLAB의 핵심 기능(**World Bank 무료 실시간 통계 1,460종 한글/영어 검색**, **CSV·XLSX 업로드 및 붙여넣기**, **다항회귀·미분·정적분 검산·규칙 기반 해석 귀띔·A4 보고서**)은 **어떠한 API 키도 필요 없이 100% 무료로 동작**합니다.

아래 설정은 **선택적으로 AI 소크라테스식 맥락 귀띔을 켜고 싶을 때만** 적용하면 됩니다.

---

## 1. 선택적 Gemini AI 맥락 귀띔 (`GEMINI_API_KEY`)

5단계(미분 탐구)·6단계(적분 탐구)의 해석 귀띔 박스에서 **"AI 맥락 귀띔 받기"** 버튼을 활성화하고 싶다면 [Google AI Studio](https://aistudio.google.com)에서 무료 API 키를 발급받아 `.env.local` 또는 Vercel 환경변수에 등록하세요.

```env
GEMINI_API_KEY=발급받은_Gemini_API_키
ENABLE_GEMINI_HINT=true
GEMINI_HINT_MODEL=gemini-3.5-flash-lite
GEMINI_RATE_LIMIT_PER_MIN=6
GEMINI_DAILY_LIMIT=300
```

- **보안·설계 원칙**: 작성자 이름·메모 등 개인정보는 전혀 전송하지 않으며, 정답이나 보고서 문장을 대신 써주지 않고 해석 실마리만 짧게 제공합니다.
- **비용·한도 보호**: 동일 지표·구간 요청은 1시간 동안 서버 메모리에 캐싱되며, 분당/일일 상한(`GEMINI_DAILY_LIMIT`)으로 사용량을 제한합니다.
- **키를 비워 두면**: AI 버튼은 UI에 표시되지 않고, 기본 규칙 기반 해석 귀띔만 깔끔하게 동작합니다.

---

## 2. (선택) 서버리스 분산 호출 제한 — Upstash Redis REST API

다수 사용자가 동시에 AI 힌트 기능을 사용하는 경우 [Upstash](https://upstash.com) 무료 티어의 Redis REST URL/Token을 등록하면 여러 Vercel 서버리스 인스턴스 간 호출 한도가 정확히 공유됩니다.

```env
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=
```
