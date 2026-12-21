import * as XLSX from "xlsx";

export type ExcelCellValue = string | number | boolean | null | undefined;

export interface ExcelSheetDefinition {
  name: string;
  headers: string[];
  rows: ExcelCellValue[][];
}

export function sanitizeExcelCell(value: ExcelCellValue): string | number | boolean {
  if (value === null || value === undefined) return "";
  if (typeof value === "number" || typeof value === "boolean") return value;
  const text = String(value);
  const first = text.charAt(0);
  if (["=", "+", "-", "@", "\t", "\r"].includes(first)) {
    return `'${text}`;
  }
  return text;
}

function sanitizeSheetName(raw: string, index: number): string {
  const cleaned = raw.replace(/[\\/?*[\]:]/g, " ").trim().slice(0, 31);
  return cleaned || `Sheet${index + 1}`;
}

function computeColWidths(aoa: (string | number | boolean)[][]): { wch: number }[] {
  const colCount = aoa.reduce((max, row) => Math.max(max, row.length), 0);
  const widths: number[] = new Array(colCount).fill(12);

  aoa.forEach((row) => {
    row.forEach((cell, idx) => {
      const len = String(cell ?? "").length;
      if (len + 3 > widths[idx]) {
        widths[idx] = Math.min(len + 3, 48);
      }
    });
  });

  return widths.map((wch) => ({ wch }));
}

/**
 * Generates and downloads a true multi-sheet `.xlsx` Excel workbook via SheetJS (no browser print/CSV fallback).
 */
export function exportMultiSheetExcel(
  fileName: string,
  sheets: ExcelSheetDefinition[]
): void {
  const wb = XLSX.utils.book_new();

  sheets.forEach((sheetDef, index) => {
    const safeRows = sheetDef.rows.map((r) => r.map(sanitizeExcelCell));
    const aoa: (string | number | boolean)[][] = [sheetDef.headers, ...safeRows];
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws["!cols"] = computeColWidths(aoa);
    XLSX.utils.book_append_sheet(wb, ws, sanitizeSheetName(sheetDef.name, index));
  });

  const finalName = fileName.toLowerCase().endsWith(".xlsx")
    ? fileName
    : `${fileName}.xlsx`;
  XLSX.writeFile(wb, finalName);
}

/**
 * Generates and downloads a single-sheet `.xlsx` Excel report.
 */
export function exportSingleSheetExcel(
  fileName: string,
  sheetName: string,
  headers: string[],
  rows: ExcelCellValue[][]
): void {
  exportMultiSheetExcel(fileName, [{ name: sheetName, headers, rows }]);
}

