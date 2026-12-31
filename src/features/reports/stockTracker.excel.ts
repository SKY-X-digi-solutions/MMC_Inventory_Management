import * as XLSX from "xlsx-js-style";
import { sanitizeExcelCell } from "@/shared/utils/excelExport";
import { StockAgingModelRow } from "./reports.schema";
import { StockTrackerReport } from "./stockTracker.service";

type Cell = XLSX.CellObject;

const TRACKER_COLORS = {
  headerNavy: "#1F4E78",
  greenFill: "#B6D7A8",
  greyCell: "#D9D9D9",
  blueTotal: "#6D9EEB",
  border: "#94A3B8",
  white: "#FFFFFF",
  black: "#0F172A",
} as const;

const rgb = (hex: string) => hex.replace("#", "").toUpperCase();
const THIN = { style: "thin", color: { rgb: rgb(TRACKER_COLORS.border) } };
const ALL_BORDERS = { top: THIN, bottom: THIN, left: THIN, right: THIN };

function txt(v: string): Cell {
  return { t: "s", v: String(sanitizeExcelCell(v)) };
}

function num(v: number): Cell {
  return { t: "n", v };
}

function fx(f: string, v: number): Cell {
  return { t: "n", f, v };
}

function put(ws: XLSX.WorkSheet, c: number, r: number, cell: Cell): void {
  ws[XLSX.utils.encode_cell({ c, r })] = cell;
}

function styleCell(
  ws: XLSX.WorkSheet,
  c: number,
  r: number,
  opts: {
    fill?: string;
    bold?: boolean;
    color?: string;
    size?: number;
    align?: "left" | "center" | "right";
    border?: boolean;
  }
): void {
  const ref = XLSX.utils.encode_cell({ c, r });
  const cell = (ws[ref] as Cell | undefined) || ({ t: "s", v: "" } as Cell);
  (cell as Cell & { s?: unknown }).s = {
    font: {
      name: "Calibri",
      sz: opts.size || 11,
      bold: Boolean(opts.bold),
      color: { rgb: rgb(opts.color || TRACKER_COLORS.black) },
    },
    alignment: {
      horizontal: opts.align || "center",
      vertical: "center",
      wrapText: true,
    },
    ...(opts.fill ? { fill: { patternType: "solid", fgColor: { rgb: rgb(opts.fill) } } } : {}),
    ...(opts.border === false ? {} : { border: ALL_BORDERS }),
  };
  ws[ref] = cell;
}

function setRange(ws: XLSX.WorkSheet, cols: number, rows: number): void {
  ws["!ref"] = XLSX.utils.encode_range({
    s: { c: 0, r: 0 },
    e: { c: Math.max(0, cols - 1), r: Math.max(0, rows - 1) },
  });
}

function buildDailyUploadSheet(report: StockTrackerReport): XLSX.WorkSheet {
  const ws: XLSX.WorkSheet = {};
  const headers = [
    "RNo",
    "Vehicle Model",
    "Vehicle Color",
    "Chassis No",
    "Engine No",
    "Branch",
    "Master Model",
    "Master Colour",
    "Status",
  ];

  headers.forEach((h, c) => {
    put(ws, c, 0, txt(h));
    styleCell(ws, c, 0, {
      fill: TRACKER_COLORS.headerNavy,
      color: TRACKER_COLORS.white,
      bold: true,
      align: "center",
    });
  });

  report.uploadRows.forEach((row, idx) => {
    const r = idx + 1;
    put(ws, 0, r, num(row.rNo));
    put(ws, 1, r, txt(row.rawModel));
    put(ws, 2, r, txt(row.rawColor));
    put(ws, 3, r, txt(row.chassisNumber));
    put(ws, 4, r, txt(row.engineNumber));
    put(ws, 5, r, txt(row.branchLocation));
    put(ws, 6, r, txt(row.masterModel));
    put(ws, 7, r, txt(row.masterColor));
    put(ws, 8, r, txt(row.status));

    for (let c = 0; c < headers.length; c++) {
      styleCell(ws, c, r, {
        align: c === 0 || c >= 6 ? "center" : "left",
      });
    }
  });

  const totalRows = Math.max(2, report.uploadRows.length + 1);
  setRange(ws, headers.length, totalRows);
  ws["!autofilter"] = {
    ref: XLSX.utils.encode_range({
      s: { c: 0, r: 0 },
      e: { c: headers.length - 1, r: totalRows - 1 },
    }),
  };
  ws["!cols"] = [
    { wch: 7 },
    { wch: 30 },
    { wch: 16 },
    { wch: 22 },
    { wch: 18 },
    { wch: 22 },
    { wch: 28 },
    { wch: 22 },
    { wch: 14 },
  ];
  ws["!rows"] = [{ hpt: 24 }];
  return ws;
}

function buildColorMasterSheet(report: StockTrackerReport): XLSX.WorkSheet {
  const ws: XLSX.WorkSheet = {};
  const locs = report.locations;
  const totalColIdx = 3 + locs.length;
  const firstLocCol = XLSX.utils.encode_col(3);
  const lastLocCol = XLSX.utils.encode_col(Math.max(3, 2 + locs.length));
  const totalRowsCount = report.colorMasterRows.length;
  const firstDataExcelRow = 3;
  const lastDataExcelRow = Math.max(firstDataExcelRow, 2 + totalRowsCount);

  // Header row
  put(ws, 0, 0, txt("TOTAL"));
  styleCell(ws, 0, 0, { bold: true, align: "center" });
  put(ws, 1, 0, txt("Model Name"));
  put(ws, 2, 0, txt("Colour"));
  locs.forEach((loc, idx) => put(ws, 3 + idx, 0, txt(loc)));
  put(ws, totalColIdx, 0, txt("Overall Total"));

  for (let c = 1; c <= totalColIdx; c++) {
    styleCell(ws, c, 0, {
      fill: TRACKER_COLORS.headerNavy,
      color: TRACKER_COLORS.white,
      bold: true,
      align: "center",
    });
  }

  // Row 2: Green TOTAL summary row (matching client reference)
  put(
    ws,
    0,
    1,
    locs.length > 0
      ? fx(`SUM(${firstLocCol}2:${lastLocCol}2)`, report.grandTotal)
      : num(report.grandTotal)
  );
  styleCell(ws, 0, 1, { fill: TRACKER_COLORS.greenFill, bold: true, size: 12, align: "center" });
  styleCell(ws, 1, 1, { fill: TRACKER_COLORS.greenFill });
  styleCell(ws, 2, 1, { fill: TRACKER_COLORS.greenFill });

  locs.forEach((loc, idx) => {
    const colIdx = 3 + idx;
    const colLet = XLSX.utils.encode_col(colIdx);
    const val = report.colorMasterColumnTotals[loc] || 0;
    put(
      ws,
      colIdx,
      1,
      totalRowsCount > 0 ? fx(`SUM(${colLet}${firstDataExcelRow}:${colLet}${lastDataExcelRow})`, val) : num(val)
    );
    styleCell(ws, colIdx, 1, { fill: TRACKER_COLORS.greenFill, bold: true, size: 12, align: "center" });
  });

  put(
    ws,
    totalColIdx,
    1,
    locs.length > 0
      ? fx(`SUM(${firstLocCol}2:${lastLocCol}2)`, report.grandTotal)
      : num(report.grandTotal)
  );
  styleCell(ws, totalColIdx, 1, { fill: TRACKER_COLORS.greenFill, bold: true, size: 12, align: "center" });

  // Data rows & vertical merges on Column B (Model Name)
  const merges: XLSX.Range[] = [];

  report.colorMasterRows.forEach((row, idx) => {
    const r = 2 + idx;
    const excelRow = r + 1;

    put(ws, 0, r, txt(row.masterModel));
    styleCell(ws, 0, r, { align: "left", color: "#475569" });

    if (row.isFirstOfModel) {
      put(ws, 1, r, txt(row.masterModel));
      if (row.modelRowSpan > 1) {
        merges.push({
          s: { c: 1, r },
          e: { c: 1, r: r + row.modelRowSpan - 1 },
        });
      }
    }
    styleCell(ws, 1, r, { align: "center", bold: row.isFirstOfModel });

    put(ws, 2, r, txt(row.color));
    styleCell(ws, 2, r, { align: "left" });

    locs.forEach((loc, locIdx) => {
      const colIdx = 3 + locIdx;
      const colLet = XLSX.utils.encode_col(colIdx);
      const count = row.counts[loc] || 0;
      put(
        ws,
        colIdx,
        r,
        fx(
          `COUNTIFS('Daily Stock Upload'!$G:$G,$A${excelRow},'Daily Stock Upload'!$H:$H,$C${excelRow},'Daily Stock Upload'!$F:$F,${colLet}$1)`,
          count
        )
      );
      styleCell(ws, colIdx, r, {
        align: "center",
        bold: count > 0,
      });
    });

    put(
      ws,
      totalColIdx,
      r,
      locs.length > 0 ? fx(`SUM(${firstLocCol}${excelRow}:${lastLocCol}${excelRow})`, row.rowTotal) : num(row.rowTotal)
    );
    styleCell(ws, totalColIdx, r, { align: "center", bold: true, fill: "#F1F5F9" });
  });

  if (merges.length > 0) ws["!merges"] = merges;
  setRange(ws, totalColIdx + 1, Math.max(3, 2 + totalRowsCount));
  ws["!cols"] = [
    { wch: 28 },
    { wch: 28 },
    { wch: 24 },
    ...locs.map((loc) => ({ wch: Math.max(loc.length + 3, 14) })),
    { wch: 15 },
  ];
  ws["!rows"] = [{ hpt: 24 }, { hpt: 22 }];
  return ws;
}

function buildModelWiseStockSheet(report: StockTrackerReport): XLSX.WorkSheet {
  const ws: XLSX.WorkSheet = {};
  const locs = report.locations;
  const overallColIdx = 1 + locs.length;
  const firstLocCol = XLSX.utils.encode_col(1);
  const lastLocCol = XLSX.utils.encode_col(Math.max(1, locs.length));
  const overallColLet = XLSX.utils.encode_col(overallColIdx);
  const dataCount = report.modelWiseRows.length;

  // Row 1 headers
  put(ws, 0, 0, txt("Model Name"));
  locs.forEach((loc, idx) => put(ws, 1 + idx, 0, txt(loc)));
  put(ws, overallColIdx, 0, txt("Overall Total"));
  for (let c = 0; c <= overallColIdx; c++) {
    styleCell(ws, c, 0, {
      fill: TRACKER_COLORS.headerNavy,
      color: TRACKER_COLORS.white,
      bold: true,
      align: "center",
    });
  }

  // Model rows
  report.modelWiseRows.forEach((row, idx) => {
    const r = 1 + idx;
    const excelRow = r + 1;

    put(ws, 0, r, txt(row.modelName));
    styleCell(ws, 0, r, {
      fill: TRACKER_COLORS.greenFill,
      bold: true,
      align: "left",
    });

    locs.forEach((loc, locIdx) => {
      const colIdx = 1 + locIdx;
      const colLet = XLSX.utils.encode_col(colIdx);
      const count = row.counts[loc] || 0;
      put(
        ws,
        colIdx,
        r,
        fx(`COUNTIFS('Daily Stock Upload'!$G:$G,$A${excelRow},'Daily Stock Upload'!$F:$F,${colLet}$1)`, count)
      );
      styleCell(ws, colIdx, r, {
        fill: TRACKER_COLORS.greyCell,
        bold: count > 0,
        align: "center",
      });
    });

    put(
      ws,
      overallColIdx,
      r,
      locs.length > 0 ? fx(`SUM(${firstLocCol}${excelRow}:${lastLocCol}${excelRow})`, row.overallTotal) : num(row.overallTotal)
    );
    styleCell(ws, overallColIdx, r, {
      fill: TRACKER_COLORS.blueTotal,
      bold: true,
      align: "center",
    });
  });

  // Grand Total row
  const grandR = 1 + dataCount;
  const lastDataExcelRow = Math.max(2, 1 + dataCount);
  put(ws, 0, grandR, txt("GRAND TOTAL"));
  styleCell(ws, 0, grandR, { fill: TRACKER_COLORS.blueTotal, bold: true, align: "center" });

  locs.forEach((loc, locIdx) => {
    const colIdx = 1 + locIdx;
    const colLet = XLSX.utils.encode_col(colIdx);
    const val = report.grandTotalsByLocation[loc] || 0;
    put(
      ws,
      colIdx,
      grandR,
      dataCount > 0 ? fx(`SUM(${colLet}2:${colLet}${lastDataExcelRow})`, val) : num(val)
    );
    styleCell(ws, colIdx, grandR, { fill: TRACKER_COLORS.blueTotal, bold: true, align: "center" });
  });

  put(
    ws,
    overallColIdx,
    grandR,
    dataCount > 0 ? fx(`SUM(${overallColLet}2:${overallColLet}${lastDataExcelRow})`, report.grandTotal) : num(report.grandTotal)
  );
  styleCell(ws, overallColIdx, grandR, { fill: TRACKER_COLORS.blueTotal, bold: true, align: "center" });

  setRange(ws, overallColIdx + 1, grandR + 1);
  ws["!autofilter"] = {
    ref: XLSX.utils.encode_range({ s: { c: 0, r: 0 }, e: { c: overallColIdx, r: Math.max(1, grandR - 1) } }),
  };
  ws["!cols"] = [
    { wch: 30 },
    ...locs.map((loc) => ({ wch: Math.max(loc.length + 3, 14) })),
    { wch: 15 },
  ];
  ws["!rows"] = [{ hpt: 24 }];
  return ws;
}

function buildAgingSheet(rows: StockAgingModelRow[]): XLSX.WorkSheet {
  const headers = [
    "Branch",
    "Model Code",
    "Model Name",
    "Available",
    "In Transit",
    "With Dealer",
    "Sold",
    "Total",
    "0-6 Months",
    "Upto 1 Year",
    "Above 1 Year",
    "Value 0-6M (INR)",
    "Value 6M-1Y (INR)",
    "Value >1Y (INR)",
    "Stock Value (INR)",
  ];
  const aoa = [
    headers,
    ...rows.map((r) => [
      r.branchName,
      r.modelCode,
      r.modelName,
      r.available,
      r.inTransit,
      r.withDealer,
      r.sold,
      r.totalUnits,
      r.age0to6m,
      r.age6mTo1y,
      r.ageAbove1y,
      r.val0to6m,
      r.val6mTo1y,
      r.valAbove1y,
      r.stockValue,
    ]),
  ];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  headers.forEach((_, c) => {
    styleCell(ws, c, 0, {
      fill: TRACKER_COLORS.headerNavy,
      color: TRACKER_COLORS.white,
      bold: true,
    });
  });
  ws["!cols"] = headers.map((h, i) => ({
    wch: i === 2 ? 30 : i >= 11 ? 18 : Math.max(h.length + 3, 11),
  }));
  return ws;
}

export function downloadStockTrackerWorkbook(params: {
  report: StockTrackerReport;
  agingRows?: StockAgingModelRow[];
  fileName?: string;
}): void {
  const { report, agingRows = [], fileName } = params;
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, buildDailyUploadSheet(report), "Daily Stock Upload");
  XLSX.utils.book_append_sheet(wb, buildColorMasterSheet(report), "Model Colour Master");
  XLSX.utils.book_append_sheet(wb, buildModelWiseStockSheet(report), "Model Wise Stock");
  if (agingRows.length > 0) {
    XLSX.utils.book_append_sheet(wb, buildAgingSheet(agingRows), "Stock & Aging");
  }
  const stamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, fileName || `MMC_Vehicle_Stock_Daily_Tracker_${stamp}.xlsx`);
}
