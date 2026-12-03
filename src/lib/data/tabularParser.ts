/**
 * CSV, TSV(엑셀/구글 스프레드시트 붙여넣기), XLSX 시계열 데이터 파서 및 검증기
 *
 * 기능:
 * - 헤더 자동 인식
 * - 날짜 열 및 여러 수치 열 후보 자동 탐지
 * - 날짜 형식 검증 및 행 단위 오류 안내
 * - 누락값 처리 (제외 / 0으로 채우기 / 선형 보간)
 * - 중복 날짜 처리 (평균 / 첫 값 유지 / 마지막 값 유지 / 오류로 표시)
 */

import Papa from "papaparse";
import type { DataSeries, RawTimePoint } from "./types";
import { parseFlexibleDate } from "./timeAxis";

export type MissingValueStrategy = "drop" | "zero" | "interpolate";
export type DuplicateDateStrategy = "average" | "first" | "last" | "error";

export interface RawTablePreview {
  headers: string[];
  hasHeader: boolean;
  /** 헤더 제외 데이터 행 (문자열/원시값 배열) */
  rows: unknown[][];
  detectedDateColumn: number;
  detectedNumericColumns: number[];
  sheetNames?: string[];
  selectedSheet?: string;
}

export interface RowIssue {
  /** 1-based 행 번호 (원본 파일 기준) */
  rowNumber: number;
  columnName?: string;
  kind: "invalid_date" | "invalid_number" | "missing_value" | "duplicate_date";
  rawValue: string;
  message: string;
}

export interface BuildSeriesOptions {
  dateColumnIndex: number;
  valueColumnIndices: number[];
  missingStrategy: MissingValueStrategy;
  duplicateStrategy: DuplicateDateStrategy;
  unit?: string;
  nonNegative?: boolean;
}

export interface BuildSeriesResult {
  ok: boolean;
  series: DataSeries[];
  issues: RowIssue[];
  totalRows: number;
  validRowCount: number;
  droppedRowCount: number;
  duplicateCount: number;
}

/**
 * 문자열 셀을 숫자로 파싱합니다. (쉼표, 공백, % 기호, 구글 트렌드 '<1' 표기 등 처리)
 */
export function parseNumericCell(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }
  const str = String(value).trim();
  if (!str || str === "-" || str.toLowerCase() === "na" || str.toLowerCase() === "null") {
    return null;
  }
  // 구글 트렌드 CSV의 "<1" (1 미만) 표기는 0.5로 변환
  if (/^<\s*1$/.test(str)) {
    return 0.5;
  }
  const cleaned = str.replace(/,/g, "").replace(/%$/, "").trim();
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

/**
 * 2차원 배열(원시 행 데이터)에서 헤더 유무, 날짜 열, 수치 열을 자동 감지합니다.
 */
export function analyzeRawRows(
  rawRows: unknown[][],
  sheetInfo?: { sheetNames?: string[]; selectedSheet?: string }
): RawTablePreview {
  // 완전히 빈 행 제거
  const nonEmptyRows = rawRows.filter((row) =>
    row.some((cell) => cell !== null && cell !== undefined && String(cell).trim() !== "")
  );

  if (nonEmptyRows.length === 0) {
    return {
      headers: [],
      hasHeader: false,
      rows: [],
      detectedDateColumn: 0,
      detectedNumericColumns: [],
      ...sheetInfo,
    };
  }

  const maxCols = Math.max(...nonEmptyRows.map((r) => r.length));
  const normalizedRows = nonEmptyRows.map((r) => {
    const padded = [...r];
    while (padded.length < maxCols) padded.push("");
    return padded;
  });

  // 첫 행이 헤더인지 판별: 첫 행에 날짜나 순수 숫자가 거의 없고, 두 번째 행에는 날짜/숫자가 있는 경우
  const firstRow = normalizedRows[0];
  let hasHeader = false;
  if (normalizedRows.length >= 2) {
    const firstRowDataCount = firstRow.filter(
      (cell) => parseFlexibleDate(cell) !== null || parseNumericCell(cell) !== null
    ).length;
    const secondRowDataCount = normalizedRows[1].filter(
      (cell) => parseFlexibleDate(cell) !== null || parseNumericCell(cell) !== null
    ).length;

    if (firstRowDataCount === 0 || firstRowDataCount < secondRowDataCount) {
      hasHeader = true;
    }
  }

  const headers = hasHeader
    ? firstRow.map((cell, idx) => {
        const label = String(cell ?? "").trim();
        return label || `열 ${idx + 1}`;
      })
    : Array.from({ length: maxCols }, (_, idx) => `열 ${idx + 1}`);

  const dataRows = hasHeader ? normalizedRows.slice(1) : normalizedRows;
  const sampleSize = Math.min(dataRows.length, 30);

  let detectedDateColumn = 0;
  let bestDateScore = -1;
  const detectedNumericColumns: number[] = [];

  for (let col = 0; col < maxCols; col++) {
    let dateHits = 0;
    let numHits = 0;
    for (let r = 0; r < sampleSize; r++) {
      const cell = dataRows[r][col];
      if (parseFlexibleDate(cell) !== null) dateHits++;
      if (parseNumericCell(cell) !== null) numHits++;
    }
    const headerText = headers[col].toLowerCase();
    const dateHeaderBonus =
      /날짜|일자|기간|date|time|day|period|연월/.test(headerText) ? 0.35 : 0;
    const dateScore = (sampleSize > 0 ? dateHits / sampleSize : 0) + dateHeaderBonus;

    // 순수 숫자열(예: 10, 20, 30)은 Excel 날짜 시리얼과 혼동되지 않도록 확인
    const looksLikeDate = dateHits > 0 && dateScore > bestDateScore;
    if (looksLikeDate) {
      bestDateScore = dateScore;
      detectedDateColumn = col;
    }

    if (sampleSize > 0 && numHits / sampleSize >= 0.5) {
      detectedNumericColumns.push(col);
    }
  }

  const numericWithoutDate = detectedNumericColumns.filter(
    (c) => c !== detectedDateColumn
  );

  return {
    headers,
    hasHeader,
    rows: dataRows,
    detectedDateColumn,
    detectedNumericColumns:
      numericWithoutDate.length > 0
        ? numericWithoutDate
        : detectedNumericColumns,
    ...sheetInfo,
  };
}

/**
 * CSV 또는 탭 구분 텍스트(엑셀·구글 시트 붙여넣기, 구글 트렌드 multiTimeline.csv)를 파싱합니다.
 */
export function parseDelimitedText(text: string): RawTablePreview {
  let cleaned = text.replace(/^\uFEFF/, "").trim();
  if (!cleaned) {
    return {
      headers: [],
      hasHeader: false,
      rows: [],
      detectedDateColumn: 0,
      detectedNumericColumns: [],
    };
  }

  // 구글 트렌드 CSV 상단 메타데이터("카테고리: 모든 카테고리" / "Category: All categories") 자동 건너뛰기
  const rawLines = cleaned.split(/\r?\n/);
  if (
    rawLines.length >= 3 &&
    /^(카테고리|Category)\s*:/i.test(rawLines[0].trim())
  ) {
    const rest = rawLines.slice(1).filter((line) => line.trim() !== "");
    cleaned = rest.join("\n");
  }

  const parsed = Papa.parse<string[]>(cleaned, {
    skipEmptyLines: "greedy",
    delimitersToGuess: [",", "\t", ";", "|"],
  });

  return analyzeRawRows(parsed.data ?? []);
}

/**
 * XLSX 파일(File, Blob, ArrayBuffer, Uint8Array)을 파싱합니다.
 * read-excel-file/universal을 동적/표준 임포트로 사용합니다.
 */
export async function parseXlsxInput(
  input: File | Blob | ArrayBuffer | Uint8Array,
  sheetName?: string
): Promise<RawTablePreview> {
  const readXlsxModule = await import("read-excel-file/universal");
  const readXlsxFile = readXlsxModule.default;
  // ArrayBuffer -> Uint8Array로 통일하면 브라우저/Node 환경 모두 안정적
  const normalizedInput =
    input instanceof ArrayBuffer ? new Uint8Array(input) : input;

  const sheets = await readXlsxFile(normalizedInput as never);
  if (!sheets || sheets.length === 0) {
    return {
      headers: [],
      hasHeader: false,
      rows: [],
      detectedDateColumn: 0,
      detectedNumericColumns: [],
      sheetNames: [],
    };
  }

  const sheetNames = sheets.map((s) => s.sheet);
  const chosen =
    (sheetName ? sheets.find((s) => s.sheet === sheetName) : sheets[0]) ??
    sheets[0];

  const rows = chosen.data.map((row) =>
    row.map((cell) => (cell === null || cell === undefined ? "" : cell))
  );

  return analyzeRawRows(rows, {
    sheetNames,
    selectedSheet: chosen.sheet,
  });
}

/**
 * 파싱된 테이블에서 선택한 날짜 열과 수치 열들을 검증·정제하여 DataSeries 배열로 변환합니다.
 */
export function buildSeriesFromTable(
  table: RawTablePreview,
  options: BuildSeriesOptions
): BuildSeriesResult {
  const {
    dateColumnIndex,
    valueColumnIndices,
    missingStrategy,
    duplicateStrategy,
    unit = "값",
    nonNegative = false,
  } = options;

  const issues: RowIssue[] = [];
  const rowOffset = table.hasHeader ? 2 : 1; // 1-based 원본 행 번호

  if (valueColumnIndices.length === 0) {
    return {
      ok: false,
      series: [],
      issues: [
        {
          rowNumber: 1,
          kind: "missing_value",
          rawValue: "",
          message: "분석할 수치 열을 최소 1개 이상 선택해 주세요.",
        },
      ],
      totalRows: table.rows.length,
      validRowCount: 0,
      droppedRowCount: table.rows.length,
      duplicateCount: 0,
    };
  }

  // 먼저 날짜별 원시 레코드 수집
  interface ParsedRow {
    rowNumber: number;
    date: string;
    values: Record<number, number | null>;
  }

  const parsedRows: ParsedRow[] = [];
  let droppedRowCount = 0;

  for (let i = 0; i < table.rows.length; i++) {
    const row = table.rows[i];
    const rowNumber = i + rowOffset;
    const rawDate = row[dateColumnIndex];
    const isoDate = parseFlexibleDate(rawDate);

    if (!isoDate) {
      droppedRowCount++;
      issues.push({
        rowNumber,
        columnName: table.headers[dateColumnIndex],
        kind: "invalid_date",
        rawValue: String(rawDate ?? ""),
        message: `${rowNumber}행: 날짜 형식('${String(rawDate ?? "")}')을 인식할 수 없어 제외되었습니다.`,
      });
      continue;
    }

    const values: Record<number, number | null> = {};
    for (const colIdx of valueColumnIndices) {
      const rawCell = row[colIdx];
      const strCell = String(rawCell ?? "").trim();
      const num = parseNumericCell(rawCell);

      if (strCell === "" || strCell === "-" || strCell.toLowerCase() === "na") {
        values[colIdx] = null;
        issues.push({
          rowNumber,
          columnName: table.headers[colIdx],
          kind: "missing_value",
          rawValue: strCell,
          message: `${rowNumber}행 '${table.headers[colIdx]}': 누락값이 있습니다.`,
        });
      } else if (num === null) {
        values[colIdx] = null;
        issues.push({
          rowNumber,
          columnName: table.headers[colIdx],
          kind: "invalid_number",
          rawValue: strCell,
          message: `${rowNumber}행 '${table.headers[colIdx]}': 숫자('${strCell}')로 변환할 수 없습니다.`,
        });
      } else {
        values[colIdx] = num;
      }
    }

    parsedRows.push({ rowNumber, date: isoDate, values });
  }

  // 날짜 오름차순 정렬
  parsedRows.sort((a, b) => a.date.localeCompare(b.date));

  // 중복 날짜 검사 및 병합
  let duplicateCount = 0;
  let hasFatalDuplicateError = false;
  const dateGroups = new Map<string, ParsedRow[]>();
  for (const r of parsedRows) {
    const existing = dateGroups.get(r.date);
    if (existing) {
      existing.push(r);
      duplicateCount++;
      if (duplicateStrategy === "error") {
        hasFatalDuplicateError = true;
      }
      issues.push({
        rowNumber: r.rowNumber,
        columnName: table.headers[dateColumnIndex],
        kind: "duplicate_date",
        rawValue: r.date,
        message:
          duplicateStrategy === "error"
            ? `${r.rowNumber}행: 중복된 날짜 '${r.date}'가 발견되었습니다.`
            : `${r.rowNumber}행: 중복된 날짜 '${r.date}'가 '${
                duplicateStrategy === "average"
                  ? "평균값"
                  : duplicateStrategy === "first"
                    ? "첫 값"
                    : "마지막 값"
              }' 기준으로 처리되었습니다.`,
      });
    } else {
      dateGroups.set(r.date, [r]);
    }
  }

  if (hasFatalDuplicateError) {
    return {
      ok: false,
      series: [],
      issues,
      totalRows: table.rows.length,
      validRowCount: 0,
      droppedRowCount,
      duplicateCount,
    };
  }

  const uniqueDates = Array.from(dateGroups.keys()).sort();

  const series: DataSeries[] = valueColumnIndices.map((colIdx) => {
    const colName = table.headers[colIdx] || `열 ${colIdx + 1}`;
    const intermediate: Array<{ date: string; value: number | null }> =
      uniqueDates.map((date) => {
        const group = dateGroups.get(date)!;
        const validNums = group
          .map((g) => g.values[colIdx])
          .filter((v): v is number => v !== null);

        if (validNums.length === 0) {
          return { date, value: null };
        }
        if (duplicateStrategy === "first") {
          return { date, value: validNums[0] };
        }
        if (duplicateStrategy === "last") {
          return { date, value: validNums[validNums.length - 1] };
        }
        // average
        const avg = validNums.reduce((a, b) => a + b, 0) / validNums.length;
        return { date, value: Number(avg.toFixed(6)) };
      });

    // 누락값 전략 적용
    const points: RawTimePoint[] = [];
    if (missingStrategy === "drop") {
      for (const item of intermediate) {
        if (item.value !== null) {
          points.push({ date: item.date, value: item.value });
        }
      }
    } else if (missingStrategy === "zero") {
      for (const item of intermediate) {
        points.push({ date: item.date, value: item.value ?? 0 });
      }
    } else {
      // linear interpolation
      for (let i = 0; i < intermediate.length; i++) {
        const cur = intermediate[i];
        if (cur.value !== null) {
          points.push({ date: cur.date, value: cur.value });
          continue;
        }
        // 이전/이후 유효값 탐색
        let prevIdx = i - 1;
        while (prevIdx >= 0 && intermediate[prevIdx].value === null) prevIdx--;
        let nextIdx = i + 1;
        while (nextIdx < intermediate.length && intermediate[nextIdx].value === null) {
          nextIdx++;
        }
        if (prevIdx >= 0 && nextIdx < intermediate.length) {
          const v0 = intermediate[prevIdx].value!;
          const v1 = intermediate[nextIdx].value!;
          const ratio = (i - prevIdx) / (nextIdx - prevIdx);
          points.push({
            date: cur.date,
            value: Number((v0 + (v1 - v0) * ratio).toFixed(6)),
          });
        } else if (prevIdx >= 0) {
          points.push({ date: cur.date, value: intermediate[prevIdx].value! });
        } else if (nextIdx < intermediate.length) {
          points.push({ date: cur.date, value: intermediate[nextIdx].value! });
        }
      }
    }

    return {
      id: `col-${colIdx}`,
      name: colName,
      unit,
      metricKind: "custom",
      nonNegative,
      points,
    };
  });

  const maxSeriesLen = Math.max(0, ...series.map((s) => s.points.length));

  return {
    ok: maxSeriesLen >= 2,
    series,
    issues,
    totalRows: table.rows.length,
    validRowCount: maxSeriesLen,
    droppedRowCount,
    duplicateCount,
  };
}
