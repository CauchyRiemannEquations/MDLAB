"use client";

import React, { useMemo } from "react";
import katex from "katex";
import { cn } from "@/lib/utils";

interface MathFormulaProps {
  latex: string;
  display?: boolean;
  className?: string;
}

/**
 * KaTeX 기반 수식 렌더러
 * (katex.renderToString은 순수 수학 마크업만 생성하며, 입력 latex는 검증된 수식/생성기 출력만 전달합니다)
 */
export function MathFormula({
  latex,
  display = false,
  className,
}: MathFormulaProps) {
  const html = useMemo(() => {
    try {
      return katex.renderToString(latex || "0", {
        displayMode: display,
        throwOnError: false,
        strict: false,
        trust: false,
        maxExpand: 100,
      });
    } catch {
      return "";
    }
  }, [latex, display]);

  if (!html) {
    return (
      <code className={cn("font-mono text-sm text-slate-800", className)}>
        {latex}
      </code>
    );
  }

  return (
    <span
      className={cn(
        display ? "block w-full overflow-x-auto py-1" : "inline-block align-middle",
        className
      )}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
