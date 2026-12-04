import * as XLSX from "xlsx";

export interface ParsedSheetResult {
  sheetName: string;
  headers: string[];
  rows: Record<string, string>[];
}

/**
 * Parses .xlsx, .xls, or .csv ArrayBuffer cleanly with trimmed headers and string values.
 */
export function parseSpreadsheetBuffer(buffer: ArrayBuffer): ParsedSheetResult {
  const workbook = XLSX.read(buffer, { type: "array", raw: false });
  if (!workbook.SheetNames.length) {
    throw new Error("The uploaded file contains no worksheets.");
  }

  const preferred =
    workbook.SheetNames.find((s) => s.toLowerCase() === "data") ||
    workbook.SheetNames[0];
  const sheet = workbook.Sheets[preferred];

  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: "",
    raw: false,
  });

  if (matrix.length < 2) {
    throw new Error("The uploaded sheet has no data rows.");
  }

  const rawHeaders = (matrix[0] || []).map((cell) => String(cell ?? "").trim());
  const rows: Record<string, string>[] = [];

  for (let i = 1; i < matrix.length; i++) {
    const rawRow = matrix[i] || [];
    const hasAnyValue = rawRow.some((cell) => String(cell ?? "").trim() !== "");
    if (!hasAnyValue) continue;

    const record: Record<string, string> = {};
    rawHeaders.forEach((hdr, colIdx) => {
      if (hdr) {
        record[hdr] = String(rawRow[colIdx] ?? "").trim();
      }
    });
    rows.push(record);
  }

  return {
    sheetName: preferred,
    headers: rawHeaders.filter(Boolean),
    rows,
  };
}

