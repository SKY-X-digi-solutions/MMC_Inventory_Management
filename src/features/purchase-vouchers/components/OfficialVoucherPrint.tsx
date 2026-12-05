"use client";

import React, { useState } from "react";
import Image from "next/image";
import { ArrowLeft, Download, FileSpreadsheet, FileText, ShieldCheck } from "lucide-react";
import toast from "react-hot-toast";
import { formatInr } from "@/shared/utils/currency";
import { BUTTON_VARIANTS } from "@/shared/ui/buttonStyles";
import { SprintVoucherRecord } from "../purchaseVouchers.schema";
import { downloadVoucherExcel } from "../purchaseVouchers.mapper";
import { downloadOfficialVoucherPdf } from "../purchaseVouchers.pdf";

interface OfficialVoucherPrintProps {
  voucher: SprintVoucherRecord;
  onBack?: () => void;
}

export const OfficialVoucherPrint: React.FC<OfficialVoucherPrintProps> = ({
  voucher,
  onBack,
}) => {
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const handleExcelDownload = () => {
    downloadVoucherExcel(voucher);
    toast.success(`Downloaded Excel (.xlsx) for ${voucher.voucherNumber}`);
  };

  const handlePdfDownload = async () => {
    setIsExportingPdf(true);
    try {
      await downloadOfficialVoucherPdf(voucher);
      toast.success(`Downloaded PDF for ${voucher.voucherNumber}`);
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-xs print:hidden">
        <div className="flex items-center gap-3">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className={`flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-xl ${BUTTON_VARIANTS.secondary}`}
            >
              <ArrowLeft className="w-4 h-4 text-blue-600" />
              <span>Back to Vouchers List</span>
            </button>
          )}
          <span className="text-sm font-semibold tabular-nums bg-blue-50 text-blue-800 border border-blue-200 px-2.5 py-1 rounded-lg">
            {voucher.voucherNumber}
          </span>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto overflow-x-auto no-scrollbar [&>button]:whitespace-nowrap [&>button]:shrink-0">
          <button
            type="button"
            onClick={handleExcelDownload}
            className={`flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-xl ${BUTTON_VARIANTS.secondary}`}
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            <span>Export Excel (.xlsx)</span>
          </button>
          <button
            type="button"
            onClick={() => void handlePdfDownload()}
            disabled={isExportingPdf}
            className={`flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-xl ${BUTTON_VARIANTS.primary}`}
          >
            {isExportingPdf ? (
              <Download className="w-4 h-4 animate-bounce" />
            ) : (
              <FileText className="w-4 h-4" />
            )}
            <span>{isExportingPdf ? "Generating PDF..." : "Download PDF"}</span>
          </button>
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-8 shadow-sm print:border-0 print:shadow-none print:p-2 space-y-6">
        <div className="flex flex-col sm:flex-row justify-between gap-4 border-b border-slate-200 pb-5">
          <div className="space-y-1.5">
            <Image src="/logo.png" alt="Maruthi Motors Yamaha" width={160} height={40} className="h-9 w-auto object-contain" />
            <div className="text-sm font-semibold text-slate-900">Maruthi Motors (Authorized Yamaha Main Dealer)</div>
            <div className="text-xs text-slate-500">Branch: {voucher.branchName}</div>
          </div>
          <div className="text-left sm:text-right space-y-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-semibold">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Official Purchase Voucher</span>
            </div>
            <div className="text-base font-bold tabular-nums text-slate-900">{voucher.voucherNumber}</div>
            <div className="text-xs text-slate-500">
              Invoice: <span className="tabular-nums font-semibold text-slate-800">{voucher.supplierInvoiceNo}</span> &bull; Date: {voucher.invoiceDate}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 p-4 rounded-2xl border border-slate-200 text-sm">
          <div>
            <span className="text-xs font-semibold text-slate-500 block">Supplier &amp; Dispatch Plant</span>
            <span className="font-semibold text-slate-900">{voucher.supplierName}</span>
            <span className="block text-xs text-slate-500">Plant: {voucher.plantLocation} {voucher.partyCode ? `(Code: ${voucher.partyCode})` : ""}</span>
          </div>
          <div>
            <span className="text-xs font-semibold text-slate-500 block">Receiving Branch</span>
            <span className="font-semibold text-slate-900">{voucher.branchName}</span>
            <span className="block text-xs text-slate-500">Entry Mode: {voucher.entryMode === "BULK_DISPATCH" ? "Bulk Dispatch" : "Single Entry"}</span>
          </div>
          <div>
            <span className="text-xs font-semibold text-slate-500 block">Total Units &amp; Invoice URL</span>
            <span className="font-semibold text-slate-900">{voucher.totalQuantity} Motorcycles</span>
            <span className="block text-xs text-blue-700 truncate">{voucher.invoiceDocumentUrl || "Invoice Ref Recorded"}</span>
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-2xl">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="bg-slate-100 text-xs font-semibold text-slate-600">
              <tr>
                <th className="py-2.5 px-3">Model / Code / Spec</th>
                <th className="py-2.5 px-3">Color</th>
                <th className="py-2.5 px-3 text-center">Qty</th>
                <th className="py-2.5 px-3 text-right">Gross (INR)</th>
                <th className="py-2.5 px-3 text-right">GST (INR)</th>
                <th className="py-2.5 px-3 text-right">CESS</th>
                <th className="py-2.5 px-3 text-right">Net Total (INR)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {voucher.items.map((it) => (
                <tr key={it.itemId}>
                  <td className="py-2.5 px-3">
                    <div className="font-semibold text-slate-900">{it.modelName}</div>
                    <div className="text-xs tabular-nums text-slate-500">Code: {it.modelCode} {it.specCode ? `| Spec: ${it.specCode}` : ""}</div>
                  </td>
                  <td className="py-2.5 px-3 font-medium text-slate-700">
                    {it.colorName} {it.colorCode ? `(${it.colorCode})` : ""}
                  </td>
                  <td className="py-2.5 px-3 text-center font-semibold">{it.quantity}</td>
                  <td className="py-2.5 px-3 text-right tabular-nums">₹{formatInr(it.grossAmount)}</td>
                  <td className="py-2.5 px-3 text-right tabular-nums">₹{formatInr(it.gstAmount)}</td>
                  <td className="py-2.5 px-3 text-right tabular-nums">₹{formatInr(it.cessAmount)}</td>
                  <td className="py-2.5 px-3 text-right tabular-nums font-semibold text-slate-900">₹{formatInr(it.netAmount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
          <div className="border border-slate-200 rounded-2xl overflow-auto max-h-64 print:max-h-none">
            <table className="w-full text-left text-[13px]">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-500">
                <tr>
                  <th className="py-2 px-3">#</th>
                  <th className="py-2 px-3">Chassis No (VIN)</th>
                  <th className="py-2 px-3">Engine No</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {voucher.items.flatMap((it) => it.chassisList).map((c, idx) => (
                  <tr key={c.chassisNumber || idx}>
                    <td className="py-1.5 px-3 text-slate-400">{idx + 1}</td>
                    <td className="py-1.5 px-3 font-semibold text-blue-900">{c.chassisNumber}</td>
                    <td className="py-1.5 px-3 text-slate-700">{c.engineNumber}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Gross Taxable Value</span>
              <span className="tabular-nums font-semibold">₹{formatInr(voucher.subtotal)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Total GST Amount</span>
              <span className="tabular-nums font-semibold">₹{formatInr(voucher.taxAmount)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Total CESS Amount</span>
              <span className="tabular-nums font-semibold">₹{formatInr(voucher.cessAmount)}</span>
            </div>
            <div className="border-t border-slate-300 pt-2 flex justify-between text-base font-bold text-slate-900">
              <span>Grand Net Total</span>
              <span className="tabular-nums text-blue-700">₹{formatInr(voucher.grandTotal)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

