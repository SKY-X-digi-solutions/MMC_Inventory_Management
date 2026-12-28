import { jsPDF } from "jspdf";
import autoTable, { CellDef, RowInput } from "jspdf-autotable";
import { drawMmcPdfHeader, stampPdfFooters } from "@/shared/utils/pdfExport";
import { formatLedgerDate } from "./ybcStatement.service";
import { YBC_COLORS, YbcReportColumn, hexToRgb, ybcAmountText, ybcFill } from "./ybcReport.colors";
import { YbcDealerStatement, YbcMasterReport } from "./ybcReport.schema";

const HEAD_FILL: [number, number, number] = [30, 64, 175];
const BLACK: [number, number, number] = [15, 23, 42];
const GRID = hexToRgb(YBC_COLORS.border);

/** PDF column order (LOC repeated in every block, exactly like the Excel REPORT). */
const PDF_COLS: (YbcReportColumn | "locR" | "locT")[] = [
  "sno", "dealer", "amount",
  "loc", "open", "pur", "tra", "ret", "sale", "stock",
  "locR", "regOpen", "regSale", "regDone", "regClos",
  "locT", "tPur", "tSal", "tTra", "tRet", "tReg",
];

function pdfFill(col: (typeof PDF_COLS)[number], amount?: number | null): [number, number, number] {
  const c = col === "locR" || col === "locT" ? "loc" : col;
  return hexToRgb(ybcFill(c, amount));
}

function amt(v: number | null | undefined): string {
  if (v === null || v === undefined) return "";
  const n = Math.round(v);
  if (n > 0) return `+${n.toLocaleString("en-IN")}`;
  return n.toLocaleString("en-IN");
}
function qty(v: number | null | undefined): string {
  return v === null || v === undefined || v === 0 ? "" : String(v);
}
function shortDate(iso: string): string {
  return iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(2, 4)}` : "";
}

function group(content: string, colSpan: number): CellDef {
  return { content, colSpan, styles: { halign: "center", fillColor: [255, 255, 255], fontSize: 8.5 } };
}

/** REPORT page in the client layout and colours: BALANCE | STOCK & SALES | REGISTRATION | TODAY. */
export async function downloadYbcReportPdf(report: YbcMasterReport): Promise<void> {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const { fromDate, asOfDate } = report.period;
  const startY = await drawMmcPdfHeader(
    doc,
    "MARUTHI MOTORS YBC ACCOUNT",
    `Period ${shortDate(fromDate)} to ${shortDate(asOfDate)}`
  );

  const head: RowInput[] = [
    [group("BALANCE", 3), group("STOCK & SALES", 7), group("REGISTRATION", 5), group(`TODAY ${shortDate(asOfDate)}`, 6)],
    [
      "S.NO", "DEALERS", "AMOUNT",
      "LOC", "OPEN STO", "PUR", "TRA", "RET", "SALE", "STOCK",
      "LOC", "OPE PEN", "SALE", "REG DONE", "CLOS",
      "LOC", "PUR", "SAL", "TRA", "RET", "REG DON",
    ],
  ];

  const body: RowInput[] = report.rows.map((r) => [
    r.sNo ?? "",
    r.kind === "BRANCH" ? `${r.name} (MAIN BRANCH)` : r.name,
    amt(r.amount),
    r.loc,
    qty(r.stock.open), qty(r.stock.pur), qty(r.stock.tra), qty(r.stock.ret), qty(r.stock.sale), String(r.stock.stock),
    r.loc,
    qty(r.registration.openPending), String(r.registration.sale), qty(r.registration.regDone), String(r.registration.closing),
    r.loc,
    qty(r.today.pur), qty(r.today.sale), qty(r.today.tra), qty(r.today.ret), qty(r.today.regDone),
  ]);

  const t = report.totals;
  const foot: RowInput[] = [[
    "", "TOTAL", amt(t.amount),
    "TOTAL", String(t.stock.open), String(t.stock.pur), String(t.stock.tra), String(t.stock.ret), String(t.stock.sale), String(t.stock.stock),
    "TOTAL", String(t.registration.openPending), String(t.registration.sale), String(t.registration.regDone), String(t.registration.closing),
    "TOTAL", String(t.today.pur), String(t.today.sale), String(t.today.tra), String(t.today.ret), String(t.today.regDone),
  ]];

  autoTable(doc, {
    startY,
    head,
    body,
    foot,
    theme: "grid",
    margin: { left: 6, right: 6, bottom: 14 },
    styles: { font: "times", fontSize: 6.8, cellPadding: 1.1, halign: "right", textColor: BLACK, lineColor: GRID, lineWidth: 0.15 },
    headStyles: { fillColor: [255, 255, 255], textColor: BLACK, fontStyle: "bold", halign: "center", valign: "middle" },
    footStyles: { textColor: BLACK, fontStyle: "bold" },
    columnStyles: {
      0: { halign: "center", cellWidth: 9 },
      1: { halign: "center", cellWidth: 46, fontStyle: "bold" },
      2: { halign: "center", cellWidth: 17, fontStyle: "bold" },
      3: { halign: "center", cellWidth: 16 },
      10: { halign: "center", cellWidth: 16 },
      15: { halign: "center", cellWidth: 16 },
    },
    didParseCell: (h) => {
      const col = PDF_COLS[h.column.index];
      if (!col) return;
      if (h.section === "head" && h.row.index === 1) {
        h.cell.styles.fillColor = col === "amount" ? hexToRgb(YBC_COLORS.green) : pdfFill(col);
        return;
      }
      if (h.section === "body") {
        const row = report.rows[h.row.index];
        h.cell.styles.fillColor = pdfFill(col, row?.amount);
        if (col === "dealer" && row?.kind === "DEALER") h.cell.styles.textColor = hexToRgb(YBC_COLORS.link);
        if (col === "amount") h.cell.styles.textColor = hexToRgb(ybcAmountText(row?.amount));
        return;
      }
      if (h.section === "foot") {
        h.cell.styles.fillColor = pdfFill(col, t.amount);
        if (col === "amount") h.cell.styles.textColor = hexToRgb(ybcAmountText(t.amount));
        if (col === "dealer" || col === "amount" || col.startsWith("loc")) h.cell.styles.halign = "center";
      }
    },
  });

  stampPdfFooters(doc);
  doc.save(`MM_YBC_ACCOUNT_REPORT_${asOfDate}.pdf`);
}

/** Dealer ledger in the client layout: DATE | PARTICULAR | MODEL | BILL NO | DEBIT | CREDIT | BALANCE. */
export async function downloadDealerLedgerPdf(st: YbcDealerStatement): Promise<void> {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const startY = await drawMmcPdfHeader(doc, st.title, `Closing balance: ${amt(st.closingBalance)}`, [
    { label: "Total Debit (Received)", value: amt(st.totalDebit) },
    { label: "Total Credit (Billed)", value: amt(st.totalCredit) },
    { label: "Balance (- = Dealer Owes)", value: amt(st.closingBalance) },
  ]);

  autoTable(doc, {
    startY,
    head: [["DATE", "PARTICULAR", "MODEL", "BILL NO", "DEBIT", "CREDIT", "BALANCE"]],
    body: st.rows.map((r) => [
      formatLedgerDate(r.date),
      r.particular,
      r.modelCode,
      r.billNo,
      r.debit ? amt(r.debit) : "",
      r.credit ? amt(r.credit) : "",
      amt(r.balance),
    ]),
    foot: [["", "TOTAL", "", "", amt(st.totalDebit), amt(st.totalCredit), amt(st.closingBalance)]],
    margin: { left: 10, right: 10, bottom: 14 },
    styles: { fontSize: 7.5, cellPadding: 1.5, lineColor: [203, 213, 225], lineWidth: 0.1 },
    headStyles: { fillColor: HEAD_FILL, textColor: 255, fontStyle: "bold" },
    footStyles: { fillColor: [226, 232, 240], textColor: [15, 23, 42], fontStyle: "bold" },
    columnStyles: {
      0: { cellWidth: 22 },
      2: { cellWidth: 18 },
      3: { cellWidth: 34 },
      4: { halign: "right", cellWidth: 26 },
      5: { halign: "right", cellWidth: 26 },
      6: { halign: "right", cellWidth: 28 },
    },
    didParseCell: (h) => {
      if (h.section === "head") {
        if (h.column.index === 4) h.cell.styles.fillColor = [245, 158, 11];
        if (h.column.index === 5) h.cell.styles.fillColor = [37, 99, 235];
        return;
      }
      if (h.section === "body") {
        if (h.column.index === 4) h.cell.styles.textColor = [217, 119, 6];
        if (h.column.index === 5) h.cell.styles.textColor = [37, 99, 235];
        if (h.column.index === 6) {
          const v = st.rows[h.row.index]?.balance ?? 0;
          if (v < 0) h.cell.styles.textColor = [220, 38, 38];
          else if (v > 0) h.cell.styles.textColor = [21, 128, 61];
        }
        return;
      }
      if (h.section === "foot") {
        if (h.column.index === 4) h.cell.styles.textColor = [180, 83, 9];
        if (h.column.index === 5) h.cell.styles.textColor = [29, 78, 216];
        if (h.column.index === 6) {
          if (st.closingBalance < 0) h.cell.styles.textColor = [220, 38, 38];
          else if (st.closingBalance > 0) h.cell.styles.textColor = [21, 128, 61];
        }
      }
    },
  });

  stampPdfFooters(doc);
  doc.save(`YBC_LEDGER_${(st.dealerCode || "DEALER").replace(/[^A-Za-z0-9_-]/g, "_")}.pdf`);
}

