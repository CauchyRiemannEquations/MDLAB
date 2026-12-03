/**
 * 입력값 및 외부 API 응답(뉴스 제목·설명·링크)에 대한 XSS 방어 유틸리티
 */

const NAMED_ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&apos;": "'",
  "&nbsp;": " ",
  "&middot;": "·",
  "&hellip;": "…",
  "&lsquo;": "‘",
  "&rsquo;": "’",
  "&ldquo;": "“",
  "&rdquo;": "”",
};

/**
 * HTML 태그를 모두 제거하고 주요 HTML 엔티티를 안전한 일반 텍스트로 복원합니다.
 * 반환값은 반드시 React 텍스트 노드로 렌더링하며 dangerouslySetInnerHTML에 넣지 않습니다.
 */
export function stripHtmlToPlainText(raw: string): string {
  if (!raw) return "";
  // script/style 내용 우선 제거
  let text = raw
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, "");

  // 숫자형 엔티티 디코딩 (안전한 제어문자 제외)
  text = text.replace(/&#(\d+);/g, (_, dec) => {
    const code = Number(dec);
    if (!Number.isFinite(code) || code < 32 || code > 0x10ffff) return "";
    return String.fromCodePoint(code);
  });
  text = text.replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
    const code = parseInt(hex, 16);
    if (!Number.isFinite(code) || code < 32 || code > 0x10ffff) return "";
    return String.fromCodePoint(code);
  });

  // 명명된 엔티티 치환
  text = text.replace(/&[a-zA-Z0-9#]+;/g, (entity) => NAMED_ENTITIES[entity] ?? entity);

  // 연속 공백 정리 및 제어문자 제거
  return text.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").replace(/\s+/g, " ").trim();
}

/**
 * URL 프로토콜을 검증하여 http: / https: 외의 위험 스킴(javascript:, data: 등)을 차단합니다.
 */
export function sanitizeExternalUrl(raw: string | undefined | null): string {
  if (!raw) return "";
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return "";
  } catch {
    return "";
  }
}

/**
 * 사용자 입력 텍스트(키워드 등)에서 제어문자 및 과도한 길이를 제한합니다.
 */
export function sanitizeKeywordInput(raw: string, maxLength: number = 60): string {
  return stripHtmlToPlainText(raw).slice(0, maxLength).trim();
}
