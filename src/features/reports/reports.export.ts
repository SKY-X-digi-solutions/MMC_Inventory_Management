import {
  downloadDealerLedgerExcel,
  downloadDealerLedgerPdf,
  downloadReturnsRegisterExcel,
  downloadReturnsRegisterPdf,
  downloadYbcAccountWorkbook,
  downloadYbcReportPdf,
  toExcelBalance,
} from "@/features/accounts";
import {
  downloadTransfersRegisterExcel,
  downloadTransfersRegisterPdf,
} from "@/features/transfers";
import { exportMultiSheetExcel, exportSingleSheetExcel } from "@/shared/utils/excelExport";
import { exportTablePdf, formatPdfInr } from "@/shared/utils/pdfExport";
import {
  DailyEodSummary,
  PurchaseGstSummary,
  ReturnReportSummary,
  StockAgingModelRow,
  TransferReportSummary,
  YbcAccountsReportSummary,
} from "./reports.schema";

const stamp = () => new Date().toISOString().slice(0, 10);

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
      "0-15d",
      "16-30d",
      "31-60d",
      "60+d",
      "Stock Value (INR)",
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
      r.age0to15,
      r.age16to30,
      r.age31to60,
      r.age60Plus,
      r.stockValue,
    ])
  );
}

export async function exportStockAgingPdf(rows: StockAgingModelRow[]): Promise<void> {
  const totalAvail = rows.reduce((s, r) => s + r.available, 0);
  const totalValue = rows.reduce((s, r) => s + r.stockValue, 0);
  await exportTablePdf({
    fileName: `MMC_Stock_Summary_Aging_${stamp()}.pdf`,
    title: "Stock Summary & Aging Report",
    subtitle: `${rows.length} Model/Branch Groups | ${totalAvail} Available Units`,
    orientation: "landscape",
    meta: [
      { label: "Available Stock", value: `${totalAvail} Units` },
      { label: "Active Inventory Valuation", value: formatPdfInr(totalValue) },
    ],
    headers: [
      "Branch",
      "Model",
      "Avail",
      "Transit",
      "Dealer",
      "Sold",
      "0-15d",
      "16-30d",
      "31-60d",
      "60+d",
      "Stock Value",
    ],
    rows: rows.map((r) => [
      r.branchName,
      `${r.modelName} (${r.modelCode})`,
      r.available,
      r.inTransit,
      r.withDealer,
      r.sold,
      r.age0to15,
      r.age16to30,
      r.age31to60,
      r.age60Plus,
      formatPdfInr(r.stockValue),
    ]),
  });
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
        "0-15d",
        "16-30d",
        "31-60d",
        "60+d",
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
        r.age0to15,
        r.age16to30,
        r.age31to60,
        r.age60Plus,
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

export {
  downloadDealerLedgerExcel,
  downloadDealerLedgerPdf,
  downloadTransfersRegisterExcel,
  downloadTransfersRegisterPdf,
  downloadReturnsRegisterExcel,
  downloadReturnsRegisterPdf,
  downloadYbcAccountWorkbook,
  downloadYbcReportPdf,
};

