"use client";

import React from "react";
import Image from "next/image";
import { ArrowLeft, Download, Printer, ShieldCheck } from "lucide-react";
import toast from "react-hot-toast";
import { formatInr } from "@/shared/utils/currency";
import { SprintVoucherRecord } from "../purchaseVouchers.schema";
import { downloadSafeVoucherCsv } from "../purchaseVouchers.mapper";

interface OfficialVoucherPrintProps {
  voucher: SprintVoucherRecord;
  onBack?: () => void;
}

export const OfficialVoucherPrint: React.FC<OfficialVoucherPrintProps> = ({
  voucher,
  onBack,
}) => {
  const handleCsvDownload = () => {
    downloadSafeVoucherCsv(voucher);
    toast.success(`Downloaded safe CSV for ${voucher.voucherNumber}`);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-xs print:hidden">
        <div className="flex items-center gap-3">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl border border-slate-300 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Vouchers List</span>
            </button>
          )}
          <span className="text-xs font-black font-mono bg-blue-50 text-blue-800 border border-blue-200 px-2.5 py-1 rounded-lg">
            {voucher.voucherNumber}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCsvDownload}
            className="flex items-center gap-1.5 px-4 py-2 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold rounded-xl border border-slate-300 cursor-pointer"
          >
            <Download className="w-4 h-4 text-blue-600" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Print Official Voucher</span>
          </button>
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm print:border-0 print:shadow-none print:p-2 space-y-6">
        <div className="flex flex-col sm:flex-row justify-between gap-4 border-b border-slate-200 pb-5">
          <div className="space-y-1.5">
            <Image src="/logo.png" alt="Maruthi Motors Yamaha" width={160} height={40} className="h-9 w-auto object-contain" />
            <div className="text-xs font-bold text-slate-900">Maruthi Motors (Authorized Yamaha Main Dealer)</div>
            <div className="text-[11px] text-slate-500">Branch: {voucher.branchName}</div>
          </div>
          <div className="text-left sm:text-right space-y-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>OFFICIAL PURCHASE VOUCHER</span>
            </div>
            <div className="text-sm font-black font-mono text-slate-900">{voucher.voucherNumber}</div>
            <div className="text-[11px] text-slate-500">
              Invoice: <span className="font-mono font-bold text-slate-800">{voucher.supplierInvoiceNo}</span> &bull; Date: {voucher.invoiceDate}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 p-4 rounded-2xl border border-slate-200 text-xs">
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase block">Supplier &amp; Dispatch Plant</span>
            <span className="font-bold text-slate-900">{voucher.supplierName}</span>
            <span className="block text-[11px] text-slate-500">Plant: {voucher.plantLocation} {voucher.partyCode ? `(Code: ${voucher.partyCode})` : ""}</span>
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase block">Receiving Branch</span>
            <span className="font-bold text-slate-900">{voucher.branchName}</span>
            <span className="block text-[11px] text-slate-500">Entry Mode: {voucher.entryMode === "BULK_DISPATCH" ? "Bulk Dispatch" : "Single Entry"}</span>
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase block">Total Units &amp; Invoice URL</span>
            <span className="font-bold text-slate-900">{voucher.totalQuantity} Motorcycles</span>
            <span className="block text-[11px] text-blue-700 truncate">{voucher.invoiceDocumentUrl || "Invoice Ref Recorded"}</span>
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-2xl">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100 text-[10px] font-bold text-slate-600 uppercase">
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
                    <div className="font-bold text-slate-900">{it.modelName}</div>
                    <div className="text-[10px] font-mono text-slate-500">Code: {it.modelCode} {it.specCode ? `| Spec: ${it.specCode}` : ""}</div>
                  </td>
                  <td className="py-2.5 px-3 font-medium text-slate-700">
                    {it.colorName} {it.colorCode ? `(${it.colorCode})` : ""}
                  </td>
                  <td className="py-2.5 px-3 text-center font-bold">{it.quantity}</td>
                  <td className="py-2.5 px-3 text-right font-mono">₹{formatInr(it.grossAmount)}</td>
                  <td className="py-2.5 px-3 text-right font-mono">₹{formatInr(it.gstAmount)}</td>
                  <td className="py-2.5 px-3 text-right font-mono">₹{formatInr(it.cessAmount)}</td>
                  <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">₹{formatInr(it.netAmount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
          <div className="border border-slate-200 rounded-2xl overflow-hidden max-h-64 overflow-y-auto print:max-h-none">
            <table className="w-full text-left text-[11px]">
              <thead className="bg-slate-50 text-[10px] font-bold text-slate-500 uppercase">
                <tr>
                  <th className="py-2 px-3">#</th>
                  <th className="py-2 px-3">Chassis No (VIN)</th>
                  <th className="py-2 px-3">Engine No</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono">
                {voucher.items.flatMap((it) => it.chassisList).map((c, idx) => (
                  <tr key={c.chassisNumber || idx}>
                    <td className="py-1.5 px-3 text-slate-400">{idx + 1}</td>
                    <td className="py-1.5 px-3 font-bold text-blue-900">{c.chassisNumber}</td>
                    <td className="py-1.5 px-3 text-slate-700">{c.engineNumber}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Gross Taxable Value</span>
              <span className="font-mono font-bold">₹{formatInr(voucher.subtotal)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Total GST Amount</span>
              <span className="font-mono font-bold">₹{formatInr(voucher.taxAmount)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Total CESS Amount</span>
              <span className="font-mono font-bold">₹{formatInr(voucher.cessAmount)}</span>
            </div>
            <div className="border-t border-slate-300 pt-2 flex justify-between text-sm font-black text-slate-900">
              <span>Grand Net Total</span>
              <span className="font-mono text-blue-700">₹{formatInr(voucher.grandTotal)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

