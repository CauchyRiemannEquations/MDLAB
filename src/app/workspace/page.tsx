import React, { Suspense } from "react";
import { WorkspaceShell } from "@/components/workspace/WorkspaceShell";

export default function WorkspacePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-600">
          MDLAB 탐구 실험실을 불러오는 중입니다...
        </div>
      }
    >
      <WorkspaceShell />
    </Suspense>
  );
}
