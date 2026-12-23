"use client";

import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ArrowLeft, ChevronDown, Download, FileSpreadsheet, FileText } from "lucide-react";
import toast from "react-hot-toast";
import { BUTTON_VARIANTS } from "@/shared/ui/buttonStyles";
import { PaginationBar } from "@/shared/ui/PaginationBar";
import { formatInr, roundInr } from "@/shared/utils/currency";
import { downloadVoucherExcel } from "../purchaseVouchers.mapper";
import { downloadOfficialVoucherPdf } from "../purchaseVouchers.pdf";
import { SprintVoucherRecord } from "../purchaseVouchers.schema";

interface OfficialVoucherPrintProps {
  voucher: SprintVoucherRecord;
  onBack?: () => void;
}

export const OfficialVoucherPrint: React.FC<OfficialVoucherPrintProps> = ({
  voucher,
  onBack,
}) => {
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [reportMenuOpen, setReportMenuOpen] = useState(false);
  const reportMenuRef = useRef<HTMLDivElement>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => {
    setCurrentPage(1);
  }, [voucher.purchaseId]);

  useEffect(() => {
    if (!reportMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (reportMenuRef.current && !reportMenuRef.current.contains(e.target as Node)) {
        setReportMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [reportMenuOpen]);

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

  const mergedRows = voucher.items.flatMap((it) => {
    const qty = Math.max(1, it.quantity || it.chassisList.length || 1);
    const gross = it.unitGross || roundInr((it.grossAmount || 0) / qty);
    const gst = it.unitGst || roundInr((it.gstAmount || 0) / qty);
    const cess = it.unitCess ?? roundInr((it.cessAmount || 0) / qty);
    const net = it.unitNet || roundInr((it.netAmount || 0) / qty);

    return it.chassisList.map((c) => ({
      modelName: it.modelName,
      modelSpec: `${it.modelCode}${it.specCode ? ` / ${it.specCode}` : ""}`,
      color: `${it.colorName || "—"}${it.colorCode ? ` (${it.colorCode})` : ""}`,
      sourceVoucherNumber: c.sourceVoucherNumber,
      sourceInvoiceNo: c.sourceInvoiceNo,
      chassisNumber: c.chassisNumber,
      engineNumber: c.engineNumber,
      keyNumber: c.keyNumber || "",
      batteryNumber: c.batteryNumber || "",
      gross,
      gst,
      cess,
      net,
    }));
  });

  const hasPerUnitRefs =
    (voucher.childVouchers?.length ?? 0) > 1 ||
    new Set(mergedRows.map((r) => r.sourceInvoiceNo).filter(Boolean)).size > 1;

  const totalPages = Math.max(1, Math.ceil(mergedRows.length / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const pagedRows = mergedRows.slice(startIndex, startIndex + pageSize);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200 shadow-xs print:hidden">
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className={`flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-xl cursor-pointer whitespace-nowrap ${BUTTON_VARIANTS.primary}`}
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span>Back to Vouchers List</span>
            </button>
          )}
          <span className="text-xs sm:text-sm font-semibold tabular-nums bg-blue-50 text-blue-800 border border-blue-200 px-2.5 py-1 rounded-lg">
            {voucher.voucherNumber}
          </span>
        </div>

        <div ref={reportMenuRef} className="relative shrink-0">
          <button
            type="button"
            onClick={() => setReportMenuOpen((prev) => !prev)}
            disabled={isExportingPdf}
            aria-expanded={reportMenuOpen}
            aria-label="Report"
            className={`app-dropdown-trigger flex items-center justify-center gap-1.5 px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-medium rounded-xl whitespace-nowrap cursor-pointer ${BUTTON_VARIANTS.secondary}`}
          >
            <Download className={`w-4 h-4 shrink-0 ${isExportingPdf ? "animate-bounce text-blue-600" : "text-slate-500"}`} />
            <span>{isExportingPdf ? "Generating PDF..." : "Report"}</span>
            <ChevronDown
              className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 shrink-0 ${
                reportMenuOpen ? "rotate-180 text-blue-600" : ""
              }`}
            />
          </button>

          {reportMenuOpen && (
            <div className="absolute right-0 top-full mt-1.5 z-50 w-44 bg-white rounded-xl shadow-xl border border-slate-200 p-1.5 space-y-1 animate-in fade-in zoom-in-95 duration-100">
              <button
                type="button"
                onClick={() => {
                  setReportMenuOpen(false);
                  handleExcelDownload();
                }}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 hover:bg-emerald-50 hover:text-emerald-800 transition-colors cursor-pointer text-left"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Excel (.xlsx)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setReportMenuOpen(false);
                  void handlePdfDownload();
                }}
                disabled={isExportingPdf}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 hover:bg-rose-50 hover:text-rose-800 transition-colors cursor-pointer text-left disabled:opacity-50"
              >
                <FileText className="w-4 h-4 text-rose-600 shrink-0" />
                <span>PDF Report</span>
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm print:border-0 print:shadow-none">
        {/* Theme-Matched Light-Blue Header */}
        <div className="bg-gradient-to-r from-[#eff6ff] via-[#f5f9ff] to-[#e0edff] border-b border-blue-200/80 text-[var(--foreground)] px-5 py-4 sm:px-7 sm:py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 [print-color-adjust:exact] [-webkit-print-color-adjust:exact]">
          <div className="flex items-center gap-3.5">
            <div className="bg-white border border-blue-100/90 shadow-2xs rounded-xl px-2.5 py-1.5 shrink-0">
              <Image
                src="/logo.png"
                alt="Maruthi Motors Yamaha"
                width={130}
                height={34}
                className="h-7 w-auto object-contain"
              />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold tracking-wide text-[var(--foreground)]">
                MARUTHI MOTORS YAMAHA
              </h2>
              <p className="text-xs font-medium text-slate-600">
                Official Purchase Voucher — {voucher.voucherNumber}
              </p>
            </div>
          </div>
          <div className="text-left sm:text-right text-xs text-slate-600 space-y-0.5 tabular-nums">
            <div>Date: {voucher.invoiceDate || "—"}</div>
            <div className="font-semibold text-[var(--foreground)]">
              Invoice: {voucher.supplierInvoiceNo}
            </div>
          </div>
        </div>

        <div className="p-4 sm:p-6 space-y-4">
          {/* 4-Card Summary Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
            <div className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Voucher Number
              </div>
              <div className="text-xs sm:text-sm font-bold text-slate-900 mt-0.5 tabular-nums break-words">
                {voucher.voucherNumber}
              </div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Supplier Invoice &amp; Date
              </div>
              <div className="text-xs sm:text-sm font-bold text-slate-900 mt-0.5 tabular-nums break-words">
                {voucher.supplierInvoiceNo} ({voucher.invoiceDate || "—"})
              </div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Dispatch Plant
              </div>
              <div className="text-xs sm:text-sm font-bold text-slate-900 mt-0.5">
                {voucher.plantLocation}
                {voucher.partyCode ? ` (${voucher.partyCode})` : ""}
              </div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Receiving Branch
              </div>
              <div className="text-xs sm:text-sm font-bold text-slate-900 mt-0.5">
                {voucher.branchName} ({voucher.totalQuantity}{" "}
                {voucher.totalQuantity === 1 ? "Unit" : "Units"})
              </div>
            </div>
          </div>

          {/* Supplier & Entry Mode Line */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="space-y-0.5">
              <div className="font-bold text-slate-900 text-sm">
                Supplier: {voucher.supplierName}
              </div>
              <div className="text-slate-600">
                Entry Mode:{" "}
                {voucher.entryMode === "BULK_DISPATCH" ? "Bulk Dispatch" : "Single Entry"}{" "}
                | Status: <span className="font-semibold text-slate-800">{voucher.status}</span>
              </div>
            </div>
            {voucher.invoiceDocumentUrl && (
              <div className="text-xs text-blue-700 font-medium truncate max-w-xs">
                Ref: {voucher.invoiceDocumentUrl}
              </div>
            )}
          </div>

          {/* Merged Single Voucher Units & Tax Breakdown Table */}
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="official-voucher-items-table w-full text-left text-[11px] sm:text-xs border-collapse">
                <thead className="bg-[#1e40af] text-white text-[11px] font-semibold">
                  <tr>
                    <th className="py-2.5 px-2 text-center w-10 whitespace-nowrap">S.No</th>
                    <th className="py-2.5 px-2 whitespace-nowrap">Model / Code / Spec</th>
                    <th className="py-2.5 px-2 whitespace-nowrap">Color</th>
                    {hasPerUnitRefs && (
                      <th className="py-2.5 px-2 whitespace-nowrap">Voucher / Invoice</th>
                    )}
                    <th className="py-2.5 px-2 whitespace-nowrap">Chassis No (VIN)</th>
                    <th className="py-2.5 px-2 whitespace-nowrap">Engine No</th>
                    <th className="py-2.5 px-2 whitespace-nowrap">Key / Battery</th>
                    <th className="py-2.5 px-2 text-right whitespace-nowrap">Gross</th>
                    <th className="py-2.5 px-2 text-right whitespace-nowrap">GST</th>
                    <th className="py-2.5 px-2 text-right whitespace-nowrap">CESS</th>
                    <th className="py-2.5 px-2.5 text-right whitespace-nowrap">Net Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {pagedRows.map((row, idx) => {
                    const keyBat = [
                      row.keyNumber ? `K: ${row.keyNumber}` : null,
                      row.batteryNumber ? `B: ${row.batteryNumber}` : null,
                    ]
                      .filter(Boolean)
                      .join(" • ");
                    return (
                      <tr key={`${row.chassisNumber}-${idx}`} className="even:bg-slate-50/70">
                        <td className="py-2.5 px-2 text-center tabular-nums text-slate-500">
                          {startIndex + idx + 1}
                        </td>
                        <td className="py-2.5 px-2 max-w-[140px]">
                          <div className="font-semibold text-slate-900 leading-snug">{row.modelName}</div>
                          <div className="text-[10.5px] tabular-nums text-slate-500">
                            {row.modelSpec}
                          </div>
                        </td>
                        <td className="official-voucher-color-cell py-2.5 px-2 font-medium text-slate-700 max-w-[125px] leading-snug">
                          {row.color}
                        </td>
                        {hasPerUnitRefs && (
                          <td className="py-2.5 px-2 whitespace-nowrap tabular-nums">
                            <div className="font-semibold text-blue-700 text-[11px]">
                              {row.sourceVoucherNumber || voucher.voucherNumber}
                            </div>
                            {row.sourceInvoiceNo && (
                              <div className="text-[10.5px] text-slate-500">
                                {row.sourceInvoiceNo}
                              </div>
                            )}
                          </td>
                        )}
                        <td className="py-2.5 px-3 tabular-nums font-bold text-slate-900 whitespace-nowrap">
                          {row.chassisNumber}
                        </td>
                        <td className="py-2.5 px-3 tabular-nums text-slate-700 whitespace-nowrap">
                          {row.engineNumber}
                        </td>
                        <td className="py-2.5 px-2.5 tabular-nums text-slate-500 whitespace-nowrap">
                          {keyBat || "—"}
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                          Rs. {formatInr(row.gross)}
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                          Rs. {formatInr(row.gst)}
                        </td>
                        <td className="py-2.5 px-2.5 text-right tabular-nums whitespace-nowrap">
                          Rs. {formatInr(row.cess)}
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums font-bold text-slate-900 whitespace-nowrap">
                          Rs. {formatInr(row.net)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="print:hidden">
              <PaginationBar
                currentPage={safePage}
                totalPages={totalPages}
                pageSize={pageSize}
                onPageChange={setCurrentPage}
                onPageSizeChange={(size) => {
                  setPageSize(size);
                  setCurrentPage(1);
                }}
              />
            </div>
          </div>

          {/* Grand Tax Totals Summary Strip */}
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full min-w-[540px] text-right text-xs border-collapse">
              <thead className="bg-gradient-to-r from-[#eff6ff] via-[#f5f9ff] to-[#e0edff] border-b border-blue-200/80 text-blue-900 text-[11px] font-semibold [print-color-adjust:exact] [-webkit-print-color-adjust:exact]">
                <tr>
                  <th className="py-2.5 px-4">Gross Taxable Value</th>
                  <th className="py-2.5 px-4">Total GST Amount</th>
                  <th className="py-2.5 px-4">Total CESS</th>
                  <th className="py-2.5 px-4">Grand Net Total</th>
                </tr>
              </thead>
              <tbody>
                <tr className="bg-slate-50 font-bold text-slate-900 text-sm tabular-nums">
                  <td className="py-2.5 px-4">Rs. {formatInr(voucher.subtotal)}</td>
                  <td className="py-2.5 px-4">Rs. {formatInr(voucher.taxAmount)}</td>
                  <td className="py-2.5 px-4">Rs. {formatInr(voucher.cessAmount)}</td>
                  <td className="py-2.5 px-4 text-blue-700">
                    Rs. {formatInr(voucher.grandTotal)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-400">
            <span>Maruthi Motors (Authorized Yamaha Main Dealer) - System Generated Report</span>
            <span>{mergedRows.length} Registered Units</span>
          </div>
        </div>
      </div>
    </div>
  );
};
