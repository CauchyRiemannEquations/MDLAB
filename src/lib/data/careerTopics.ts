/**
 * 진로별 추천 탐구 주제 목록 (프롬프트 5장 기준)
 */

export interface CareerTopicCategory {
  id: string;
  field: string;
  keywords: string[];
  sampleQuestion: string;
  description: string;
}

export const CAREER_TOPIC_CATEGORIES: CareerTopicCategory[] = [
  {
    id: "medicine",
    field: "의학·보건",
    keywords: ["독감", "비만", "감염병"],
    sampleQuestion: "유행성 감염병의 검색 관심도가 가장 빠르게 증가한 시점과 정점은 언제인가?",
    description: "질병 유행 곡선, 예방접종 시기, 공중보건 이슈의 확산·감소 추이 탐구",
  },
  {
    id: "cs-ai",
    field: "컴퓨터·AI",
    keywords: ["생성형 AI", "인공지능", "로봇"],
    sampleQuestion: "신기술 발표 직후 관심도의 순간변화율은 어떻게 변하는가?",
    description: "AI 모델 출시, 기술 트렌드 확산 속도와 지속성 분석",
  },
  {
    id: "economics",
    field: "경제·경영",
    keywords: ["금리", "물가", "환율"],
    sampleQuestion: "기준금리 발표 전후 두 기간의 누적 관심도는 어떤 차이가 있는가?",
    description: "거시경제 지표 발표 및 소비 트렌드 변화율 탐구",
  },
  {
    id: "environment",
    field: "환경·에너지",
    keywords: ["폭염", "미세먼지", "전기차"],
    sampleQuestion: "여름철 최고기온 또는 전기차 관심도의 증가·감소 구간은 어떻게 나뉘는가?",
    description: "기후 변화, 계절성 기온 곡선, 친환경 모빌리티 관심도 분석",
  },
  {
    id: "education",
    field: "교육",
    keywords: ["수능", "사교육", "디지털 교과서"],
    sampleQuestion: "시험 전후 기간의 누적 관심도와 평균 관심도는 얼마나 차이가 나는가?",
    description: "학사 일정 및 교육 정책 변화에 따른 관심도 패턴 탐구",
  },
  {
    id: "psychology",
    field: "심리·사회",
    keywords: ["번아웃", "스트레스"],
    sampleQuestion: "학기 중·연말 시기에 번아웃 관련 관심도의 변화 속도가 최대인 시점은?",
    description: "정신건강 및 사회 현상 관심도의 시기별 변동 분석",
  },
  {
    id: "sports",
    field: "체육",
    keywords: ["월드컵", "프로야구"],
    sampleQuestion: "스포츠 대회 개막~결승 구간과 종료 이후 구간의 관심도 면적 비교",
    description: "대형 스포츠 이벤트 전후의 관심도 급등·급감 모델링",
  },
  {
    id: "media",
    field: "미디어·예술",
    keywords: ["영화", "K-POP", "게임"],
    sampleQuestion: "콘텐츠 개봉·발매 이후 관심도가 감소로 전환되는 극대 시점은 언제인가?",
    description: "대중문화 콘텐츠 흥행 주기와 지속 기간의 미적분 분석",
  },
  {
    id: "engineering",
    field: "공학",
    keywords: ["반도체", "자율주행", "배터리"],
    sampleQuestion: "전기차 배터리와 자율주행 관심도 함수 사이의 넓이는 무엇을 뜻하는가?",
    description: "핵심 산업 기술 이슈의 중장기 관심도 추세 비교",
  },
];
