import * as XLSX from "xlsx-js-style";
import {
  downloadDealerLedgerExcel,
  downloadDealerLedgerPdf,
  downloadReturnsRegisterExcel,
  downloadReturnsRegisterPdf,
  downloadYbcAccountWorkbook,
  downloadYbcReportPdf,
  exportSupplierLedgerExcel,
  exportSupplierLedgerPdf,
  toExcelBalance,
} from "@/features/accounts";
import {
  downloadTransfersRegisterExcel,
  downloadTransfersRegisterPdf,
} from "@/features/transfers";
import { exportMultiSheetExcel, exportSingleSheetExcel } from "@/shared/utils/excelExport";
import { exportTablePdf, formatPdfInr } from "@/shared/utils/pdfExport";
import { VehicleRecord } from "@/types/inventory";
import {
  ChassisAgingDetailRow,
  DailyEodMetricKey,
  DailyEodSummary,
  PurchaseGstSummary,
  ReturnReportSummary,
  StockAgingModelRow,
  TransferReportSummary,
  YbcAccountsReportSummary,
} from "./reports.schema";

const stamp = () => new Date().toISOString().slice(0, 10);

export function exportVehicleValuationReportExcel(
  vehicles: VehicleRecord[],
  branchLabel: string = "All Branches"
): void {
  const active = vehicles.filter(
    (v) => v.status === "AVAILABLE" || v.status === "IN_TRANSIT" || v.status === "WITH_DEALER"
  );

  // Exact sample grouping: Branch + Vehicle Model + Color + Unit Cost
  const groupMap = new Map<
    string,
    {
      branch: string;
      location: string;
      model: string;
      color: string;
      group: string;
      qty: number;
      unitCost: number;
    }
  >();

  active.forEach((v) => {
    const branchRaw = (
      v.status === "WITH_DEALER"
        ? (v as { currentSubDealerName?: string }).currentSubDealerName || v.branchName || "Sub-Dealer"
        : v.branchName || v.branchId || "TIRUPATTUR"
    )
      .trim()
      .toUpperCase();
    const location = `${branchRaw} Loc`;
    const model = `${(v.modelCode || "").trim()} ${(v.modelName || "").trim()}`.trim().toUpperCase();
    const color = (v.colorName || "STANDARD").trim().toUpperCase();
    const unitCost = Math.round((Number(v.purchaseRate) || 0) * 100) / 100;
    const key = `${branchRaw}__${model}__${color}__${unitCost.toFixed(2)}`;

    const cur = groupMap.get(key) || {
      branch: branchRaw,
      location,
      model,
      color,
      group: "All Vehicle Models",
      qty: 0,
      unitCost,
    };
    cur.qty += 1;
    groupMap.set(key, cur);
  });

  const rows = Array.from(groupMap.values()).sort(
    (a, b) =>
      a.color.localeCompare(b.color) ||
      a.model.localeCompare(b.model) ||
      a.branch.localeCompare(b.branch) ||
      a.unitCost - b.unitCost
  );

  const now = new Date();
  const asAt = `${String(now.getDate()).padStart(2, "0")}-${String(now.getMonth() + 1).padStart(
    2,
    "0"
  )}-${now.getFullYear()}`;

  const dataRows = rows.map((r, i) => [
    i + 1,
    r.branch,
    r.location,
    r.model,
    r.color,
    r.group,
    r.qty,
    r.unitCost,
    Math.round(r.qty * r.unitCost * 100) / 100,
  ]);

  const headerRowIdx = 8; // 1-based Excel row 8
  const lastDataRow = headerRowIdx + dataRows.length;
  const totalRowIdx = lastDataRow + 1;

  const aoa: (string | number | null)[][] = [
    ["MARUTHI MOTORS", "", "", "", "", "", "", "", ""],
    ["1/10,Vaniyambadi Main Road,", "", "", "", "", "", "", "", ""],
    ["Don Bosco Nagar,", "", "", "", "", "", "", "", ""],
    ["Tirupattur, Pin Code: 635601", "", "", "", "", "", "", "", ""],
    ["Vehicle Valuation Report", "", "", "", "", "", "", "", ""],
    ["As At Date", asAt, "", "Branch", branchLabel, "", "", "", ""],
    ["", "", "", "", "", "", "", "", ""],
    ["RNo", "Branch", "Location", "Vehicle Model", "Vehicle Color", "Vehicle Group", "Balance Qty", "Unit Cost", "Value"],
    ...dataRows,
  ];

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(aoa);

  // Totals row with SUBTOTAL formulas matching the client sample Excel
  ws[`A${totalRowIdx}`] = { t: "n", f: dataRows.length > 0 ? `SUBTOTAL(3,A9:A${lastDataRow})` : "0", v: dataRows.length };
  ws[`G${totalRowIdx}`] = { t: "n", f: dataRows.length > 0 ? `SUBTOTAL(9,G9:G${lastDataRow})` : "0", v: rows.reduce((s, r) => s + r.qty, 0), z: "0.00" };
  ws[`H${totalRowIdx}`] = { t: "n", f: dataRows.length > 0 ? `SUBTOTAL(9,H9:H${lastDataRow})` : "0", v: Math.round(rows.reduce((s, r) => s + r.unitCost, 0) * 100) / 100, z: "0.00" };
  ws[`I${totalRowIdx}`] = { t: "n", f: dataRows.length > 0 ? `SUBTOTAL(9,I9:I${lastDataRow})` : "0", v: Math.round(rows.reduce((s, r) => s + r.qty * r.unitCost, 0) * 100) / 100, z: "0.00" };
  ws["!ref"] = `A1:I${totalRowIdx}`;
  ws["!merges"] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 5 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 5 } },
    { s: { r: 2, c: 0 }, e: { r: 2, c: 5 } },
    { s: { r: 3, c: 0 }, e: { r: 3, c: 5 } },
    { s: { r: 4, c: 0 }, e: { r: 4, c: 5 } },
  ];
  ws["!autofilter"] = { ref: `A8:I${Math.max(8, lastDataRow)}` };
  ws["!cols"] = [
    { wch: 7 },
    { wch: 24 },
    { wch: 26 },
    { wch: 36 },
    { wch: 16 },
    { wch: 20 },
    { wch: 12 },
    { wch: 14 },
    { wch: 16 },
  ];

  // Clean Excel styling matching the client report
  const borderThin = {
    top: { style: "thin", color: { rgb: "CBD5E1" } },
    bottom: { style: "thin", color: { rgb: "CBD5E1" } },
    left: { style: "thin", color: { rgb: "CBD5E1" } },
    right: { style: "thin", color: { rgb: "CBD5E1" } },
  };
  if (ws["A1"]) ws["A1"].s = { font: { bold: true, sz: 14, color: { rgb: "0F172A" } } };
  if (ws["A5"]) ws["A5"].s = { font: { bold: true, sz: 12, color: { rgb: "1E40AF" } } };
  if (ws["A6"]) ws["A6"].s = { font: { bold: true } };
  if (ws["D6"]) ws["D6"].s = { font: { bold: true } };
  ["A", "B", "C", "D", "E", "F", "G", "H", "I"].forEach((col) => {
    const hCell = ws[`${col}8`];
    if (hCell) {
      hCell.s = {
        font: { bold: true, color: { rgb: "FFFFFF" } },
        fill: { fgColor: { rgb: "1E3A8A" } },
        alignment: { horizontal: col === "G" || col === "H" || col === "I" ? "right" : "left", vertical: "center" },
        border: borderThin,
      };
    }
    const tCell = ws[`${col}${totalRowIdx}`];
    if (tCell) {
      tCell.s = {
        font: { bold: true, color: { rgb: "0F172A" } },
        fill: { fgColor: { rgb: "EFF6FF" } },
        border: borderThin,
      };
    }
  });
  for (let r = 9; r <= lastDataRow; r++) {
    ["G", "H", "I"].forEach((col) => {
      const c = ws[`${col}${r}`];
      if (c) c.z = "0.00";
    });
  }

  XLSX.utils.book_append_sheet(wb, ws, "Report");
  XLSX.writeFile(wb, `Vehicle_Valuation_Report_${stamp()}.xlsx`);
}

export function exportStockAgingExcel(rows: StockAgingModelRow[]): void {
  exportSingleSheetExcel(
    `MMC_Stock_Summary_Aging_${stamp()}.xlsx`,
    "Stock & Aging",
    [
      "Branch",
      "Model Code",
      "Model Name",
      "Available",
      "In Transit",
      "With Dealer",
      "Sold",
      "Total",
      "0-6 Months",
      "Upto 1 Year (6-12M)",
      "Above 1 Year",
      "Value 0-6M (INR)",
      "Value 6M-1Y (INR)",
      "Value >1Y (INR)",
      "Total Stock Value (INR)",
    ],
    rows.map((r) => [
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
    ])
  );
}

export async function exportStockAgingPdf(rows: StockAgingModelRow[]): Promise<void> {
  const totalAvail = rows.reduce((s, r) => s + r.available, 0);
  const totalAbove1y = rows.reduce((s, r) => s + r.ageAbove1y, 0);
  const totalValue = rows.reduce((s, r) => s + r.stockValue, 0);
  await exportTablePdf({
    fileName: `MMC_Stock_Summary_Aging_${stamp()}.pdf`,
    title: "Stock Aging & Valuation Report (By Purchase Invoice Date)",
    subtitle: `${rows.length} Model/Branch Groups | ${totalAvail} Available Units`,
    orientation: "landscape",
    meta: [
      { label: "Available Stock", value: `${totalAvail} Units` },
      { label: "Above 1 Year", value: `${totalAbove1y} Units` },
      { label: "Active Inventory Valuation", value: formatPdfInr(totalValue) },
    ],
    headers: [
      "Branch",
      "Model",
      "Avail",
      "Transit",
      "Dealer",
      "Sold",
      "0-6M",
      "Upto 1Y",
      "Above 1Y",
      "Stock Value",
    ],
    rows: rows.map((r) => [
      r.branchName,
      `${r.modelName} (${r.modelCode})`,
      r.available,
      r.inTransit,
      r.withDealer,
      r.sold,
      r.age0to6m,
      r.age6mTo1y,
      r.ageAbove1y,
      formatPdfInr(r.stockValue),
    ]),
  });
}

/**
 * Overall Aging & Valuation Report (.xlsx) containing:
 * 1. Model-wise Aging & Valuation Summary
 * 2. Branch-wise Aging & Valuation Totals
 * 3. Chassis-wise Aging Detail (exact Purchase Invoice Date + Age Days + Bucket)
 */
export function exportOverallAgingValuationExcel(
  stockRows: StockAgingModelRow[],
  chassisRows: ChassisAgingDetailRow[]
): void {
  const branchMap = new Map<
    string,
    {
      branch: string;
      avail: number;
      transit: number;
      dealer: number;
      age0to6m: number;
      age6mTo1y: number;
      ageAbove1y: number;
      val0to6m: number;
      val6mTo1y: number;
      valAbove1y: number;
      totalValue: number;
    }
  >();

  stockRows.forEach((r) => {
    const b = branchMap.get(r.branchName) || {
      branch: r.branchName,
      avail: 0,
      transit: 0,
      dealer: 0,
      age0to6m: 0,
      age6mTo1y: 0,
      ageAbove1y: 0,
      val0to6m: 0,
      val6mTo1y: 0,
      valAbove1y: 0,
      totalValue: 0,
    };
    b.avail += r.available;
    b.transit += r.inTransit;
    b.dealer += r.withDealer;
    b.age0to6m += r.age0to6m;
    b.age6mTo1y += r.age6mTo1y;
    b.ageAbove1y += r.ageAbove1y;
    b.val0to6m += r.val0to6m;
    b.val6mTo1y += r.val6mTo1y;
    b.valAbove1y += r.valAbove1y;
    b.totalValue += r.stockValue;
    branchMap.set(r.branchName, b);
  });

  exportMultiSheetExcel(`MMC_Overall_Aging_Valuation_Report_${stamp()}.xlsx`, [
    {
      name: "1. Aging & Valuation Summary",
      headers: [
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
        "Total Stock Value (INR)",
      ],
      rows: stockRows.map((r) => [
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
    },
    {
      name: "2. Branch Valuation",
      headers: [
        "Branch",
        "Available",
        "In Transit",
        "With Dealer",
        "0-6 Months",
        "Upto 1 Year",
        "Above 1 Year",
        "Value 0-6M (INR)",
        "Value 6M-1Y (INR)",
        "Value >1Y (INR)",
        "Total Stock Value (INR)",
      ],
      rows: Array.from(branchMap.values()).map((b) => [
        b.branch,
        b.avail,
        b.transit,
        b.dealer,
        b.age0to6m,
        b.age6mTo1y,
        b.ageAbove1y,
        b.val0to6m,
        b.val6mTo1y,
        b.valAbove1y,
        b.totalValue,
      ]),
    },
    {
      name: "3. Chassis Aging Detail",
      headers: [
        "S.No",
        "Branch",
        "Model Code",
        "Model Name",
        "Color",
        "Chassis No",
        "Engine No",
        "Status",
        "Purchase Invoice No",
        "Purchase Invoice Date",
        "Age (Days)",
        "Aging Interval",
        "Purchase Rate (INR)",
      ],
      rows: chassisRows.map((c, idx) => [
        idx + 1,
        c.branchName,
        c.modelCode,
        c.modelName,
        c.colorName,
        c.chassisNumber,
        c.engineNumber,
        c.status,
        c.supplierInvoiceNo,
        c.purchaseInvoiceDate,
        c.ageDays,
        c.agingBucket,
        c.purchaseRate,
      ]),
    },
  ]);
}

export function exportPurchaseGstExcel(report: PurchaseGstSummary): void {
  exportSingleSheetExcel(
    `MMC_Purchase_GST_Report_${stamp()}.xlsx`,
    "Purchase & GST",
    [
      "S.No",
      "Voucher No",
      "Invoice No",
      "Invoice Date",
      "Mode",
      "Plant",
      "Branch",
      "Qty",
      "Gross Taxable (INR)",
      "GST Amount (INR)",
      "CESS (INR)",
      "Grand Net Total (INR)",
    ],
    report.vouchers.map((v, i) => [
      i + 1,
      v.voucherNumber,
      v.supplierInvoiceNo,
      v.invoiceDate,
      v.entryMode,
      v.plantLocation,
      v.branchName,
      v.totalQuantity,
      v.subtotal,
      v.taxAmount,
      v.cessAmount,
      v.grandTotal,
    ])
  );
}

export async function exportPurchaseGstPdf(report: PurchaseGstSummary): Promise<void> {
  await exportTablePdf({
    fileName: `MMC_Purchase_GST_Report_${stamp()}.pdf`,
    title: "Purchase & Inward GST Report",
    subtitle: `${report.totalVouchers} Vouchers | ${report.totalUnits} Units`,
    orientation: "landscape",
    meta: [
      { label: "Gross Taxable", value: formatPdfInr(report.grossTaxable) },
      { label: "Total GST", value: formatPdfInr(report.totalGst) },
      { label: "Total CESS", value: formatPdfInr(report.totalCess) },
      { label: "Grand Net Spend", value: formatPdfInr(report.grandNetSpend) },
    ],
    headers: [
      "S.No",
      "Voucher No",
      "Invoice No",
      "Date",
      "Plant",
      "Qty",
      "Taxable",
      "GST",
      "CESS",
      "Net Total",
    ],
    rows: report.vouchers.map((v, i) => [
      i + 1,
      v.voucherNumber,
      v.supplierInvoiceNo,
      v.invoiceDate,
      v.plantLocation,
      v.totalQuantity,
      formatPdfInr(v.subtotal),
      formatPdfInr(v.taxAmount),
      formatPdfInr(v.cessAmount),
      formatPdfInr(v.grandTotal),
    ]),
  });
}

export function exportDailyEodExcel(eod: DailyEodSummary): void {
  exportSingleSheetExcel(
    `MMC_Consolidated_EOD_Report_${stamp()}.xlsx`,
    "Consolidated EOD",
    ["Category", "Metric", "Units", "Amount (INR)", "Details / Breakdown"],
    eod.rows.map((r) => [r.category, r.metric, r.units, r.amount, r.remarks])
  );
}

export async function exportDailyEodPdf(eod: DailyEodSummary): Promise<void> {
  await exportTablePdf({
    fileName: `MMC_Consolidated_EOD_Report_${stamp()}.pdf`,
    title: "Maruthi Motors — Consolidated Management Report",
    subtitle: `Period: ${eod.dateLabel}`,
    orientation: "landscape",
    meta: [
      { label: "Inward Units", value: String(eod.inwardUnits) },
      { label: "Dispatched Units", value: String(eod.transferUnits) },
      { label: "Returned Units", value: String(eod.returnUnits) },
      { label: "Closing Available Stock", value: `${eod.closingAvailableStock} Units` },
    ],
    headers: ["Category", "Metric", "Units", "Amount", "Breakdown"],
    rows: eod.rows.map((r) => [
      r.category,
      r.metric,
      r.units || "-",
      r.amount > 0 ? formatPdfInr(r.amount) : "-",
      r.remarks,
    ]),
  });
}

/**
 * Packs all 6 management reports into a single 6-sheet Excel workbook.
 */
export function exportMasterAllReportsWorkbook(params: {
  stockRows: StockAgingModelRow[];
  purchaseReport: PurchaseGstSummary;
  transferReport: TransferReportSummary;
  returnReport: ReturnReportSummary;
  ybcReport: YbcAccountsReportSummary;
  eodReport: DailyEodSummary;
}): void {
  const { stockRows, purchaseReport, transferReport, returnReport, ybcReport, eodReport } = params;

  exportMultiSheetExcel(`MMC_Master_Inventory_Reports_${stamp()}.xlsx`, [
    {
      name: "1. Consolidated EOD",
      headers: ["Category", "Metric", "Units", "Amount (INR)", "Breakdown"],
      rows: eodReport.rows.map((r) => [r.category, r.metric, r.units, r.amount, r.remarks]),
    },
    {
      name: "2. Stock & Aging",
      headers: [
        "Branch",
        "Model Code",
        "Model Name",
        "Available",
        "In Transit",
        "With Dealer",
        "Sold",
        "0-6 Months",
        "Upto 1 Year",
        "Above 1 Year",
        "Value 0-6M (INR)",
        "Value 6M-1Y (INR)",
        "Value >1Y (INR)",
        "Value (INR)",
      ],
      rows: stockRows.map((r) => [
        r.branchName,
        r.modelCode,
        r.modelName,
        r.available,
        r.inTransit,
        r.withDealer,
        r.sold,
        r.age0to6m,
        r.age6mTo1y,
        r.ageAbove1y,
        r.val0to6m,
        r.val6mTo1y,
        r.valAbove1y,
        r.stockValue,
      ]),
    },
    {
      name: "3. Purchase & GST",
      headers: [
        "Voucher No",
        "Invoice No",
        "Date",
        "Plant",
        "Qty",
        "Gross (INR)",
        "GST (INR)",
        "CESS (INR)",
        "Net Total (INR)",
      ],
      rows: purchaseReport.vouchers.map((v) => [
        v.voucherNumber,
        v.supplierInvoiceNo,
        v.invoiceDate,
        v.plantLocation,
        v.totalQuantity,
        v.subtotal,
        v.taxAmount,
        v.cessAmount,
        v.grandTotal,
      ]),
    },
    {
      name: "4. Transfers",
      headers: [
        "Challan No",
        "Date",
        "From",
        "Destination",
        "Type",
        "Units",
        "Value (INR)",
        "Status",
      ],
      rows: transferReport.transfers.map((t) => [
        t.challanNumber,
        t.dispatchDate,
        t.fromBranchName,
        t.toBranchName || t.toSubDealerName || "-",
        t.destinationKind,
        t.totalQuantity,
        t.wholesaleTotalAmount,
        t.status,
      ]),
    },
    {
      name: "5. Returns",
      headers: ["Return Note", "Date", "Returned From", "Units", "Credit (INR)", "Reason"],
      rows: returnReport.returns.map((r) => [
        r.returnNoteNo,
        r.returnDate,
        r.fromSubDealerName || r.fromBranchName || "-",
        r.totalQuantity,
        r.totalCreditAmount,
        r.reason,
      ]),
    },
    {
      name: "6. YBC Accounts",
      headers: [
        "Dealer",
        "Code",
        "AMOUNT (- = Dealer Owes)",
        "OPEN",
        "TRA",
        "RET",
        "SALE",
        "STOCK",
      ],
      rows: ybcReport.summaries.map((s) => [
        s.dealerName,
        s.dealerCode,
        toExcelBalance(s.closingBalance),
        s.openStock,
        s.transferredIn,
        s.returned,
        s.manualSold,
        s.closingWithDealer,
      ]),
    },
  ]);
}

export interface DailyEodMetricExportContext {
  dateLabel: string;
  purchaseReport: PurchaseGstSummary;
  transferReport: TransferReportSummary;
  returnReport: ReturnReportSummary;
  ybcReport: YbcAccountsReportSummary;
  closingStockVehicles: VehicleRecord[];
}

function dateSlug(dateLabel: string): string {
  const cleaned = dateLabel
    .trim()
    .replace(/\s+to\s+/gi, "_to_")
    .replace(/[^a-zA-Z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return cleaned || stamp();
}

function filterYbcMetricEntries(
  metricKey: Extract<DailyEodMetricKey, "ybc-payments" | "ybc-spares" | "ybc-coupons" | "ybc-payouts">,
  ybcReport: YbcAccountsReportSummary
) {
  switch (metricKey) {
    case "ybc-payments":
      return ybcReport.entries.filter((e) => e.txType === "PAYMENT_RECEIVED");
    case "ybc-spares":
      return ybcReport.entries.filter((e) => e.txType === "SPARES_BILLING");
    case "ybc-coupons":
      return ybcReport.entries.filter(
        (e) => e.txType === "COUPON" || e.txType === "OFFER_AMOUNT" || e.txType === "SPECIAL_OFFER"
      );
    case "ybc-payouts":
      return ybcReport.entries.filter((e) => e.txType === "DEALER_PAYOUT");
  }
}

const YBC_METRIC_META: Record<
  Extract<DailyEodMetricKey, "ybc-payments" | "ybc-spares" | "ybc-coupons" | "ybc-payouts">,
  { filePart: string; sheet: string; title: string; side: "credit" | "debit" }
> = {
  "ybc-payments": {
    filePart: "YBC_Accounts_Payments_Received",
    sheet: "YBC Payments",
    title: "YBC Accounts — Payments Received (CR)",
    side: "credit",
  },
  "ybc-spares": {
    filePart: "YBC_Accounts_Spares_Billed",
    sheet: "YBC Spares",
    title: "YBC Accounts — Spares Billed (DR)",
    side: "debit",
  },
  "ybc-coupons": {
    filePart: "YBC_Accounts_Coupons_Offers",
    sheet: "YBC Coupons & Offers",
    title: "YBC Accounts — Coupons, Offers & Special Offers (CR)",
    side: "credit",
  },
  "ybc-payouts": {
    filePart: "YBC_Accounts_Payouts_Refunds",
    sheet: "YBC Payouts",
    title: "YBC Accounts — Payouts / Excess Refund Paid (DR)",
    side: "debit",
  },
};

export function exportDailyEodMetricExcel(
  metricKey: DailyEodMetricKey,
  ctx: DailyEodMetricExportContext
): boolean {
  const ds = dateSlug(ctx.dateLabel);

  switch (metricKey) {
    case "inward": {
      const rows = ctx.purchaseReport.vouchers;
      if (rows.length === 0) return false;
      exportSingleSheetExcel(
        `MMC_Inward_Purchase_Vouchers_${ds}.xlsx`,
        "Inward Vouchers",
        [
          "S.No",
          "Voucher No",
          "Invoice No",
          "Invoice Date",
          "Mode",
          "Plant",
          "Branch",
          "Qty",
          "Gross Taxable (INR)",
          "GST Amount (INR)",
          "CESS (INR)",
          "Grand Net Total (INR)",
        ],
        rows.map((v, i) => [
          i + 1,
          v.voucherNumber,
          v.supplierInvoiceNo,
          v.invoiceDate,
          v.entryMode,
          v.plantLocation,
          v.branchName,
          v.totalQuantity,
          v.subtotal,
          v.taxAmount,
          v.cessAmount,
          v.grandTotal,
        ])
      );
      return true;
    }
    case "transfers": {
      const rows = ctx.transferReport.transfers;
      if (rows.length === 0) return false;
      exportSingleSheetExcel(
        `MMC_Transfers_Stock_Dispatched_${ds}.xlsx`,
        "Stock Transfers",
        [
          "S.No",
          "Challan No",
          "Dispatch Date",
          "From Branch",
          "Destination",
          "Type",
          "Units",
          "Wholesale Value (INR)",
          "Status",
        ],
        rows.map((t, i) => [
          i + 1,
          t.challanNumber,
          t.dispatchDate,
          t.fromBranchName,
          t.toBranchName || t.toSubDealerName || "-",
          t.destinationKind.replace("_", " "),
          t.totalQuantity,
          t.wholesaleTotalAmount,
          t.status,
        ])
      );
      return true;
    }
    case "returns": {
      const rows = ctx.returnReport.returns;
      if (rows.length === 0) return false;
      exportSingleSheetExcel(
        `MMC_Returns_Vehicles_Returned_${ds}.xlsx`,
        "Vehicle Returns",
        [
          "S.No",
          "Return Note",
          "Return Date",
          "Source Type",
          "Returned From",
          "To Branch",
          "Units",
          "Credit Reversed (INR)",
          "Reason",
        ],
        rows.map((r, i) => [
          i + 1,
          r.returnNoteNo,
          r.returnDate,
          r.sourceType,
          r.fromSubDealerName || r.fromBranchName || "-",
          r.toBranchName || "-",
          r.totalQuantity,
          r.totalCreditAmount,
          r.reason,
        ])
      );
      return true;
    }
    case "ybc-payments":
    case "ybc-spares":
    case "ybc-coupons":
    case "ybc-payouts": {
      const entries = filterYbcMetricEntries(metricKey, ctx.ybcReport);
      if (entries.length === 0) return false;
      const meta = YBC_METRIC_META[metricKey];
      exportSingleSheetExcel(
        `MMC_${meta.filePart}_${ds}.xlsx`,
        meta.sheet,
        [
          "S.No",
          "Entry Date",
          "Voucher No",
          "Dealer Code",
          "Dealer Name",
          "Type",
          "Mode",
          "Reference No",
          "Amount (INR)",
          "Description",
          "Remarks",
        ],
        entries.map((e, i) => [
          i + 1,
          e.entryDate,
          e.voucherNo,
          e.subDealerCode,
          e.subDealerName,
          e.txType.replace(/_/g, " "),
          e.paymentMode || "-",
          e.referenceNo || "-",
          meta.side === "credit" ? e.credit : e.debit,
          e.description,
          e.remarks || "-",
        ])
      );
      return true;
    }
    case "closing-stock": {
      const rows = ctx.closingStockVehicles;
      if (rows.length === 0) return false;
      exportSingleSheetExcel(
        `MMC_Closing_Stock_Showroom_Dealer_${ds}.xlsx`,
        "Closing Stock",
        [
          "S.No",
          "Branch",
          "Status",
          "Model Name",
          "Model Code",
          "Color",
          "Chassis No",
          "Engine No",
          "Holder Type",
          "Purchase Rate (INR)",
        ],
        rows.map((v, i) => [
          i + 1,
          v.branchName || v.branchId || "-",
          v.status,
          v.modelName || "-",
          v.modelCode || "-",
          v.colorName || "-",
          v.chassisNumber || "-",
          v.engineNumber || "-",
          v.currentHolderType || "BRANCH",
          Number(v.purchaseRate) || 0,
        ])
      );
      return true;
    }
  }
}

export async function exportDailyEodMetricPdf(
  metricKey: DailyEodMetricKey,
  ctx: DailyEodMetricExportContext
): Promise<boolean> {
  const ds = dateSlug(ctx.dateLabel);

  switch (metricKey) {
    case "inward": {
      const rows = ctx.purchaseReport.vouchers;
      if (rows.length === 0) return false;
      await exportTablePdf({
        fileName: `MMC_Inward_Purchase_Vouchers_${ds}.pdf`,
        title: "Inward — Vehicles Inwarded (Purchase Vouchers)",
        subtitle: `Period: ${ctx.dateLabel} | ${rows.length} voucher(s) | ${ctx.purchaseReport.totalUnits} units`,
        orientation: "landscape",
        meta: [
          { label: "Total Units", value: String(ctx.purchaseReport.totalUnits) },
          { label: "Gross Taxable", value: formatPdfInr(ctx.purchaseReport.grossTaxable) },
          { label: "Total GST + CESS", value: formatPdfInr(ctx.purchaseReport.totalGst + ctx.purchaseReport.totalCess) },
          { label: "Grand Net Spend", value: formatPdfInr(ctx.purchaseReport.grandNetSpend) },
        ],
        headers: ["S.No", "Voucher No", "Invoice No", "Date", "Plant", "Branch", "Qty", "Taxable", "GST", "Net Total"],
        rows: rows.map((v, i) => [
          i + 1,
          v.voucherNumber,
          v.supplierInvoiceNo,
          v.invoiceDate,
          v.plantLocation,
          v.branchName,
          v.totalQuantity,
          formatPdfInr(v.subtotal),
          formatPdfInr(v.taxAmount),
          formatPdfInr(v.grandTotal),
        ]),
      });
      return true;
    }
    case "transfers": {
      const rows = ctx.transferReport.transfers;
      if (rows.length === 0) return false;
      await exportTablePdf({
        fileName: `MMC_Transfers_Stock_Dispatched_${ds}.pdf`,
        title: "Transfers — Stock Dispatched (Branches + YBC)",
        subtitle: `Period: ${ctx.dateLabel} | ${rows.length} challan(s) | ${ctx.transferReport.totalUnits} units`,
        orientation: "landscape",
        meta: [
          { label: "Total Units", value: String(ctx.transferReport.totalUnits) },
          { label: "In-Transit / Completed", value: `${ctx.transferReport.inTransitChallans} / ${ctx.transferReport.completedChallans}` },
          { label: "Total Value", value: formatPdfInr(ctx.transferReport.totalValue) },
        ],
        headers: ["S.No", "Challan No", "Date", "From", "Destination", "Type", "Units", "Value", "Status"],
        rows: rows.map((t, i) => [
          i + 1,
          t.challanNumber,
          t.dispatchDate,
          t.fromBranchName,
          t.toBranchName || t.toSubDealerName || "-",
          t.destinationKind.replace("_", " "),
          t.totalQuantity,
          formatPdfInr(t.wholesaleTotalAmount),
          t.status,
        ]),
      });
      return true;
    }
    case "returns": {
      const rows = ctx.returnReport.returns;
      if (rows.length === 0) return false;
      await exportTablePdf({
        fileName: `MMC_Returns_Vehicles_Returned_${ds}.pdf`,
        title: "Returns — Vehicles Returned to Inventory",
        subtitle: `Period: ${ctx.dateLabel} | ${rows.length} return note(s) | ${ctx.returnReport.totalUnits} units`,
        orientation: "landscape",
        meta: [
          { label: "Total Units", value: String(ctx.returnReport.totalUnits) },
          { label: "Dealer / Branch", value: `${ctx.returnReport.dealerUnits} / ${ctx.returnReport.branchUnits}` },
          { label: "Credit Reversed", value: formatPdfInr(ctx.returnReport.totalCreditReversed) },
        ],
        headers: ["S.No", "Return Note", "Date", "Source", "Returned From", "Units", "Credit Reversed", "Reason"],
        rows: rows.map((r, i) => [
          i + 1,
          r.returnNoteNo,
          r.returnDate,
          r.sourceType,
          r.fromSubDealerName || r.fromBranchName || "-",
          r.totalQuantity,
          formatPdfInr(r.totalCreditAmount),
          r.reason,
        ]),
      });
      return true;
    }
    case "ybc-payments":
    case "ybc-spares":
    case "ybc-coupons":
    case "ybc-payouts": {
      const entries = filterYbcMetricEntries(metricKey, ctx.ybcReport);
      if (entries.length === 0) return false;
      const meta = YBC_METRIC_META[metricKey];
      const total = entries.reduce((sum, e) => sum + (meta.side === "credit" ? e.credit : e.debit), 0);
      await exportTablePdf({
        fileName: `MMC_${meta.filePart}_${ds}.pdf`,
        title: meta.title,
        subtitle: `Period: ${ctx.dateLabel} | ${entries.length} entry/entries`,
        orientation: "landscape",
        meta: [
          { label: "Total Entries", value: String(entries.length) },
          { label: "Total Amount", value: formatPdfInr(total) },
        ],
        headers: ["S.No", "Date", "Voucher No", "Dealer", "Code", "Mode", "Ref No", "Amount", "Description"],
        rows: entries.map((e, i) => [
          i + 1,
          e.entryDate,
          e.voucherNo,
          e.subDealerName,
          e.subDealerCode,
          e.paymentMode || "-",
          e.referenceNo || "-",
          formatPdfInr(meta.side === "credit" ? e.credit : e.debit),
          e.description,
        ]),
      });
      return true;
    }
    case "closing-stock": {
      const rows = ctx.closingStockVehicles;
      if (rows.length === 0) return false;
      const avail = rows.filter((v) => v.status === "AVAILABLE").length;
      const dealer = rows.filter((v) => v.status === "WITH_DEALER").length;
      await exportTablePdf({
        fileName: `MMC_Closing_Stock_Showroom_Dealer_${ds}.pdf`,
        title: "Closing Stock — Available Showroom Stock + Dealer Folders",
        subtitle: `As of: ${ctx.dateLabel} | ${rows.length} units`,
        orientation: "landscape",
        meta: [
          { label: "Available Stock", value: `${avail} Units` },
          { label: "With Dealers", value: `${dealer} Units` },
          { label: "Total Closing", value: `${rows.length} Units` },
        ],
        headers: ["S.No", "Branch", "Status", "Model Name", "Code", "Color", "Chassis No", "Engine No", "Rate"],
        rows: rows.map((v, i) => [
          i + 1,
          v.branchName || v.branchId || "-",
          v.status,
          v.modelName || "-",
          v.modelCode || "-",
          v.colorName || "-",
          v.chassisNumber || "-",
          v.engineNumber || "-",
          formatPdfInr(Number(v.purchaseRate) || 0),
        ]),
      });
      return true;
    }
  }
}

export {
  downloadDealerLedgerExcel,
  downloadDealerLedgerPdf,
  downloadTransfersRegisterExcel,
  downloadTransfersRegisterPdf,
  downloadReturnsRegisterExcel,
  downloadReturnsRegisterPdf,
  downloadYbcAccountWorkbook,
  downloadYbcReportPdf,
  exportSupplierLedgerExcel,
  exportSupplierLedgerPdf,
};

