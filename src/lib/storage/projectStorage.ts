/**
 * 브라우저 로컬 저장소 기반 프로젝트 자동 저장·복구 및 JSON 내보내기/불러오기
 *
 * - 학생 이름·학번·성적 등 개인정보를 서버에 전송하거나 저장하지 않습니다.
 * - 새로고침이나 실수로 탭을 닫아도 마지막 탐구 상태를 즉시 복구할 수 있습니다.
 */

import { z } from "zod";
import type { InquiryProject, StepId } from "@/lib/data/types";

const STORAGE_INDEX_KEY = "mdlab_projects_index_v1";
const STORAGE_PROJECT_PREFIX = "mdlab_project_v1_";
const STORAGE_ACTIVE_ID_KEY = "mdlab_active_project_id_v1";

export interface ProjectSummaryMeta {
  id: string;
  title: string;
  careerField: string;
  mainKeyword: string;
  currentStep: StepId;
  updatedAt: string;
  isSample: boolean;
}

export function createEmptyProject(overrides?: Partial<InquiryProject["topic"]>): InquiryProject {
  const now = new Date().toISOString();
  const id = `proj_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

  return {
    id,
    version: 1,
    createdAt: now,
    updatedAt: now,
    currentStep: "collect",
    topic: {
      title: overrides?.title ?? "",
      careerField: overrides?.careerField ?? "의학·보건",
      mainKeyword: overrides?.mainKeyword ?? "",
      relatedKeywords: overrides?.relatedKeywords ?? [],
      motivation: overrides?.motivation ?? "",
      researchQuestions: overrides?.researchQuestions ?? [""],
    },
    dataset: {
      source: null,
      series: [],
      primarySeriesId: null,
      comparisonSeriesId: null,
      newsArticles: [],
      newsSearchQuery: "",
      newsTotalReported: null,
    },
    visualization: {
      chartType: "both",
      timeUnit: "day",
      rangeStartDate: null,
      rangeEndDate: null,
      observationNote: "",
    },
    modeling: {
      degree: 2,
      displayDecimals: 4,
      calculationMode: "rounded",
      manualMode: false,
      manualCoeffs: [0, 0, 0],
      comparisonDegree: 2,
      selectionReason: "",
    },
    derivativeLab: {
      avgRate: {
        x1: 0,
        x2: 1,
        studentAnswer: "",
        verified: null,
        hintLevel: 0,
        interpretation: "",
      },
      instRate: {
        x0: 0,
        studentAnswer: "",
        verified: null,
        hintLevel: 0,
        unitAndMeaning: "",
      },
      derivativeExpr: {
        studentInput: "",
        verified: null,
        hintLevel: 0,
        monotonicityNote: "",
        extremaNote: "",
      },
      maxChangeRate: {
        studentMaxX: "",
        studentMaxXVerified: null,
        studentFastestX: "",
        studentFastestXVerified: null,
        hintLevel: 0,
        distinctionNote: "",
      },
    },
    integralLab: {
      a: 0,
      b: 1,
      studentIntegralAnswer: "",
      verified: null,
      hintLevel: 0,
      calculationProcess: "",
      interpretation: "",
      comparePeriod: {
        enabled: false,
        a2: 0,
        b2: 1,
        comparisonNote: "",
      },
      betweenCurves: {
        enabled: false,
        studentAreaAnswer: "",
        verified: null,
        note: "",
      },
    },
    summary: {
      selectedQuestions: [],
      questionAnswers: {},
      realWorldConnection: "",
      modelLimitations: "",
      conclusion: "",
    },
    report: {
      reportTitle: "",
      authorLabel: "",
      classLabel: "",
      chartSnapshots: {},
    },
  };
}

function isBrowserStorageAvailable(): boolean {
  try {
    if (typeof window === "undefined" || !window.localStorage) return false;
    const probe = "__mdlab_probe__";
    window.localStorage.setItem(probe, "1");
    window.localStorage.removeItem(probe);
    return true;
  } catch {
    return false;
  }
}

export function listSavedProjects(): ProjectSummaryMeta[] {
  if (!isBrowserStorageAvailable()) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_INDEX_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.sort((a, b) =>
      String(b.updatedAt ?? "").localeCompare(String(a.updatedAt ?? ""))
    );
  } catch {
    return [];
  }
}

export function loadProjectById(id: string): InquiryProject | null {
  if (!isBrowserStorageAvailable()) return null;
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PROJECT_PREFIX}${id}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const validated = validateProjectJson(parsed);
    return validated.ok ? validated.project : null;
  } catch {
    return null;
  }
}

export function getActiveProjectId(): string | null {
  if (!isBrowserStorageAvailable()) return null;
  try {
    return window.localStorage.getItem(STORAGE_ACTIVE_ID_KEY);
  } catch {
    return null;
  }
}

export function saveProject(project: InquiryProject): { ok: boolean; error?: string } {
  if (!isBrowserStorageAvailable()) {
    return { ok: false, error: "브라우저 로컬 저장소를 사용할 수 없습니다." };
  }

  try {
    // 차트 이미지 스냅샷은 용량이 크므로 localStorage 저장 시 제외하여 QuotaExceeded 방지
    const toStore: InquiryProject = {
      ...project,
      updatedAt: new Date().toISOString(),
      report: {
        ...project.report,
        chartSnapshots: {},
      },
    };

    window.localStorage.setItem(
      `${STORAGE_PROJECT_PREFIX}${toStore.id}`,
      JSON.stringify(toStore)
    );
    window.localStorage.setItem(STORAGE_ACTIVE_ID_KEY, toStore.id);

    const existingList = listSavedProjects().filter((p) => p.id !== toStore.id);
    const summary: ProjectSummaryMeta = {
      id: toStore.id,
      title:
        toStore.topic.title ||
        toStore.topic.mainKeyword ||
        "제목 없는 탐구 프로젝트",
      careerField: toStore.topic.careerField || "미지정",
      mainKeyword: toStore.topic.mainKeyword || "",
      currentStep: toStore.currentStep,
      updatedAt: toStore.updatedAt,
      isSample: toStore.dataset.source?.isSample ?? false,
    };

    // 최근 20개 프로젝트 메타데이터 유지
    const updatedIndex = [summary, ...existingList].slice(0, 20);
    window.localStorage.setItem(STORAGE_INDEX_KEY, JSON.stringify(updatedIndex));

    return { ok: true };
  } catch {
    return {
      ok: false,
      error:
        "브라우저 저장 공간이 부족합니다. 오래된 프로젝트를 삭제하거나 탐구 파일(.mdlab.json)로 백업해 주세요.",
    };
  }
}

export function deleteSavedProject(id: string): void {
  if (!isBrowserStorageAvailable()) return;
  try {
    window.localStorage.removeItem(`${STORAGE_PROJECT_PREFIX}${id}`);
    const filtered = listSavedProjects().filter((p) => p.id !== id);
    window.localStorage.setItem(STORAGE_INDEX_KEY, JSON.stringify(filtered));
    if (getActiveProjectId() === id) {
      if (filtered.length > 0) {
        window.localStorage.setItem(STORAGE_ACTIVE_ID_KEY, filtered[0].id);
      } else {
        window.localStorage.removeItem(STORAGE_ACTIVE_ID_KEY);
      }
    }
  } catch {
    // ignore storage errors
  }
}

/**
 * 탐구 프로젝트 JSON 파일 유효성 검증 스키마 (불러오기 시 안전성 보장)
 */
const ProjectFileSchema = z.object({
  id: z.string().min(1),
  version: z.number().int().positive(),
  createdAt: z.string(),
  updatedAt: z.string(),
  currentStep: z.enum([
    "topic",
    "collect",
    "visualize",
    "modeling",
    "derivative",
    "integral",
    "summary",
    "report",
  ]),
  topic: z.object({
    title: z.string(),
    careerField: z.string(),
    mainKeyword: z.string(),
    relatedKeywords: z.array(z.string()),
    motivation: z.string(),
    researchQuestions: z.array(z.string()),
  }),
  dataset: z.object({
    source: z.any().nullable(),
    series: z.array(
      z.object({
        id: z.string(),
        name: z.string(),
        unit: z.string(),
        metricKind: z.enum([
          "search_trend_ratio",
          "temperature",
          "count",
          "rate",
          "custom",
        ]),
        nonNegative: z.boolean(),
        keywords: z.array(z.string()).optional(),
        points: z.array(
          z.object({
            date: z.string(),
            value: z.number(),
          })
        ),
      })
    ),
    primarySeriesId: z.string().nullable(),
    comparisonSeriesId: z.string().nullable(),
    newsArticles: z.array(z.any()),
    newsSearchQuery: z.string(),
    newsTotalReported: z.number().nullable(),
  }),
  visualization: z.any(),
  modeling: z.any(),
  derivativeLab: z.any(),
  integralLab: z.any(),
  summary: z.any(),
  report: z.any(),
});

export function validateProjectJson(
  data: unknown
): { ok: true; project: InquiryProject } | { ok: false; error: string } {
  const result = ProjectFileSchema.safeParse(data);
  if (!result.success) {
    return {
      ok: false,
      error: "올바른 MDLAB 탐구 프로젝트 파일(.json) 형식이 아닙니다.",
    };
  }
  const base = createEmptyProject();
  const parsed = result.data as Partial<InquiryProject>;
  const merged: InquiryProject = {
    ...base,
    ...parsed,
    topic: { ...base.topic, ...parsed.topic },
    dataset: { ...base.dataset, ...parsed.dataset },
    visualization: { ...base.visualization, ...parsed.visualization },
    modeling: { ...base.modeling, ...parsed.modeling },
    derivativeLab: {
      avgRate: { ...base.derivativeLab.avgRate, ...parsed.derivativeLab?.avgRate },
      instRate: { ...base.derivativeLab.instRate, ...parsed.derivativeLab?.instRate },
      derivativeExpr: {
        ...base.derivativeLab.derivativeExpr,
        ...parsed.derivativeLab?.derivativeExpr,
      },
      maxChangeRate: {
        ...base.derivativeLab.maxChangeRate,
        ...parsed.derivativeLab?.maxChangeRate,
      },
    },
    integralLab: {
      ...base.integralLab,
      ...parsed.integralLab,
      comparePeriod: {
        ...base.integralLab.comparePeriod,
        ...parsed.integralLab?.comparePeriod,
      },
      betweenCurves: {
        ...base.integralLab.betweenCurves,
        ...parsed.integralLab?.betweenCurves,
      },
    },
    summary: { ...base.summary, ...parsed.summary },
    report: {
      ...base.report,
      ...parsed.report,
      chartSnapshots: {},
    },
  };
  return { ok: true, project: merged };
}

export function exportProjectToJsonString(project: InquiryProject): string {
  const clean: InquiryProject = {
    ...project,
    report: {
      ...project.report,
      chartSnapshots: {},
    },
  };
  return JSON.stringify(clean, null, 2);
}
