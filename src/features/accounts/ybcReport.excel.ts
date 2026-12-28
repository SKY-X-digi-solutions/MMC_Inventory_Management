import * as XLSX from "xlsx-js-style";
import { sanitizeExcelCell } from "@/shared/utils/excelExport";
import { YBC_COLORS, YbcReportColumn, ybcAmountText, ybcFill } from "./ybcReport.colors";
import { YbcDealerStatement, YbcMasterReport, YbcReportRow } from "./ybcReport.schema";

type Cell = XLSX.CellObject;
const AMOUNT_FMT = "+#,##0;-#,##0;0";
const DATE_FMT = "dd-mm-yyyy";

function shortDate(iso: string): string {
  return iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(2, 4)}` : "";
}

function excelSerial(iso: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || "");
  if (!m) return null;
  return (Date.UTC(+m[1], +m[2] - 1, +m[3]) - Date.UTC(1899, 11, 30)) / 86400000;
}

function txt(v: string): Cell {
  return { t: "s", v: String(sanitizeExcelCell(v)) };
}
function num(v: number | null | undefined, z?: string): Cell | undefined {
  if (v === null || v === undefined) return undefined;
  return z ? { t: "n", v, z } : { t: "n", v };
}
function fx(f: string, v: number, z?: string): Cell {
  return z ? { t: "n", f, v, z } : { t: "n", f, v };
}

function put(ws: XLSX.WorkSheet, col: number, row: number, cell: Cell | undefined) {
  if (!cell) return;
  ws[XLSX.utils.encode_cell({ c: col, r: row })] = cell;
}

function uniqueSheetName(raw: string, used: Set<string>): string {
  const base = raw.replace(/[\\/?*[\]:]/g, " ").trim().slice(0, 28) || "DEALER";
  let name = base;
  let i = 2;
  while (used.has(name.toUpperCase())) name = `${base.slice(0, 26)}-${i++}`;
  used.add(name.toUpperCase());
  return name;
}

const REPORT_HEADERS: [number, string][] = [
  [0, "S.NO"], [1, "DEALERS"], [2, "AMOUNT"],
  [4, "LOC"], [5, "OPEN STO"], [6, "PUR"], [7, "TRA"], [8, "RET"], [9, "SALE"], [10, "STOCK"],
  [12, "LOC"], [13, "OPE PEN"], [14, "SALE"], [15, "REG DONE"], [16, "CLOS"],
  [18, "LOC"], [19, "PUR"], [20, "SAL"], [21, "TRA"], [22, "RET"], [23, "REG DON"],
];

/** Sheet column index -> REPORT column (gap columns 3, 11, 17 are left unstyled, like the client sheet). */
const SHEET_COLS: Record<number, YbcReportColumn> = {
  0: "sno", 1: "dealer", 2: "amount",
  4: "loc", 5: "open", 6: "pur", 7: "tra", 8: "ret", 9: "sale", 10: "stock",
  12: "loc", 13: "regOpen", 14: "regSale", 15: "regDone", 16: "regClos",
  18: "loc", 19: "tPur", 20: "tSal", 21: "tTra", 22: "tRet", 23: "tReg",
};

const FONT = "Times New Roman";
const rgb = (hex: string) => hex.replace("#", "").toUpperCase();
const THIN = { style: "thin", color: { rgb: rgb(YBC_COLORS.border) } };
const ALL_BORDERS = { top: THIN, bottom: THIN, left: THIN, right: THIN };

function styleCell(
  ws: XLSX.WorkSheet,
  c: number,
  r: number,
  opts: { fill?: string; bold?: boolean; size?: number; color?: string; underline?: boolean; align?: "left" | "center" | "right"; border?: boolean; wrap?: boolean }
) {
  const ref = XLSX.utils.encode_cell({ c, r });
  const cell = (ws[ref] as Cell | undefined) || ({ t: "s", v: "" } as Cell);
  (cell as Cell & { s?: unknown }).s = {
    font: { name: FONT, sz: opts.size || 11, bold: Boolean(opts.bold), underline: Boolean(opts.underline), color: { rgb: rgb(opts.color || "#000000") } },
    alignment: { horizontal: opts.align || "center", vertical: "center", wrapText: opts.wrap !== false },
    ...(opts.fill ? { fill: { patternType: "solid", fgColor: { rgb: rgb(opts.fill) } } } : {}),
    ...(opts.border === false ? {} : { border: ALL_BORDERS }),
  };
  ws[ref] = cell;
}

/** Applies the client sheet colours: green / orange AMOUNT, cream / pink / green stock & registration columns. */
function applyReportStyles(ws: XLSX.WorkSheet, report: YbcMasterReport, totalR: number) {
  styleCell(ws, 0, 0, { bold: true, size: 18, border: false });
  styleCell(ws, 4, 0, { bold: true, size: 11, border: false });
  styleCell(ws, 18, 0, { bold: true, size: 18, border: false, align: "right" });
  [[0, 2], [4, 10], [12, 16], [18, 23]].forEach(([s, e]) => {
    for (let c = s; c <= e; c++) styleCell(ws, c, 1, { bold: true, size: 13 });
  });

  Object.entries(SHEET_COLS).forEach(([key, col]) => {
    const c = Number(key);
    styleCell(ws, c, 2, {
      bold: true,
      fill: col === "amount" ? YBC_COLORS.green : ybcFill(col),
      color: col === "sno" ? YBC_COLORS.link : undefined,
      underline: col === "sno",
    });
    report.rows.forEach((row, i) => {
      const isDealerName = col === "dealer" && row.kind === "DEALER";
      styleCell(ws, c, 3 + i, {
        fill: ybcFill(col, row.amount),
        bold: col === "sno" || col === "dealer" || col === "amount",
        color: isDealerName ? YBC_COLORS.link : col === "amount" ? ybcAmountText(row.amount) : undefined,
        underline: isDealerName,
        align: col === "sno" || col === "dealer" || col === "amount" || col === "loc" ? "center" : "right",
      });
    });
    styleCell(ws, c, totalR, {
      fill: ybcFill(col, report.totals.amount),
      bold: true,
      color: col === "amount" ? ybcAmountText(report.totals.amount) : undefined,
      align: col === "dealer" || col === "amount" || col === "loc" ? "center" : "right",
    });
  });
}

function writeReportRow(ws: XLSX.WorkSheet, r: number, row: YbcReportRow) {
  const s = row.stock;
  const x = r + 1; // 1-based Excel row
  put(ws, 0, r, num(row.sNo));
  put(ws, 1, r, txt(row.name));
  put(ws, 2, r, num(row.amount, AMOUNT_FMT));
  put(ws, 4, r, txt(row.loc));
  put(ws, 5, r, num(s.open));
  put(ws, 6, r, num(s.pur));
  put(ws, 7, r, num(s.tra));
  put(ws, 8, r, num(s.ret));
  put(ws, 9, r, num(s.sale));
  const footed = s.open + s.pur + (s.tra || 0) - (s.ret || 0) - s.sale === s.stock;
  put(ws, 10, r, !row.isHub && footed ? fx(`F${x}+G${x}+H${x}-I${x}-J${x}`, s.stock) : num(s.stock));
  const g = row.registration;
  put(ws, 12, r, txt(row.loc));
  put(ws, 13, r, num(g.openPending));
  put(ws, 14, r, num(g.sale));
  put(ws, 15, r, num(g.regDone));
  put(ws, 16, r, fx(`N${x}+O${x}-P${x}`, g.closing));
  const t = row.today;
  put(ws, 18, r, txt(row.loc));
  put(ws, 19, r, num(t.pur));
  put(ws, 20, r, num(t.sale));
  put(ws, 21, r, num(t.tra));
  put(ws, 22, r, num(t.ret));
  put(ws, 23, r, num(t.regDone));
}

export function buildYbcReportSheet(report: YbcMasterReport): XLSX.WorkSheet {
  const ws: XLSX.WorkSheet = {};
  const { fromDate, asOfDate } = report.period;
  put(ws, 0, 0, txt("MARUTHI MOTORS YBC ACCOUNT"));
  put(ws, 4, 0, txt(`PERIOD: ${shortDate(fromDate)} TO ${shortDate(asOfDate)}`));
  put(ws, 18, 0, txt(shortDate(asOfDate)));
  put(ws, 0, 1, txt("BALANCE"));
  put(ws, 4, 1, txt("STOCK & SALES"));
  put(ws, 12, 1, txt("REGISTRATION"));
  put(ws, 18, 1, txt("TODAY"));
  REPORT_HEADERS.forEach(([c, h]) => put(ws, c, 2, txt(h)));

  report.rows.forEach((row, i) => writeReportRow(ws, 3 + i, row));

  const totalR = 3 + report.rows.length;
  const first = 4;
  const last = totalR;
  const t = report.totals;
  const sum = (col: string, v: number, z?: string): Cell =>
    report.rows.length > 0 ? fx(`SUM(${col}${first}:${col}${last})`, v, z) : (num(v, z) as Cell);
  put(ws, 1, totalR, txt("TOTAL"));
  put(ws, 2, totalR, sum("C", t.amount, AMOUNT_FMT));
  put(ws, 4, totalR, txt("TOTAL"));
  put(ws, 5, totalR, sum("F", t.stock.open));
  put(ws, 6, totalR, sum("G", t.stock.pur));
  put(ws, 7, totalR, sum("H", t.stock.tra));
  put(ws, 8, totalR, sum("I", t.stock.ret));
  put(ws, 9, totalR, sum("J", t.stock.sale));
  put(ws, 10, totalR, sum("K", t.stock.stock));
  put(ws, 12, totalR, txt("TOTAL"));
  put(ws, 13, totalR, sum("N", t.registration.openPending));
  put(ws, 14, totalR, sum("O", t.registration.sale));
  put(ws, 15, totalR, sum("P", t.registration.regDone));
  put(ws, 16, totalR, sum("Q", t.registration.closing));
  put(ws, 18, totalR, txt("TOTAL"));
  put(ws, 19, totalR, sum("T", t.today.pur));
  put(ws, 20, totalR, sum("U", t.today.sale));
  put(ws, 21, totalR, sum("V", t.today.tra));
  put(ws, 22, totalR, sum("W", t.today.ret));
  put(ws, 23, totalR, sum("X", t.today.regDone));

  ws["!ref"] = XLSX.utils.encode_range({ s: { c: 0, r: 0 }, e: { c: 23, r: totalR } });
  applyReportStyles(ws, report, totalR);
  ws["!merges"] = [
    { s: { c: 0, r: 0 }, e: { c: 2, r: 0 } },
    { s: { c: 0, r: 1 }, e: { c: 2, r: 1 } },
    { s: { c: 4, r: 1 }, e: { c: 10, r: 1 } },
    { s: { c: 12, r: 1 }, e: { c: 16, r: 1 } },
    { s: { c: 18, r: 1 }, e: { c: 23, r: 1 } },
  ];
  const nameW = Math.min(40, Math.max(14, ...report.rows.map((r) => r.name.length + 2)));
  const locW = Math.min(18, Math.max(8, ...report.rows.map((r) => r.loc.length + 2)));
  ws["!cols"] = [
    { wch: 6 }, { wch: nameW }, { wch: 13 }, { wch: 2 },
    { wch: locW }, ...Array(6).fill({ wch: 9 }), { wch: 2 },
    { wch: locW }, ...Array(4).fill({ wch: 9 }), { wch: 2 },
    { wch: locW }, ...Array(5).fill({ wch: 8 }),
  ];
  return ws;
}

/**
 * Dealer ledger sheet in the client sub-dealer format (e.g. "MUTHU AUTO AGENCY - AMBUR"):
 * row 1 title (B1:F1), row 2 gold header DATE | PARTICULAR | Chassis | BILL NO | DEBIT | CREDIT | BALANCE,
 * entries from row 3 (opening balance first), running BALANCE formula, header frozen.
 */
export function buildDealerLedgerSheet(st: YbcDealerStatement): XLSX.WorkSheet {
  const ws: XLSX.WorkSheet = {};
  put(ws, 1, 0, txt(st.title));
  LEDGER_HEADERS.forEach((h, c) => put(ws, c, 1, txt(h)));

  const FIRST = 2; // 0-based row index of the opening balance row (Excel row 3)
  st.rows.forEach((row, i) => {
    const r = FIRST + i;
    const x = r + 1;
    const serial = excelSerial(row.date);
    put(ws, 0, r, serial !== null ? { t: "n", v: serial, z: LEDGER_DATE_FMT } : undefined);
    put(ws, 1, r, txt(row.particular));
    if (row.modelCode) put(ws, 2, r, txt(row.modelCode));
    if (row.billNo) put(ws, 3, r, txt(row.billNo));
    if (row.debit) put(ws, 4, r, num(row.debit, "0"));
    if (row.credit) put(ws, 5, r, num(row.credit, "0"));
    put(ws, 6, r, fx(i === 0 ? `E${x}-F${x}` : `G${x - 1}+E${x}-F${x}`, row.balance, "0"));
  });

  const lastR = FIRST + st.rows.length - 1;
  ws["!ref"] = XLSX.utils.encode_range({ s: { c: 0, r: 0 }, e: { c: 6, r: Math.max(lastR, 1) } });
  applyLedgerStyles(ws, FIRST, lastR);
  ws["!merges"] = [{ s: { c: 1, r: 0 }, e: { c: 5, r: 0 } }];
  ws["!cols"] = [{ wch: 12.63 }, { wch: 67.38 }, { wch: 20.13 }, { wch: 15.25 }, { wch: 12.63 }, { wch: 12.63 }, { wch: 13 }];
  ws["!rows"] = [{ hpt: 20.25 }, { hpt: 18.75 }];
  (ws as XLSX.WorkSheet & { "!views"?: unknown })["!views"] = [{ state: "frozen", ySplit: 2, topLeftCell: "A3" }];
  return ws;
}

const LEDGER_HEADERS = ["DATE", "PARTICULAR", "Chassis", "BILL NO", "DEBIT", "CREDIT", "BALANCE"];
const LEDGER_DATE_FMT = "d-mmm-yyyy";

/** Client ledger look: Times New Roman 10, thin black grid, gold header, bold 12 BALANCE. */
function applyLedgerStyles(ws: XLSX.WorkSheet, first: number, last: number) {
  for (let c = 1; c <= 5; c++) styleCell(ws, c, 0, { bold: true, size: 16 });
  LEDGER_HEADERS.forEach((_, c) =>
    styleCell(ws, c, 1, {
      bold: true,
      size: c === 6 ? 12 : 10,
      fill: YBC_COLORS.ledgerHeader,
      align: c === 0 ? "right" : "center",
    })
  );
  for (let r = first; r <= last; r++) {
    for (let c = 0; c <= 6; c++) {
      styleCell(ws, c, r, {
        bold: c === 6,
        size: c === 6 ? 12 : 10,
        align: c === 1 || c === 2 ? "left" : c === 3 ? "center" : "right",
        wrap: false,
      });
    }
  }
}

function stamp(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Full client workbook: REPORT sheet + one ledger sheet per dealer. */
export function downloadYbcAccountWorkbook(report: YbcMasterReport, statements: YbcDealerStatement[]): void {
  const wb = XLSX.utils.book_new();
  const used = new Set<string>(["REPORT"]);
  XLSX.utils.book_append_sheet(wb, buildYbcReportSheet(report), "REPORT");
  statements.forEach((st) => {
    XLSX.utils.book_append_sheet(wb, buildDealerLedgerSheet(st), uniqueSheetName(st.dealerCode || st.dealerName, used));
  });
  XLSX.writeFile(wb, `MM_YBC_ACCOUNT_${report.period.asOfDate || stamp()}.xlsx`);
}

export function downloadDealerLedgerExcel(st: YbcDealerStatement): void {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, buildDealerLedgerSheet(st), uniqueSheetName(st.dealerCode || "LEDGER", new Set()));
  XLSX.writeFile(wb, `YBC_LEDGER_${(st.dealerCode || "DEALER").replace(/[^A-Za-z0-9_-]/g, "_")}_${stamp()}.xlsx`);
}
