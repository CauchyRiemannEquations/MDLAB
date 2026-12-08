# NAVER API HUB 키 발급 및 환경변수 설정 안내 (2026+ 규격)

MDLAB은 2026년 이후 **네이버 클라우드 플랫폼(NCP) NAVER API HUB** 규격의 인증 헤더와 엔드포인트를 사용합니다. (기존 네이버 개발자센터 `openapi.naver.com` 키는 호환되지 않습니다.)

> **비용 및 승인 원칙:** API 키 발급이나 NCP 구독 없이도 World Bank 무료 공식 통계 검색과 CSV/XLSX 업로드만으로 모든 수학적 모델링·미적분 탐구 기능을 이용할 수 있습니다. 실제 API 연동은 예산과 호출 한도를 확인한 뒤 진행하세요.

---

## 1. 사용하는 공식 API 명세

- **공식 문서**
  - 개요: https://api.ncloud-docs.com/docs/naver-api-hub-overview
  - 검색어 트렌드: https://api.ncloud-docs.com/docs/naver-api-hub-search-trend
  - 뉴스 검색: https://api.ncloud-docs.com/docs/naver-api-hub-search-news
  - 이용 가이드: https://guide.ncloud-docs.com/docs/apihub-use
- **Base URL**: `https://naverapihub.apigw.ntruss.com`
- **엔드포인트**
  - 검색어 트렌드: `POST /search-trend/v1/search`
  - 뉴스 검색: `GET /search/v1/news`
- **인증 헤더 (서버 전용)**
  - `X-NCP-APIGW-API-KEY-ID`
  - `X-NCP-APIGW-API-KEY`

---

## 2. NCP 콘솔에서 키 발급 절차

1. [네이버 클라우드 플랫폼 콘솔](https://console.ncloud.com)에 로그인합니다.
2. **Application Services > NAVER API HUB** 메뉴로 이동해 서비스 이용을 신청합니다.
3. **Application 등록**을 클릭하고 사용할 API로 **Search Trend(검색어 트렌드)** 와 **Search(뉴스 검색)** 를 선택합니다.
4. 등록된 애플리케이션의 **인증 정보**에서 아래 두 값을 확인합니다.
   - Client ID → `NAVER_API_HUB_KEY_ID`
   - Client Secret → `NAVER_API_HUB_KEY`

---

## 3. 환경변수 설정 (`.env.local` 또는 Vercel)

`.env.example`을 복사해 `.env.local`을 생성하고 서버 전용 환경변수를 입력합니다.
**주의: 절대로 `NEXT_PUBLIC_` 접두사를 붙이지 마세요.**

```env
# 외부 네이버 API 사용 여부 (false로 두면 키가 있어도 외부 호출 완전 차단)
ENABLE_NAVER_API=true

# NAVER API HUB 인증 키 (서버 전용)
NAVER_API_HUB_KEY_ID=발급받은_Client_ID
NAVER_API_HUB_KEY=발급받은_Client_Secret
NAVER_API_HUB_BASE_URL=https://naverapihub.apigw.ntruss.com

# 다수 동시 접속용 호출 제한 및 일일 상한
NAVER_RATE_LIMIT_PER_MIN=15
NAVER_DAILY_LIMIT=600
NAVER_NEWS_RATE_LIMIT_PER_MIN=20
NAVER_NEWS_DAILY_LIMIT=1000

# 검색어 트렌드 단기 중복 요청 완화 캐시 TTL (초, 최대 600, 0이면 미사용)
NAVER_TREND_CACHE_TTL_SECONDS=180

# (권장 - Vercel 서버리스 분산 Rate Limit) Upstash Redis REST API
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=
```

---

## 4. 비용 통제 및 운영 보안 수칙

1. **NCP 콘솔 일일 한도 및 알림 설정**: NCP 콘솔의 **NAVER API HUB > Limits / Usage**와 **Billing > 예산 알림**에서 월별/일별 상한을 설정하여 예기치 않은 과금을 원천 차단하세요.
2. **미사용 기간 API 비활성화**: 외부 API가 필요 없는 기간에는 Vercel 환경변수에서 `ENABLE_NAVER_API=false`로 변경하고 재배포하면 외부 API 호출을 즉시 차단할 수 있습니다.
3. **서버리스 분산 호출 제한**: 30명 이상 다수 사용자가 동시에 API를 사용할 경우 Upstash Redis(무료 티어) REST URL/Token을 환경변수에 넣으면 여러 Vercel 서버리스 인스턴스 간 일일 한도와 IP별 분당 한도가 정확히 공유됩니다.
4. **약관 준수**: 검색어 트렌드 API에서 불러온 원시 데이터는 MDLAB UI에서 CSV 재배포 버튼을 자동으로 비활성화하며, 뉴스 검색은 원문 링크 중심으로 제공하고 기사 본문을 수집·저장하지 않습니다.
