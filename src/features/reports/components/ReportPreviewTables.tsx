"use client";

import React from "react";
import { formatInr } from "@/shared/utils/currency";
import {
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
}

export const ReportPreviewTables: React.FC<ReportPreviewTablesProps> = ({
  activeReport,
  stockRows,
  purchaseReport,
  transferReport,
  returnReport,
  ybcReport,
  eodReport,
}) => {
  if (activeReport === "stock-aging") {
    return (
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs sm:text-[13px]">
          <thead className="bg-slate-50 text-xs font-semibold text-slate-600 border-b border-slate-200">
            <tr>
              <th className="py-3 px-4">Branch / Model</th>
              <th className="py-3 px-2.5 text-center">Avail</th>
              <th className="py-3 px-2.5 text-center">Transit</th>
              <th className="py-3 px-2.5 text-center">Dealer</th>
              <th className="py-3 px-2.5 text-center">Sold</th>
              <th className="py-3 px-2.5 text-center">0–15d</th>
              <th className="py-3 px-2.5 text-center">16–30d</th>
              <th className="py-3 px-2.5 text-center">31–60d</th>
              <th className="py-3 px-2.5 text-center text-rose-700">60+d</th>
              <th className="py-3 px-4 text-right">Stock Value</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {stockRows.length === 0 ? (
              <tr>
                <td colSpan={10} className="py-10 text-center text-slate-500">
                  No matching stock records found.
                </td>
              </tr>
            ) : (
              stockRows.map((r) => (
                <tr key={`${r.branchName}_${r.modelCode}`} className="hover:bg-blue-50/30">
                  <td className="py-3 px-4">
                    <div className="font-semibold text-slate-900">{r.modelName}</div>
                    <div className="text-[11px] text-slate-500">
                      {r.modelCode} &bull; {r.branchName}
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
                  <td className="py-3 px-4 text-right font-semibold tabular-nums text-slate-900">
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
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs sm:text-[13px]">
          <thead className="bg-slate-50 text-xs font-semibold text-slate-600 border-b border-slate-200">
            <tr>
              <th className="py-3 px-4">Voucher / Invoice</th>
              <th className="py-3 px-3">Date / Plant</th>
              <th className="py-3 px-3 text-center">Units</th>
              <th className="py-3 px-3 text-right">Gross Taxable</th>
              <th className="py-3 px-3 text-right">GST</th>
              <th className="py-3 px-3 text-right">CESS</th>
              <th className="py-3 px-4 text-right">Net Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {purchaseReport.vouchers.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-10 text-center text-slate-500">
                  No purchase vouchers found for the selected filter.
                </td>
              </tr>
            ) : (
              purchaseReport.vouchers.map((v) => (
                <tr key={v.purchaseId} className="hover:bg-blue-50/30">
                  <td className="py-3 px-4">
                    <div className="font-mono font-bold text-blue-700">{v.voucherNumber}</div>
                    <div className="text-[11px] text-slate-500">Inv: {v.supplierInvoiceNo}</div>
                  </td>
                  <td className="py-3 px-3">
                    <div className="font-medium text-slate-800">{v.invoiceDate}</div>
                    <div className="text-[11px] text-slate-500">{v.plantLocation}</div>
                  </td>
                  <td className="py-3 px-3 text-center font-bold text-slate-900">{v.totalQuantity}</td>
                  <td className="py-3 px-3 text-right tabular-nums">₹{formatInr(v.subtotal)}</td>
                  <td className="py-3 px-3 text-right tabular-nums text-amber-700">₹{formatInr(v.taxAmount)}</td>
                  <td className="py-3 px-3 text-right tabular-nums">₹{formatInr(v.cessAmount)}</td>
                  <td className="py-3 px-4 text-right font-bold tabular-nums text-emerald-700">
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
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs sm:text-[13px]">
          <thead className="bg-slate-50 text-xs font-semibold text-slate-600 border-b border-slate-200">
            <tr>
              <th className="py-3 px-4">Challan / Date</th>
              <th className="py-3 px-3">Route</th>
              <th className="py-3 px-3">Type</th>
              <th className="py-3 px-3 text-center">Units</th>
              <th className="py-3 px-3 text-right">Value</th>
              <th className="py-3 px-4">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {transferReport.transfers.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-slate-500">
                  No stock transfers found for the selected filter.
                </td>
              </tr>
            ) : (
              transferReport.transfers.map((t) => (
                <tr key={t.transferId} className="hover:bg-blue-50/30">
                  <td className="py-3 px-4">
                    <div className="font-mono font-bold text-blue-700">{t.challanNumber}</div>
                    <div className="text-[11px] text-slate-500">{t.dispatchDate}</div>
                  </td>
                  <td className="py-3 px-3 font-medium text-slate-800">
                    {t.fromBranchName} &rarr; {t.toBranchName || t.toSubDealerName}
                  </td>
                  <td className="py-3 px-3 text-xs text-slate-600">{t.destinationKind.replace("_", " ")}</td>
                  <td className="py-3 px-3 text-center font-bold">{t.totalQuantity}</td>
                  <td className="py-3 px-3 text-right font-semibold tabular-nums">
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
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs sm:text-[13px]">
          <thead className="bg-slate-50 text-xs font-semibold text-slate-600 border-b border-slate-200">
            <tr>
              <th className="py-3 px-4">Return Note / Date</th>
              <th className="py-3 px-3">Returned From</th>
              <th className="py-3 px-3 text-center">Units</th>
              <th className="py-3 px-3 text-right">Credit Reversed</th>
              <th className="py-3 px-4">Reason</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {returnReport.returns.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-10 text-center text-slate-500">
                  No vehicle returns found for the selected filter.
                </td>
              </tr>
            ) : (
              returnReport.returns.map((r) => (
                <tr key={r.returnId} className="hover:bg-blue-50/30">
                  <td className="py-3 px-4">
                    <div className="font-mono font-bold text-blue-700">{r.returnNoteNo}</div>
                    <div className="text-[11px] text-slate-500">{r.returnDate}</div>
                  </td>
                  <td className="py-3 px-3 font-medium text-slate-800">
                    {r.fromSubDealerName || r.fromBranchName}
                  </td>
                  <td className="py-3 px-3 text-center font-bold">{r.totalQuantity}</td>
                  <td className="py-3 px-3 text-right font-semibold text-emerald-700 tabular-nums">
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
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs sm:text-[13px]">
          <thead className="bg-slate-50 text-xs font-semibold text-slate-600 border-b border-slate-200">
            <tr>
              <th className="py-3 px-4">YBC / Sub-Dealer</th>
              <th className="py-3 px-3 text-right">Balance</th>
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
                <td colSpan={8} className="py-10 text-center text-slate-500">
                  No YBC dealer accounts match the current filter.
                </td>
              </tr>
            ) : (
              ybcReport.summaries.map((s) => (
                <tr key={s.subDealerId} className="hover:bg-blue-50/30">
                  <td className="py-3 px-4">
                    <div className="font-bold text-slate-900">{s.dealerName}</div>
                    <div className="text-[11px] text-slate-500">
                      {s.dealerCode} &bull; {s.city}
                    </div>
                  </td>
                  <td
                    className={`py-3 px-3 text-right font-bold tabular-nums ${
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
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs sm:text-[13px]">
        <thead className="bg-slate-50 text-xs font-semibold text-slate-600 border-b border-slate-200">
          <tr>
            <th className="py-3 px-4">Category</th>
            <th className="py-3 px-3">Metric</th>
            <th className="py-3 px-3 text-center">Units</th>
            <th className="py-3 px-3 text-right">Amount</th>
            <th className="py-3 px-4">Breakdown</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {eodReport.rows.map((r, idx) => (
            <tr key={`${r.category}-${idx}`} className="hover:bg-blue-50/30">
              <td className="py-3 px-4 font-bold text-blue-700 whitespace-nowrap">{r.category}</td>
              <td className="py-3 px-3 font-semibold text-slate-900">{r.metric}</td>
              <td className="py-3 px-3 text-center font-bold tabular-nums">
                {r.units > 0 ? r.units : "—"}
              </td>
              <td className="py-3 px-3 text-right font-semibold tabular-nums text-emerald-700">
                {r.amount > 0 ? `₹${formatInr(r.amount)}` : "—"}
              </td>
              <td className="py-3 px-4 text-xs text-slate-600">{r.remarks}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

