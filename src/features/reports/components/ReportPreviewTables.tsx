"use client";

import React from "react";
import { ExportDropdown } from "@/shared/ui/ExportDropdown";
import { formatInr } from "@/shared/utils/currency";
import {
  DailyEodMetricKey,
  DailyEodSummary,
  PurchaseGstSummary,
  ReportTabId,
  ReturnReportSummary,
  StockAgingModelRow,
  TransferReportSummary,
  YbcAccountsReportSummary,
} from "../reports.schema";

interface ReportPreviewTablesProps {
  activeReport: ReportTabId;
  stockRows: StockAgingModelRow[];
  purchaseReport: PurchaseGstSummary;
  transferReport: TransferReportSummary;
  returnReport: ReturnReportSummary;
  ybcReport: YbcAccountsReportSummary;
  eodReport: DailyEodSummary;
  onDownloadEodExcel?: (metricKey: DailyEodMetricKey) => void;
  onDownloadEodPdf?: (metricKey: DailyEodMetricKey) => void;
  pageOffset?: number;
}

export const ReportPreviewTables: React.FC<ReportPreviewTablesProps> = ({
  activeReport,
  stockRows,
  purchaseReport,
  transferReport,
  returnReport,
  ybcReport,
  eodReport,
  onDownloadEodExcel,
  onDownloadEodPdf,
  pageOffset = 0,
}) => {
  if (activeReport === "stock-aging") {
    return (
      <div className="reports-table-scroll overflow-x-auto">
        <table className="w-full text-left text-[13px] leading-snug">
          <thead className="bg-[#F8FAFC] text-[13px] font-semibold text-[#64748B] border-b border-[#E2E8F0]">
            <tr>
              <th className="py-3 px-3 w-12 text-center whitespace-nowrap">S.No</th>
              <th className="py-3 px-4">Branch / Model</th>
              <th className="py-3 px-2.5 text-center">Avail</th>
              <th className="py-3 px-2.5 text-center">Transit</th>
              <th className="py-3 px-2.5 text-center">Dealer</th>
              <th className="py-3 px-2.5 text-center">Sold</th>
              <th className="py-3 px-2.5 text-center">0–15d</th>
              <th className="py-3 px-2.5 text-center">16–30d</th>
              <th className="py-3 px-2.5 text-center">31–60d</th>
              <th className="py-3 px-2.5 text-center text-rose-700">60+d</th>
              <th className="py-3 px-4 text-right reports-num-cell">Stock Value</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {stockRows.length === 0 ? (
              <tr>
                <td colSpan={11} className="py-10 text-center text-slate-500">
                  No matching stock records found.
                </td>
              </tr>
            ) : (
              stockRows.map((r, idx) => (
                <tr key={`${r.branchName}_${r.modelCode}`} className="hover:bg-blue-50/40 transition-colors duration-150">
                  <td className="py-3 px-3 w-12 text-center tabular-nums font-medium text-slate-500 whitespace-nowrap">
                    {pageOffset + idx + 1}
                  </td>
                  <td className="py-3 px-4">
                    <div className="reports-inline-meta">
                      <div className="font-semibold text-slate-900">{r.modelName}</div>
                      <span className="hidden reports-inline-sep text-slate-400" aria-hidden="true">&bull;</span>
                      <div className="text-[11px] text-slate-500">
                        {r.modelCode} &bull; {r.branchName}
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-2.5 text-center font-bold text-emerald-700">{r.available}</td>
                  <td className="py-3 px-2.5 text-center text-amber-700 font-semibold">{r.inTransit}</td>
                  <td className="py-3 px-2.5 text-center text-blue-700 font-semibold">{r.withDealer}</td>
                  <td className="py-3 px-2.5 text-center text-slate-600">{r.sold}</td>
                  <td className="py-3 px-2.5 text-center text-slate-700">{r.age0to15}</td>
                  <td className="py-3 px-2.5 text-center text-slate-700">{r.age16to30}</td>
                  <td className="py-3 px-2.5 text-center text-amber-700">{r.age31to60}</td>
                  <td className="py-3 px-2.5 text-center font-bold text-rose-700">{r.age60Plus}</td>
                  <td className="py-3 px-4 text-right reports-num-cell font-semibold tabular-nums text-slate-900">
                    ₹{formatInr(r.stockValue)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    );
  }

  if (activeReport === "purchase-gst") {
    return (
      <div className="reports-table-scroll overflow-x-auto">
        <table className="w-full text-left text-[13px] leading-snug">
          <thead className="bg-[#F8FAFC] text-[13px] font-semibold text-[#64748B] border-b border-[#E2E8F0]">
            <tr>
              <th className="py-3 px-3 w-12 text-center whitespace-nowrap">S.No</th>
              <th className="py-3 px-4">Voucher / Invoice</th>
              <th className="py-3 px-3">Date / Plant</th>
              <th className="py-3 px-3 text-center">Units</th>
              <th className="py-3 px-3 text-right reports-num-cell">Gross Taxable</th>
              <th className="py-3 px-3 text-right reports-num-cell">GST</th>
              <th className="py-3 px-3 text-right reports-num-cell">CESS</th>
              <th className="py-3 px-4 text-right reports-num-cell">Net Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {purchaseReport.vouchers.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-10 text-center text-slate-500">
                  No purchase vouchers found for the selected filter.
                </td>
              </tr>
            ) : (
              purchaseReport.vouchers.map((v, idx) => (
                <tr key={v.purchaseId} className="hover:bg-blue-50/40 transition-colors duration-150">
                  <td className="py-3 px-3 w-12 text-center tabular-nums font-medium text-slate-500 whitespace-nowrap">
                    {pageOffset + idx + 1}
                  </td>
                  <td className="py-3 px-4">
                    <div className="reports-inline-meta">
                      <div className="font-mono font-bold text-blue-700">{v.voucherNumber}</div>
                      <span className="hidden reports-inline-sep text-slate-400" aria-hidden="true">&bull;</span>
                      <div className="text-[11px] text-slate-500">Inv: {v.supplierInvoiceNo}</div>
                    </div>
                  </td>
                  <td className="py-3 px-3">
                    <div className="reports-inline-meta">
                      <div className="font-medium text-slate-800">{v.invoiceDate}</div>
                      <span className="hidden reports-inline-sep text-slate-400" aria-hidden="true">&bull;</span>
                      <div className="text-[11px] text-slate-500">{v.plantLocation}</div>
                    </div>
                  </td>
                  <td className="py-3 px-3 text-center font-bold text-slate-900">{v.totalQuantity}</td>
                  <td className="py-3 px-3 text-right reports-num-cell tabular-nums">₹{formatInr(v.subtotal)}</td>
                  <td className="py-3 px-3 text-right reports-num-cell tabular-nums text-amber-700">₹{formatInr(v.taxAmount)}</td>
                  <td className="py-3 px-3 text-right reports-num-cell tabular-nums">₹{formatInr(v.cessAmount)}</td>
                  <td className="py-3 px-4 text-right reports-num-cell font-bold tabular-nums text-emerald-700">
                    ₹{formatInr(v.grandTotal)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    );
  }

  if (activeReport === "transfers") {
    return (
      <div className="reports-table-scroll overflow-x-auto">
        <table className="w-full text-left text-[13px] leading-snug">
          <thead className="bg-[#F8FAFC] text-[13px] font-semibold text-[#64748B] border-b border-[#E2E8F0]">
            <tr>
              <th className="py-3 px-3 w-12 text-center whitespace-nowrap">S.No</th>
              <th className="py-3 px-4">Challan / Date</th>
              <th className="py-3 px-3">Route</th>
              <th className="py-3 px-3">Type</th>
              <th className="py-3 px-3 text-center">Units</th>
              <th className="py-3 px-3 text-right reports-num-cell">Value</th>
              <th className="py-3 px-4">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {transferReport.transfers.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-10 text-center text-slate-500">
                  No stock transfers found for the selected filter.
                </td>
              </tr>
            ) : (
              transferReport.transfers.map((t, idx) => (
                <tr key={t.transferId} className="hover:bg-blue-50/40 transition-colors duration-150">
                  <td className="py-3 px-3 w-12 text-center tabular-nums font-medium text-slate-500 whitespace-nowrap">
                    {pageOffset + idx + 1}
                  </td>
                  <td className="py-3 px-4">
                    <div className="reports-inline-meta">
                      <div className="font-mono font-bold text-blue-700">{t.challanNumber}</div>
                      <span className="hidden reports-inline-sep text-slate-400" aria-hidden="true">&bull;</span>
                      <div className="text-[11px] text-slate-500">{t.dispatchDate}</div>
                    </div>
                  </td>
                  <td className="py-3 px-3 font-medium text-slate-800">
                    {t.fromBranchName} &rarr; {t.toBranchName || t.toSubDealerName}
                  </td>
                  <td className="py-3 px-3 text-xs text-slate-600">{t.destinationKind.replace("_", " ")}</td>
                  <td className="py-3 px-3 text-center font-bold">{t.totalQuantity}</td>
                  <td className="py-3 px-3 text-right reports-num-cell font-semibold tabular-nums">
                    ₹{formatInr(t.wholesaleTotalAmount)}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        t.status === "COMPLETED"
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {t.status}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    );
  }

  if (activeReport === "returns") {
    return (
      <div className="reports-table-scroll overflow-x-auto">
        <table className="w-full text-left text-[13px] leading-snug">
          <thead className="bg-[#F8FAFC] text-[13px] font-semibold text-[#64748B] border-b border-[#E2E8F0]">
            <tr>
              <th className="py-3 px-3 w-12 text-center whitespace-nowrap">S.No</th>
              <th className="py-3 px-4">Return Note / Date</th>
              <th className="py-3 px-3">Returned From</th>
              <th className="py-3 px-3 text-center">Units</th>
              <th className="py-3 px-3 text-right reports-num-cell">Credit Reversed</th>
              <th className="py-3 px-4">Reason</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {returnReport.returns.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-slate-500">
                  No vehicle returns found for the selected filter.
                </td>
              </tr>
            ) : (
              returnReport.returns.map((r, idx) => (
                <tr key={r.returnId} className="hover:bg-blue-50/40 transition-colors duration-150">
                  <td className="py-3 px-3 w-12 text-center tabular-nums font-medium text-slate-500 whitespace-nowrap">
                    {pageOffset + idx + 1}
                  </td>
                  <td className="py-3 px-4">
                    <div className="reports-inline-meta">
                      <div className="font-mono font-bold text-blue-700">{r.returnNoteNo}</div>
                      <span className="hidden reports-inline-sep text-slate-400" aria-hidden="true">&bull;</span>
                      <div className="text-[11px] text-slate-500">{r.returnDate}</div>
                    </div>
                  </td>
                  <td className="py-3 px-3 font-medium text-slate-800">
                    {r.fromSubDealerName || r.fromBranchName}
                  </td>
                  <td className="py-3 px-3 text-center font-bold">{r.totalQuantity}</td>
                  <td className="py-3 px-3 text-right reports-num-cell font-semibold text-emerald-700 tabular-nums">
                    ₹{formatInr(r.totalCreditAmount)}
                  </td>
                  <td className="py-3 px-4 text-slate-700">{r.reason}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    );
  }

  if (activeReport === "ybc-accounts") {
    return (
      <div className="reports-table-scroll overflow-x-auto">
        <table className="w-full text-left text-[13px] leading-snug">
          <thead className="bg-[#F8FAFC] text-[13px] font-semibold text-[#64748B] border-b border-[#E2E8F0]">
            <tr>
              <th className="py-3 px-3 w-12 text-center whitespace-nowrap">S.No</th>
              <th className="py-3 px-4">YBC / Sub-Dealer</th>
              <th className="py-3 px-3 text-right reports-num-cell">Balance</th>
              <th className="py-3 px-3">Status</th>
              <th className="py-3 px-2.5 text-center">OPEN</th>
              <th className="py-3 px-2.5 text-center">TRA</th>
              <th className="py-3 px-2.5 text-center">RET</th>
              <th className="py-3 px-2.5 text-center">SALE</th>
              <th className="py-3 px-4 text-center">STOCK</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {ybcReport.summaries.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-10 text-center text-slate-500">
                  No YBC dealer accounts match the current filter.
                </td>
              </tr>
            ) : (
              ybcReport.summaries.map((s, idx) => (
                <tr key={s.subDealerId} className="hover:bg-blue-50/40 transition-colors duration-150">
                  <td className="py-3 px-3 w-12 text-center tabular-nums font-medium text-slate-500 whitespace-nowrap">
                    {pageOffset + idx + 1}
                  </td>
                  <td className="py-3 px-4">
                    <div className="reports-inline-meta">
                      <div className="font-bold text-slate-900">{s.dealerName}</div>
                      <span className="hidden reports-inline-sep text-slate-400" aria-hidden="true">&bull;</span>
                      <div className="text-[11px] text-slate-500">
                        {s.dealerCode} &bull; {s.city}
                      </div>
                    </div>
                  </td>
                  <td
                    className={`py-3 px-3 text-right reports-num-cell font-bold tabular-nums ${
                      s.balanceStatus === "RECEIVABLE"
                        ? "text-rose-700"
                        : s.balanceStatus === "EXCESS_PAYABLE"
                        ? "text-emerald-700"
                        : "text-slate-700"
                    }`}
                  >
                    ₹{formatInr(Math.abs(s.closingBalance))}
                  </td>
                  <td className="py-3 px-3">
                    <span
                      className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        s.balanceStatus === "RECEIVABLE"
                          ? "bg-rose-50 text-rose-700"
                          : s.balanceStatus === "EXCESS_PAYABLE"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {s.balanceStatus === "RECEIVABLE"
                        ? "YBC Owes Us"
                        : s.balanceStatus === "EXCESS_PAYABLE"
                        ? "We Owe YBC"
                        : "Settled"}
                    </span>
                  </td>
                  <td className="py-3 px-2.5 text-center">{s.openStock}</td>
                  <td className="py-3 px-2.5 text-center font-semibold text-blue-700">{s.transferredIn}</td>
                  <td className="py-3 px-2.5 text-center font-semibold text-cyan-700">{s.returned}</td>
                  <td className="py-3 px-2.5 text-center font-semibold text-emerald-700">{s.manualSold}</td>
                  <td className="py-3 px-4 text-center font-bold text-slate-900">{s.closingWithDealer}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <div className="reports-table-scroll overflow-x-auto">
      <table className="w-full text-left text-[13px] leading-snug">
        <thead className="bg-[#F8FAFC] text-[13px] font-semibold text-[#64748B] border-b border-[#E2E8F0]">
          <tr>
            <th className="py-3 px-3 w-12 text-center whitespace-nowrap">S.No</th>
            <th className="py-3 px-4">Category</th>
            <th className="py-3 px-3">Metric</th>
            <th className="py-3 px-3 text-center">Units</th>
            <th className="py-3 px-3 text-right reports-num-cell">Amount</th>
            <th className="py-3 px-4">Breakdown</th>
            <th className="py-3 px-2 w-20 text-center whitespace-nowrap">Download</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {eodReport.rows.map((r, idx) => {
            const hasRecords = r.recordCount > 0;
            return (
              <tr key={r.metricKey} className="hover:bg-blue-50/40 transition-colors duration-150">
                <td className="py-3 px-3 w-12 text-center tabular-nums font-medium text-slate-500 whitespace-nowrap">
                  {pageOffset + idx + 1}
                </td>
                <td className="py-3 px-4 font-bold text-blue-700 whitespace-nowrap">{r.category}</td>
                <td className="py-3 px-3 font-semibold text-slate-900">{r.metric}</td>
                <td className="py-3 px-3 text-center font-bold tabular-nums">
                  {r.units > 0 ? r.units : "—"}
                </td>
                <td className="py-3 px-3 text-right reports-num-cell font-semibold tabular-nums text-emerald-700">
                  {r.amount > 0 ? `₹${formatInr(r.amount)}` : "—"}
                </td>
                <td className="py-3 px-4 text-xs text-slate-600">{r.remarks}</td>
                <td className="py-1.5 px-2 w-20 text-center whitespace-nowrap align-middle">
                  <div className="inline-flex items-center justify-center">
                    <ExportDropdown
                      iconOnly
                      disabled={!hasRecords || !onDownloadEodExcel || !onDownloadEodPdf}
                      title="Download"
                      label="Download"
                      excelLabel="Excel (.xlsx)"
                      pdfLabel="PDF (.pdf)"
                      onExportExcel={() => onDownloadEodExcel?.(r.metricKey)}
                      onExportPdf={() => onDownloadEodPdf?.(r.metricKey)}
                    />
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

