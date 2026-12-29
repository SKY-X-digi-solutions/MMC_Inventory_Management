"use client";

import React, { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { SupplierLedgerRow, formatLedgerDate } from "@/features/accounts";
import { ExportDropdown } from "@/shared/ui/ExportDropdown";
import { formatInr, formatSignedInr } from "@/shared/utils/currency";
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
  supplierLedgerRows?: SupplierLedgerRow[];
  transferReport: TransferReportSummary;
  returnReport: ReturnReportSummary;
  ybcReport: YbcAccountsReportSummary;
  eodReport: DailyEodSummary;
  onDownloadModelCsv?: (row: StockAgingModelRow) => void;
  onDownloadModelExcel?: (row: StockAgingModelRow) => void;
  onDownloadModelPdf?: (row: StockAgingModelRow) => void;
  onDownloadEodExcel?: (metricKey: DailyEodMetricKey) => void;
  onDownloadEodPdf?: (metricKey: DailyEodMetricKey) => void;
  pageOffset?: number;
}

export const ReportPreviewTables: React.FC<ReportPreviewTablesProps> = ({
  activeReport,
  stockRows,
  purchaseReport,
  supplierLedgerRows = [],
  transferReport,
  returnReport,
  ybcReport,
  eodReport,
  onDownloadModelCsv,
  onDownloadModelExcel,
  onDownloadModelPdf,
  onDownloadEodExcel,
  onDownloadEodPdf,
  pageOffset = 0,
}) => {
  const [expandedPurchaseLedgerId, setExpandedPurchaseLedgerId] = useState<string | null>(null);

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
              <th className="py-3 px-2 w-20 text-center whitespace-nowrap">Download</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {stockRows.length === 0 ? (
              <tr>
                <td colSpan={12} className="py-10 text-center text-slate-500">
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
                  <td className="py-1.5 px-2 w-20 text-center whitespace-nowrap align-middle">
                    <div className="inline-flex items-center justify-center">
                      <ExportDropdown
                        iconOnly
                        disabled={!onDownloadModelExcel || !onDownloadModelPdf || !onDownloadModelCsv}
                        title={`Download ${r.modelName} report`}
                        label="Download"
                        csvLabel="CSV (.csv)"
                        excelLabel="Excel (.xlsx)"
                        pdfLabel="PDF (.pdf)"
                        onExportCsv={() => onDownloadModelCsv?.(r)}
                        onExportExcel={() => onDownloadModelExcel?.(r)}
                        onExportPdf={() => onDownloadModelPdf?.(r)}
                      />
                    </div>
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

  if (activeReport === "purchase-ledger") {
    return (
      <div className="reports-table-scroll overflow-x-auto">
        <table className="w-full text-left text-[13px] leading-snug min-w-[940px]">
          <thead className="bg-[#F8FAFC] text-[13px] font-semibold text-[#64748B] border-b border-[#E2E8F0]">
            <tr>
              <th className="py-3 px-2 w-9" />
              <th className="py-3 px-3 w-12 text-center whitespace-nowrap">S.No</th>
              <th className="py-3 px-3 whitespace-nowrap">Date</th>
              <th className="py-3 px-4">Particular</th>
              <th className="py-3 px-3 text-center whitespace-nowrap">Units</th>
              <th className="py-3 px-3 whitespace-nowrap">Voucher / Invoice</th>
              <th className="py-3 px-3 whitespace-nowrap">Plant</th>
              <th className="py-3 px-3 text-right reports-num-cell bg-amber-50 text-amber-800">Debit (Paid)</th>
              <th className="py-3 px-3 text-right reports-num-cell bg-blue-50 text-blue-800">Credit (Billed)</th>
              <th className="py-3 px-4 text-right reports-num-cell">Balance</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {supplierLedgerRows.length === 0 ? (
              <tr>
                <td colSpan={10} className="py-10 text-center text-slate-500">
                  No OEM purchase ledger entries found for the selected filter.
                </td>
              </tr>
            ) : (
              supplierLedgerRows.map((r, idx) => {
                const unitCount = r.chassisItems?.length || r.quantity || 0;
                const expandable = Boolean(
                  (r.chassisItems && r.chassisItems.length > 0) ||
                    (r.txType === "VEHICLE_PURCHASE" && r.chassisNumber)
                );
                const isExpanded = expandedPurchaseLedgerId === r.entryId;
                return (
                  <React.Fragment key={r.entryId}>
                    <tr
                      onClick={
                        expandable
                          ? () =>
                              setExpandedPurchaseLedgerId((prev) =>
                                prev === r.entryId ? null : r.entryId
                              )
                          : undefined
                      }
                      className={`transition-colors duration-150 ${
                        expandable ? "cursor-pointer hover:bg-blue-50/50" : "hover:bg-blue-50/40"
                      } ${isExpanded ? "bg-blue-50/60" : ""}`}
                    >
                      <td className="py-3 px-2 text-center text-slate-500">
                        {expandable ? (
                          isExpanded ? (
                            <ChevronDown className="w-4 h-4 text-blue-600 inline-block" />
                          ) : (
                            <ChevronRight className="w-4 h-4 text-slate-400 inline-block" />
                          )
                        ) : null}
                      </td>
                      <td className="py-3 px-3 w-12 text-center tabular-nums font-medium text-slate-500 whitespace-nowrap">
                        {pageOffset + idx + 1}
                      </td>
                      <td className="py-3 px-3 text-slate-600 tabular-nums whitespace-nowrap">
                        {formatLedgerDate(r.entryDate)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900 flex flex-wrap items-center gap-2">
                          <span
                            className={
                              expandable
                                ? "text-blue-900 underline decoration-blue-300 underline-offset-2"
                                : ""
                            }
                          >
                            {r.description}
                          </span>
                          {expandable && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-100 text-blue-700">
                              {isExpanded ? "Hide chassis" : "View chassis"}
                            </span>
                          )}
                        </div>
                        {r.gstAmount ? (
                          <div className="text-[11px] text-slate-500">
                            Gross ₹{formatInr(r.grossAmount || 0)} + GST ₹{formatInr(r.gstAmount)}
                            {r.cessAmount ? ` + CESS ₹${formatInr(r.cessAmount)}` : ""}
                          </div>
                        ) : null}
                      </td>
                      <td className="py-3 px-3 text-center font-bold text-slate-900 tabular-nums whitespace-nowrap">
                        {unitCount > 0 ? unitCount : "—"}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="font-mono font-bold text-blue-700 text-xs">{r.voucherNo}</div>
                        <div className="text-[11px] font-mono text-slate-500">
                          {r.referenceNo || r.supplierInvoiceNo || "—"}
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                          {r.plantLocation}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right reports-num-cell tabular-nums font-semibold text-amber-600 bg-amber-50/30">
                        {r.debit ? `₹${formatInr(r.debit)}` : ""}
                      </td>
                      <td className="py-3 px-3 text-right reports-num-cell tabular-nums font-semibold text-blue-700 bg-blue-50/30">
                        {r.credit ? `₹${formatInr(r.credit)}` : ""}
                      </td>
                      <td
                        className={`py-3 px-4 text-right reports-num-cell tabular-nums font-bold ${
                          r.balance < 0
                            ? "text-red-600"
                            : r.balance > 0
                            ? "text-emerald-700"
                            : "text-slate-700"
                        }`}
                      >
                        {formatSignedInr(r.balance)}
                      </td>
                    </tr>
                    {isExpanded && expandable && (
                      <tr className="bg-slate-50/90">
                        <td colSpan={10} className="p-3 sm:p-4 border-b border-blue-200/70">
                          <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
                            <table className="w-full text-left text-[11.5px] min-w-[740px]">
                              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                                <tr>
                                  <th className="py-2 px-2.5 w-10 text-center">#</th>
                                  <th className="py-2 px-2.5">Model</th>
                                  <th className="py-2 px-2.5">Code</th>
                                  <th className="py-2 px-2.5">Color</th>
                                  <th className="py-2 px-2.5">Chassis No.</th>
                                  <th className="py-2 px-2.5">Engine No.</th>
                                  <th className="py-2 px-2.5 text-right">Gross</th>
                                  <th className="py-2 px-2.5 text-right">GST (18%)</th>
                                  <th className="py-2 px-2.5 text-right">Net</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {(r.chassisItems && r.chassisItems.length > 0
                                  ? r.chassisItems
                                  : [
                                      {
                                        chassisNumber: r.chassisNumber || "—",
                                        engineNumber: r.engineNumber || "—",
                                        modelCode: r.modelCode || "—",
                                        modelName: r.modelName || "—",
                                        colorName: "—",
                                        grossAmount: r.grossAmount || 0,
                                        gstAmount: r.gstAmount || 0,
                                        cessAmount: r.cessAmount || 0,
                                        netAmount: r.netAmount || r.credit,
                                      },
                                    ]
                                ).map((c, cIdx) => (
                                  <tr key={`${c.chassisNumber}-${cIdx}`}>
                                    <td className="py-1.5 px-2.5 text-center text-slate-400 tabular-nums">
                                      {cIdx + 1}
                                    </td>
                                    <td className="py-1.5 px-2.5 font-semibold text-slate-900">
                                      {c.modelName}
                                    </td>
                                    <td className="py-1.5 px-2.5 font-mono text-blue-700 font-semibold">
                                      {c.modelCode}
                                    </td>
                                    <td className="py-1.5 px-2.5 text-slate-600">
                                      {c.colorName || "—"}
                                    </td>
                                    <td className="py-1.5 px-2.5 font-mono font-bold text-slate-900">
                                      {c.chassisNumber}
                                    </td>
                                    <td className="py-1.5 px-2.5 font-mono text-slate-600">
                                      {c.engineNumber || "—"}
                                    </td>
                                    <td className="py-1.5 px-2.5 text-right tabular-nums">
                                      ₹{formatInr(c.grossAmount)}
                                    </td>
                                    <td className="py-1.5 px-2.5 text-right tabular-nums text-amber-700">
                                      ₹{formatInr(c.gstAmount)}
                                    </td>
                                    <td className="py-1.5 px-2.5 text-right tabular-nums font-bold text-emerald-700">
                                      ₹{formatInr(c.netAmount)}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })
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

