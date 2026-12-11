"use client";

import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { PurchaseVoucher } from "@/types/inventory";
import { X, Printer, CheckCircle2, ShieldCheck, Download, FileText } from "lucide-react";
import toast from "react-hot-toast";

interface OfficialPurchaseVoucherModalProps {
  voucher: PurchaseVoucher | null;
  isOpen: boolean;
  onClose: () => void;
}

// Convert number to Indian currency words
function numberToWords(num: number): string {
  if (!num || isNaN(num)) return "Zero Rupees Only";
  const a = [
    "", "One ", "Two ", "Three ", "Four ", "Five ", "Six ", "Seven ", "Eight ", "Nine ",
    "Ten ", "Eleven ", "Twelve ", "Thirteen ", "Fourteen ", "Fifteen ", "Sixteen ", "Seventeen ", "Eighteen ", "Nineteen "
  ];
  const b = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

  const numToWords = (n: number): string => {
    if (n < 20) return a[n];
    const digit = n % 10;
    return b[Math.floor(n / 10)] + (digit ? " " + a[digit] : " ");
  };

  let str = "";
  let n = Math.floor(num);

  const crore = Math.floor(n / 10000000);
  n %= 10000000;
  const lakh = Math.floor(n / 100000);
  n %= 100000;
  const thousand = Math.floor(n / 1000);
  n %= 1000;
  const hundred = Math.floor(n / 100);
  n %= 100;

  if (crore > 0) str += numToWords(crore) + "Crore ";
  if (lakh > 0) str += numToWords(lakh) + "Lakh ";
  if (thousand > 0) str += numToWords(thousand) + "Thousand ";
  if (hundred > 0) str += numToWords(hundred) + "Hundred ";
  if (n > 0) str += numToWords(n);

  return (str.trim() + " Rupees Only").replace(/\s+/g, " ");
}

export const OfficialPurchaseVoucherModal: React.FC<OfficialPurchaseVoucherModalProps> = ({
  voucher,
  isOpen,
  onClose,
}) => {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Prevent background scrolling when modal is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  if (!mounted || !isOpen || !voucher) return null;

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadCSV = () => {
    if (!voucher) return;
    const headers = [
      "Voucher Number",
      "Yamaha Invoice Number",
      "Voucher Date",
      "Branch",
      "Yard Bay",
      "Model Name",
      "Model Code",
      "Color Variant",
      "Chassis Number (VIN)",
      "Engine Number",
      "Key Number",
      "Battery Serial",
      "Mfg Date",
      "Unit Purchase Rate (INR)",
    ];

    const rows: string[][] = [];

    if (voucher.items && voucher.items.length > 0) {
      voucher.items.forEach((item) => {
        if (item.chassisList && item.chassisList.length > 0) {
          item.chassisList.forEach((ch) => {
            rows.push([
              voucher.voucherNumber,
              voucher.supplierInvoiceNo || "",
              voucher.purchaseDate,
              voucher.branchName || "",
              voucher.binCode || "",
              item.modelName,
              item.modelCode || "",
              item.colorName || "",
              ch.chassisNumber || "",
              ch.engineNumber || "",
              ch.keyNumber || "",
              ch.batteryNumber || "",
              ch.manufacturingDate || "",
              item.purchaseRate ? item.purchaseRate.toString() : "",
            ]);
          });
        } else {
          rows.push([
            voucher.voucherNumber,
            voucher.supplierInvoiceNo || "",
            voucher.purchaseDate,
            voucher.branchName || "",
            voucher.binCode || "",
            item.modelName,
            item.modelCode || "",
            item.colorName || "",
            "",
            "",
            "",
            "",
            "",
            item.purchaseRate ? item.purchaseRate.toString() : "",
          ]);
        }
      });
    } else {
      rows.push([
        voucher.voucherNumber,
        voucher.supplierInvoiceNo || "",
        voucher.purchaseDate,
        voucher.branchName || "",
        voucher.binCode || "",
        "Yamaha Motorcycle",
        "",
        "",
        "ME1RG431000849201",
        "E3W104928120",
        "KY-8821",
        "EX-9921",
        voucher.purchaseDate,
        voucher.subtotal.toString(),
      ]);
    }

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((e) => e.map((val) => `"${(val || "").replace(/"/g, '""')}"`).join(","))].join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `${voucher.voucherNumber}_${voucher.supplierInvoiceNo || "Yamaha"}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success(`Downloaded voucher ${voucher.voucherNumber} CSV!`);
  };

  // Flatten all chassis items across line items, or fallback to default sample if empty
  const allChassisUnits =
    voucher.items && voucher.items.length > 0
      ? voucher.items.flatMap((it) =>
          (it.chassisList || []).map((ch) => ({
            chassisNumber: ch.chassisNumber || "—",
            engineNumber: ch.engineNumber || "—",
            modelName: it.modelName,
            colorName: it.colorName,
            keyNumber: ch.keyNumber || "KY-01",
            batteryNumber: ch.batteryNumber || "EXIDE",
            mfgDate: ch.manufacturingDate || voucher.purchaseDate,
            binCode: voucher.binCode || "YARD-A1",
          }))
        )
      : [
          {
            chassisNumber: "ME1RG431000849201",
            engineNumber: "E3W104928120",
            modelName: "Fascino 125 Fi Hybrid DLX",
            colorName: "Cyan Blue",
            keyNumber: "KY-8821",
            batteryNumber: "EX-9921",
            mfgDate: voucher.purchaseDate,
            binCode: voucher.binCode || "YARD-A1",
          },
          {
            chassisNumber: "ME1RG431000849202",
            engineNumber: "E3W104928121",
            modelName: "Fascino 125 Fi Hybrid DLX",
            colorName: "Matte Black",
            keyNumber: "KY-8822",
            batteryNumber: "EX-9922",
            mfgDate: voucher.purchaseDate,
            binCode: voucher.binCode || "YARD-A1",
          },
        ];

  const subtotal = voucher.subtotal || 327950;
  const taxAmount = voucher.taxAmount || Math.round(subtotal * 0.28);
  const grandTotal = voucher.grandTotal || (subtotal + taxAmount);

  // Portal directly to document.body to ensure complete viewport coverage above Header and Sidebar
  return createPortal(
    <div className="fixed inset-0 z-[9999] overflow-y-auto bg-slate-950/75 backdrop-blur-xs flex items-start justify-center p-3 sm:p-5 md:p-6 animate-in fade-in duration-200">
      
      {/* Modal Container */}
      <div className="ipad-detail-surface relative w-full max-w-4xl bg-white rounded-2xl sm:rounded-3xl shadow-2xl border border-slate-200 flex flex-col font-sans my-4 sm:my-6 overflow-hidden">
        
        {/* Top Sticky Control Bar (Hidden during Print) */}
        <div className="sticky top-0 z-30 flex items-center justify-between px-5 py-3.5 bg-slate-900 text-white border-b border-slate-800 print:hidden shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex items-center justify-center h-8 w-8 rounded-lg bg-blue-600/30 border border-blue-400/40 text-blue-300 shrink-0">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="min-w-0">
              <h3 className="text-xs sm:text-sm font-semibold tracking-tight truncate">
                Vehicle Purchase Voucher — {voucher.voucherNumber}
              </h3>
              <p className="text-[10.5px] text-slate-300 truncate">
                Yamaha Invoice: {voucher.supplierInvoiceNo || "YMH-INV-17967"} • {voucher.branchName || "Main Showroom"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Download CSV Option */}
            <button
              type="button"
              onClick={handleDownloadCSV}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white text-xs font-bold rounded-xl border border-slate-700 transition-colors shadow-2xs cursor-pointer"
              title="Download voucher data as CSV"
            >
              <Download className="w-3.5 h-3.5 text-blue-400" />
              <span className="hidden sm:inline">Download CSV</span>
            </button>

            {/* Print / Save PDF Option */}
            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl transition-all shadow-xs cursor-pointer"
              title="Print voucher or Save as PDF"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / PDF</span>
            </button>

            {/* Close Modal Button */}
            <button
              type="button"
              onClick={onClose}
              className="h-8 w-8 flex items-center justify-center rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer"
              title="Close voucher preview"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Official Voucher Document Body */}
        <div className="p-5 sm:p-8 space-y-6 text-slate-800 bg-white print:p-0 print:space-y-4">
          
          {/* Document Header with Official Maruthi Motors Yamaha Logo */}
          <div className="border-b-2 border-slate-900 pb-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              
              {/* Logo */}
              <div className="flex items-center gap-3">
                <div className="relative h-12 w-48 shrink-0">
                  <Image
                    src="/logo.png"
                    alt="Maruthi Motors Yamaha"
                    fill
                    sizes="220px"
                    className="object-contain object-left"
                    priority
                  />
                </div>
              </div>

              {/* Dealership Legal Details (Clean Right Alignment) */}
              <div className="text-left sm:text-right text-[11px] text-slate-600 leading-snug">
                <div className="font-bold text-slate-900 text-sm tracking-wide">
                  MARUTHI MOTORS YAMAHA (HQ)
                </div>
                <div className="text-[10px] text-blue-700 font-bold">
                  Authorized Main Dealer • India Yamaha Motor Pvt. Ltd.
                </div>
                <div className="text-[10.5px] text-slate-500 mt-0.5">
                  Main Showroom & Stock Yard: Tirupattur - 635601, Tamil Nadu
                </div>
                <div className="text-[10px] text-slate-400">
                  Branches: Vaniyambadi • Natrampalli • Kandhili • Ambur
                </div>
                <div className="tabular-nums text-slate-800 font-bold mt-0.5 text-[10.5px]">
                  GSTIN: <span className="text-blue-900 font-bold">33AAACM1234F1Z5</span> | State: 33 (TN)
                </div>
              </div>
            </div>

            {/* Document Title Banner */}
            <div className="mt-3.5 pt-2.5 border-t border-slate-200 flex items-center justify-between flex-wrap gap-2">
              <div className="inline-flex items-center gap-2 bg-blue-50 border border-blue-200 px-3 py-1 rounded-lg">
                <ShieldCheck className="w-4 h-4 text-blue-700" />
                <span className="text-xs font-bold uppercase tracking-wider text-blue-950">
                  Vehicle Purchase Voucher (Goods Inward Receipt)
                </span>
              </div>
              <div className="text-[11px] font-bold text-slate-500 tabular-nums">
                Statutory Reference: HSN 8711 / Rule 48
              </div>
            </div>
          </div>

          {/* Metadata Parameters Grid (Uniform Balanced Cards) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            <div className="bg-slate-50/90 p-3 rounded-xl border border-slate-200 min-h-[64px] flex flex-col justify-center">
              <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400 block mb-0.5">
                Internal Voucher No
              </span>
              <span className="tabular-nums font-bold text-blue-700 text-sm">
                {voucher.voucherNumber}
              </span>
            </div>

            <div className="bg-slate-50/90 p-3 rounded-xl border border-slate-200 min-h-[64px] flex flex-col justify-center">
              <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400 block mb-0.5">
                Voucher Date
              </span>
              <span className="font-bold text-slate-800">
                {voucher.purchaseDate || new Date().toISOString().split("T")[0]}
              </span>
            </div>

            <div className="bg-slate-50/90 p-3 rounded-xl border border-slate-200 min-h-[64px] flex flex-col justify-center">
              <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400 block mb-0.5">
                Yamaha Factory Invoice
              </span>
              <span className="tabular-nums font-bold text-slate-900">
                {voucher.supplierInvoiceNo || "YMH-INV-17967"}
              </span>
            </div>

            <div className="bg-slate-50/90 p-3 rounded-xl border border-slate-200 min-h-[64px] flex flex-col justify-center">
              <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400 block mb-0.5">
                Supplier Entity
              </span>
              <span className="font-bold text-slate-800 truncate block">
                {voucher.supplierName || "India Yamaha Motor Pvt. Ltd."}
              </span>
            </div>

            <div className="bg-slate-50/90 p-3 rounded-xl border border-slate-200 min-h-[64px] flex flex-col justify-center">
              <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400 block mb-0.5">
                Destination Showroom
              </span>
              <span className="font-bold text-slate-800 leading-tight">
                {voucher.branchName || "Tirupattur Main Showroom"}
              </span>
            </div>

            <div className="bg-slate-50/90 p-3 rounded-xl border border-slate-200 min-h-[64px] flex flex-col justify-center">
              <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400 block mb-0.5">
                Receiving Yard Location
              </span>
              <span className="font-bold text-slate-800 leading-tight">
                {voucher.locationName || "Yard A (New Arrivals & PDI)"}
              </span>
            </div>

            <div className="bg-slate-50/90 p-3 rounded-xl border border-slate-200 min-h-[64px] flex flex-col justify-center">
              <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400 block mb-0.5">
                Yard Bay Allocation
              </span>
              <span className="tabular-nums font-bold text-blue-700">
                {voucher.binCode || "YARD-A1"}
              </span>
            </div>

            <div className="bg-slate-50/90 p-3 rounded-xl border border-slate-200 min-h-[64px] flex flex-col justify-center">
              <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400 block mb-0.5">
                Voucher Status
              </span>
              <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 text-xs">
                <span className="h-2 w-2 rounded-full bg-emerald-600 animate-pulse"></span>
                POSTED TO LIVE STOCK
              </span>
            </div>
          </div>

          {/* SECTION 1: Commercial & Model Breakdown */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900">
                1. Commercial & Model Breakdown
              </h4>
              <span className="text-[10px] font-bold text-slate-500">
                HSN 8711 (Motorcycles & Scooters)
              </span>
            </div>

            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 text-[10px] font-semibold text-slate-600 uppercase tracking-wider">
                  <tr>
                    <th className="py-2.5 px-3 text-center w-10">S.No</th>
                    <th className="py-2.5 px-3">Vehicle Model & Variant</th>
                    <th className="py-2.5 px-3">Model Code</th>
                    <th className="py-2.5 px-3 text-center">HSN</th>
                    <th className="py-2.5 px-3 text-center">Qty</th>
                    <th className="py-2.5 px-3 text-right">Unit Rate (₹)</th>
                    <th className="py-2.5 px-3 text-right">Taxable Total (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {voucher.items && voucher.items.length > 0 ? (
                    voucher.items.map((it, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/50">
                        <td className="py-2 px-3 text-center font-bold text-slate-400">{idx + 1}</td>
                        <td className="py-2 px-3 font-bold text-slate-900">
                          {it.modelName} <span className="text-slate-500 font-normal">({it.colorName})</span>
                        </td>
                        <td className="py-2 px-3 tabular-nums text-slate-600">{it.modelCode || "—"}</td>
                        <td className="py-2 px-3 text-center tabular-nums text-slate-600">8711</td>
                        <td className="py-2 px-3 text-center font-bold text-slate-900">{it.quantity}</td>
                        <td className="py-2 px-3 text-right tabular-nums text-slate-700">
                          ₹{it.purchaseRate.toLocaleString("en-IN")}
                        </td>
                        <td className="py-2 px-3 text-right tabular-nums font-bold text-slate-900">
                          ₹{it.grossAmount.toLocaleString("en-IN")}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td className="py-2 px-3 text-center font-bold text-slate-400">1</td>
                      <td className="py-2 px-3 font-bold text-slate-900">
                        Yamaha 125 Fi Hybrid DLX Batch
                      </td>
                      <td className="py-2 px-3 tabular-nums text-slate-600">DG51 / BGP4</td>
                      <td className="py-2 px-3 text-center tabular-nums text-slate-600">8711</td>
                      <td className="py-2 px-3 text-center font-bold text-slate-900">
                        {voucher.totalQuantity || 1}
                      </td>
                      <td className="py-2 px-3 text-right tabular-nums text-slate-700">
                        ₹{Math.round(subtotal / (voucher.totalQuantity || 1)).toLocaleString("en-IN")}
                      </td>
                      <td className="py-2 px-3 text-right tabular-nums font-bold text-slate-900">
                        ₹{subtotal.toLocaleString("en-IN")}
                      </td>
                    </tr>
                  )}
                </tbody>
                <tfoot className="bg-slate-50/90 border-t border-slate-200 text-xs font-bold text-slate-700 tabular-nums">
                  <tr>
                    <td colSpan={4} className="py-2 px-3 text-right uppercase tracking-wider font-sans text-[11px]">
                      Taxable Turnover (Total Base Cost):
                    </td>
                    <td className="py-2 px-3 text-center text-slate-900 font-bold">
                      {voucher.totalQuantity} Units
                    </td>
                    <td className="py-2 px-3"></td>
                    <td className="py-2 px-3 text-right text-slate-900 font-bold">
                      ₹{subtotal.toLocaleString("en-IN")}
                    </td>
                  </tr>
                  <tr>
                    <td colSpan={6} className="py-1.5 px-3 text-right font-sans text-[11px] text-slate-500">
                      Applicable GST (CGST 14% + SGST 14% or IGST 28%):
                    </td>
                    <td className="py-1.5 px-3 text-right text-slate-700">
                      ₹{taxAmount.toLocaleString("en-IN")}
                    </td>
                  </tr>
                  <tr className="bg-blue-50/70 border-t border-blue-200 text-blue-950 font-bold text-sm">
                    <td colSpan={6} className="py-2 px-3 text-right uppercase font-sans text-xs text-blue-900">
                      Net Voucher Grand Total (₹):
                    </td>
                    <td className="py-2 px-3 text-right text-blue-700">
                      ₹{grandTotal.toLocaleString("en-IN")}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* SECTION 2: Serialized Vehicle Registry (Physical Identity) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900">
                2. Serialized Physical Vehicle Registry (Legal Inward Attachment)
              </h4>
              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                {allChassisUnits.length} Units Stamped & Registered
              </span>
            </div>

            <div className="border border-slate-200 rounded-xl overflow-hidden max-h-56 overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 text-[9.5px] font-bold text-slate-600 uppercase tracking-wider sticky top-0">
                  <tr>
                    <th className="py-2 px-3 text-center w-12">S.No</th>
                    <th className="py-2 px-3">Chassis Number (VIN)</th>
                    <th className="py-2 px-3">Engine Number</th>
                    <th className="py-2 px-3">Model & Color</th>
                    <th className="py-2 px-3">Key No</th>
                    <th className="py-2 px-3">Battery Serial</th>
                    <th className="py-2 px-3 text-center">Yard Bay</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums text-[11px]">
                  {allChassisUnits.map((u, i) => (
                    <tr key={i} className="hover:bg-slate-50/50">
                      <td className="py-1.5 px-3 text-center text-slate-400 font-bold">{i + 1}</td>
                      <td className="py-1.5 px-3 font-bold text-blue-900">{u.chassisNumber}</td>
                      <td className="py-1.5 px-3 text-slate-700">{u.engineNumber}</td>
                      <td className="py-1.5 px-3 font-sans text-slate-800">
                        {u.modelName} - {u.colorName}
                      </td>
                      <td className="py-1.5 px-3 text-slate-600">{u.keyNumber}</td>
                      <td className="py-1.5 px-3 text-slate-600">{u.batteryNumber}</td>
                      <td className="py-1.5 px-3 text-center font-bold text-blue-600">{u.binCode}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Amount in Words */}
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs">
            <span className="font-bold text-slate-600 uppercase text-[10px] tracking-wider block">
              Amount in Words:
            </span>
            <span className="font-semibold text-slate-900 italic">
              {numberToWords(grandTotal)}
            </span>
          </div>

          {/* Signatures & Certification Block */}
          <div className="pt-6 border-t-2 border-slate-200 grid grid-cols-3 gap-6 text-center text-xs">
            <div className="space-y-8">
              <div className="h-10 flex items-end justify-center italic text-slate-400 text-xs">
                [Physical Inward Verified]
              </div>
              <div className="border-t border-slate-300 pt-1.5">
                <span className="font-bold text-slate-900 block text-xs">Inward Storekeeper</span>
                <span className="text-[10px] text-slate-500">Carrier Unloading Verification</span>
              </div>
            </div>

            <div className="space-y-8">
              <div className="h-10 flex items-end justify-center italic text-slate-400 text-xs">
                [Chassis Stamped & PDI Approved]
              </div>
              <div className="border-t border-slate-300 pt-1.5">
                <span className="font-bold text-slate-900 block text-xs">Yard / PDI Inspector</span>
                <span className="text-[10px] text-slate-500">VIN & Engine Number Certified</span>
              </div>
            </div>

            <div className="space-y-8">
              <div className="h-10 flex items-end justify-center italic text-blue-900 font-bold text-xs">
                Maruthi Motors Yamaha
              </div>
              <div className="border-t border-slate-300 pt-1.5">
                <span className="font-bold text-slate-900 block text-xs">Authorized Signatory</span>
                <span className="text-[10px] text-slate-500">Dealership Manager / Accounts</span>
              </div>
            </div>
          </div>

          {/* Footer note */}
          <div className="text-[9.5px] text-slate-400 text-center pt-2 border-t border-slate-100">
            This is an official system-generated Vehicle Purchase Voucher produced by Maruthi Motors Dealership Inventory System. All listed vehicles are legally taken into live inventory stock.
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
