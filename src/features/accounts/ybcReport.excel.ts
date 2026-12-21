import * as XLSX from "xlsx";
import { sanitizeExcelCell } from "@/shared/utils/excelExport";
import { YbcDealerStatement, YbcMasterReport, YbcReportRow } from "./ybcReport.schema";

type Cell = XLSX.CellObject;
const AMOUNT_FMT = "#,##0;-#,##0;0";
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

/** Dealer ledger sheet: DATE | PARTICULAR | MODEL | BILL NO | DEBIT | CREDIT | BALANCE. */
export function buildDealerLedgerSheet(st: YbcDealerStatement): XLSX.WorkSheet {
  const ws: XLSX.WorkSheet = {};
  put(ws, 0, 0, txt(st.title));
  ["DATE", "PARTICULAR", "MODEL", "BILL NO", "DEBIT", "CREDIT", "BALANCE"].forEach((h, c) =>
    put(ws, c, 2, txt(h))
  );

  st.rows.forEach((row, i) => {
    const r = 3 + i;
    const x = r + 1;
    const serial = excelSerial(row.date);
    put(ws, 0, r, serial !== null ? { t: "n", v: serial, z: DATE_FMT } : undefined);
    put(ws, 1, r, txt(row.particular));
    if (row.modelCode) put(ws, 2, r, txt(row.modelCode));
    if (row.billNo) put(ws, 3, r, txt(row.billNo));
    if (row.debit) put(ws, 4, r, num(row.debit, AMOUNT_FMT));
    if (row.credit) put(ws, 5, r, num(row.credit, AMOUNT_FMT));
    put(ws, 6, r, fx(i === 0 ? `E${x}-F${x}` : `G${x - 1}+E${x}-F${x}`, row.balance, AMOUNT_FMT));
  });

  const totalR = 3 + st.rows.length;
  const first = 4;
  const last = totalR;
  put(ws, 1, totalR, txt("TOTAL"));
  put(ws, 4, totalR, fx(`SUM(E${first}:E${last})`, st.totalDebit, AMOUNT_FMT));
  put(ws, 5, totalR, fx(`SUM(F${first}:F${last})`, st.totalCredit, AMOUNT_FMT));
  put(ws, 6, totalR, fx(`G${last}`, st.closingBalance, AMOUNT_FMT));

  ws["!ref"] = XLSX.utils.encode_range({ s: { c: 0, r: 0 }, e: { c: 6, r: totalR } });
  ws["!merges"] = [{ s: { c: 0, r: 0 }, e: { c: 6, r: 0 } }];
  const partW = Math.min(70, Math.max(30, ...st.rows.map((r) => r.particular.length + 2)));
  ws["!cols"] = [{ wch: 12 }, { wch: partW }, { wch: 10 }, { wch: 18 }, { wch: 13 }, { wch: 13 }, { wch: 14 }];
  return ws;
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
