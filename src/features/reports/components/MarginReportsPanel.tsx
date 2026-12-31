"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Download, FileSpreadsheet, Layers, Search } from "lucide-react";
import toast from "react-hot-toast";
import { formatInr } from "@/shared/utils/currency";
import {
  ComputedMarginRow,
  MARGIN_CATEGORY_ORDER,
  MARGIN_EFFECTIVE_DATE,
  exportInvFullMarginPdf,
  exportInvMarginPricePdf,
  exportInvMarginWorkbookExcel,
  exportInvYbcMarginPdf,
  subscribeMarginCatalogRows,
} from "../marginReports.service";

type MarginSheetTab = "maruthi" | "ybc" | "full";

interface MarginReportsPanelProps {
  externalSearch?: string;
}

export const MarginReportsPanel: React.FC<MarginReportsPanelProps> = ({
  externalSearch = "",
}) => {
  const [rows, setRows] = useState<ComputedMarginRow[]>([]);
  const [dataSource, setDataSource] = useState<"live" | "default">("default");
  const [sheetTab, setSheetTab] = useState<MarginSheetTab>("maruthi");
  const [category, setCategory] = useState("ALL");
  const [localSearch, setLocalSearch] = useState("");

  useEffect(() => {
    const unsub = subscribeMarginCatalogRows((list, src) => {
      setRows(list);
      setDataSource(src);
    });
    return () => unsub();
  }, []);

  const filtered = useMemo(() => {
    const q = `${externalSearch} ${localSearch}`.trim().toLowerCase();
    return rows.filter((r) => {
      if (category !== "ALL" && r.category !== category) return false;
      if (!q) return true;
      return `${r.modelCode} ${r.displayName} ${r.category} ${r.cc}`.toLowerCase().includes(q);
    });
  }, [rows, category, externalSearch, localSearch]);

  const handleDownloadActivePdf = () => {
    if (sheetTab === "maruthi") {
      exportInvMarginPricePdf(filtered, MARGIN_EFFECTIVE_DATE);
      toast.success("Downloaded On-Road Price PDF (8-Dec-2026)");
    } else if (sheetTab === "ybc") {
      exportInvYbcMarginPdf(filtered, MARGIN_EFFECTIVE_DATE);
      toast.success("Downloaded YBC Margin PDF (70%)");
    } else {
      exportInvFullMarginPdf(filtered, MARGIN_EFFECTIVE_DATE);
      toast.success("Downloaded Full Margin PDF (4% / 70% / 50%)");
    }
  };

  return (
    <div className="space-y-3 p-3 sm:p-4">
      {/* Toolbar */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: "maruthi", label: "On-Road Price (Maruthi)" },
              { id: "ybc", label: "YBC Margin (70%)" },
              { id: "full", label: "Full Margin (4% / 70% / 50%)" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSheetTab(t.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
                sheetTab === t.id
                  ? "bg-slate-900 text-white border-slate-900"
                  : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
              }`}
            >
              {t.label}
            </button>
          ))}
          <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
            w.e.f. {MARGIN_EFFECTIVE_DATE} &bull; {dataSource === "live" ? "Live Sync" : "Official 8-Dec Sheet"}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Filter model / code..."
              className="h-9 pl-8 pr-3 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-800 outline-none focus:border-blue-500"
            />
          </div>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="h-9 px-2.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700"
          >
            <option value="ALL">All Categories ({rows.length})</option>
            {MARGIN_CATEGORY_ORDER.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleDownloadActivePdf}
            className="h-9 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Active PDF</span>
          </button>
          <button
            type="button"
            onClick={() => {
              exportInvMarginPricePdf(filtered, MARGIN_EFFECTIVE_DATE);
              window.setTimeout(() => exportInvYbcMarginPdf(filtered, MARGIN_EFFECTIVE_DATE), 250);
              window.setTimeout(() => exportInvFullMarginPdf(filtered, MARGIN_EFFECTIVE_DATE), 500);
              toast.success("Downloading all 3 Margin PDFs (8-Dec-2026)!");
            }}
            className="h-9 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>All 3 PDFs</span>
          </button>
          <button
            type="button"
            onClick={() => {
              exportInvMarginWorkbookExcel(filtered, MARGIN_EFFECTIVE_DATE);
              toast.success("Downloaded 3-Sheet Margin Excel Workbook (.xlsx)");
            }}
            className="h-9 px-3 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>3-Sheet Excel</span>
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto border border-slate-200 rounded-xl">
        {sheetTab === "maruthi" && (
          <table className="w-full text-left text-xs min-w-[980px]">
            <thead className="bg-slate-100 text-[11px] font-bold text-slate-700 border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-2.5 text-center">S.No</th>
                <th className="py-2.5 px-2.5">Code</th>
                <th className="py-2.5 px-2.5 text-center">CC</th>
                <th className="py-2.5 px-3">BS6 / Model &amp; Variant</th>
                <th className="py-2.5 px-2.5 text-right">Ex-Showroom</th>
                <th className="py-2.5 px-2.5 text-right">LT/RT + HSRP</th>
                <th className="py-2.5 px-2.5 text-right">5-Yr Ins.</th>
                <th className="py-2.5 px-2.5 text-right bg-blue-50 text-blue-900">On Road</th>
                <th className="py-2.5 px-2.5 text-right">Extra Fitting</th>
                <th className="py-2.5 px-2.5 text-right">RSA &amp; PP</th>
                <th className="py-2.5 px-3 text-right bg-emerald-50 text-emerald-900">TOTAL</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((r) => (
                <tr key={`${r.sNo}-${r.modelCode}-${r.displayName}`} className="hover:bg-blue-50/30">
                  <td className="py-2 px-2.5 text-center text-slate-500 tabular-nums">{r.sNo}</td>
                  <td className="py-2 px-2.5 font-mono text-[11px] text-slate-700">{r.modelCode}</td>
                  <td className="py-2 px-2.5 text-center text-slate-600">{r.cc}</td>
                  <td className="py-2 px-3 font-semibold text-slate-900">
                    {r.displayName}
                    <span className="ml-2 text-[10px] font-medium text-slate-400">{r.category}</span>
                  </td>
                  <td className="py-2 px-2.5 text-right tabular-nums">{formatInr(r.exShowroom)}</td>
                  <td className="py-2 px-2.5 text-right tabular-nums">{formatInr(r.maruthiLtRt)}</td>
                  <td className="py-2 px-2.5 text-right tabular-nums">{formatInr(r.insurance)}</td>
                  <td className="py-2 px-2.5 text-right tabular-nums font-bold text-blue-800 bg-blue-50/40">{formatInr(r.onRoadPrice)}</td>
                  <td className="py-2 px-2.5 text-right tabular-nums">{formatInr(r.extraFitting)}</td>
                  <td className="py-2 px-2.5 text-right tabular-nums">{formatInr(r.rsaPp)}</td>
                  <td className="py-2 px-3 text-right tabular-nums font-bold text-emerald-800 bg-emerald-50/40">{formatInr(r.totalPrice)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {sheetTab === "ybc" && (
          <table className="w-full text-left text-xs min-w-[820px]">
            <thead className="bg-slate-100 text-[11px] font-bold text-slate-700 border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-2.5 text-center">S.No</th>
                <th className="py-2.5 px-2.5">Model Code</th>
                <th className="py-2.5 px-2.5 text-center">CC</th>
                <th className="py-2.5 px-3">Model ({MARGIN_EFFECTIVE_DATE})</th>
                <th className="py-2.5 px-3 text-right">Ex-Showroom</th>
                <th className="py-2.5 px-3 text-right">LTRT for YBC</th>
                <th className="py-2.5 px-3 text-right">With Tax</th>
                <th className="py-2.5 px-3 text-right bg-amber-50 text-amber-900">Margin 70%</th>
                <th className="py-2.5 px-3 text-right bg-emerald-50 text-emerald-900">YBC</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((r) => (
                <tr key={`${r.sNo}-${r.modelCode}-${r.displayName}`} className="hover:bg-emerald-50/30">
                  <td className="py-2 px-2.5 text-center text-slate-500 tabular-nums">{r.sNo}</td>
                  <td className="py-2 px-2.5 font-mono text-[11px] text-slate-700">{r.modelCode}</td>
                  <td className="py-2 px-2.5 text-center text-slate-600">{r.cc}</td>
                  <td className="py-2 px-3 font-semibold text-slate-900">{r.displayName}</td>
                  <td className="py-2 px-3 text-right tabular-nums">{formatInr(r.exShowroom)}</td>
                  <td className="py-2 px-3 text-right tabular-nums">{formatInr(r.ybcLtRt)}</td>
                  <td className="py-2 px-3 text-right tabular-nums font-semibold">{formatInr(r.ybcExPlusLtRt)}</td>
                  <td className="py-2 px-3 text-right tabular-nums bg-amber-50/50 text-amber-900 font-semibold">{formatInr(r.margin70Pct)}</td>
                  <td className="py-2 px-3 text-right tabular-nums font-bold text-emerald-800 bg-emerald-50/50">{formatInr(r.ybc70Net)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {sheetTab === "full" && (
          <table className="w-full text-left text-[11.5px] min-w-[1160px]">
            <thead className="bg-slate-100 text-[10.5px] font-bold text-slate-700 border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-2 text-center">S.No</th>
                <th className="py-2.5 px-2">Code</th>
                <th className="py-2.5 px-2 text-center">CC</th>
                <th className="py-2.5 px-2.5">Model ({MARGIN_EFFECTIVE_DATE})</th>
                <th className="py-2.5 px-2 text-right">Ex-Showroom</th>
                <th className="py-2.5 px-2 text-right">4% Margin</th>
                <th className="py-2.5 px-2 text-right">LTRT</th>
                <th className="py-2.5 px-2 text-right">LTRT YBC</th>
                <th className="py-2.5 px-2 text-right">With Tax</th>
                <th className="py-2.5 px-2 text-right">Margin 70%</th>
                <th className="py-2.5 px-2 text-right bg-blue-50 text-blue-900">Main Dealer</th>
                <th className="py-2.5 px-2 text-right bg-emerald-50 text-emerald-900">YBC 70%</th>
                <th className="py-2.5 px-2 text-right">Kandhili 50%</th>
                <th className="py-2.5 px-2 text-right">Insurance</th>
                <th className="py-2.5 px-2.5 text-right bg-amber-50 text-amber-900">Kandhili Net</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((r) => (
                <tr key={`${r.sNo}-${r.modelCode}-${r.displayName}`} className="hover:bg-slate-50">
                  <td className="py-1.5 px-2 text-center text-slate-500 tabular-nums">{r.sNo}</td>
                  <td className="py-1.5 px-2 font-mono text-[10.5px]">{r.modelCode}</td>
                  <td className="py-1.5 px-2 text-center text-slate-600">{r.cc}</td>
                  <td className="py-1.5 px-2.5 font-semibold text-slate-900">{r.displayName}</td>
                  <td className="py-1.5 px-2 text-right tabular-nums">{formatInr(r.exShowroom)}</td>
                  <td className="py-1.5 px-2 text-right tabular-nums">{formatInr(r.margin4Pct)}</td>
                  <td className="py-1.5 px-2 text-right tabular-nums">{formatInr(r.marginBaseLtRt)}</td>
                  <td className="py-1.5 px-2 text-right tabular-nums">{formatInr(r.ybcLtRt)}</td>
                  <td className="py-1.5 px-2 text-right tabular-nums">{formatInr(r.ybcExPlusLtRt)}</td>
                  <td className="py-1.5 px-2 text-right tabular-nums">{formatInr(r.margin70Pct)}</td>
                  <td className="py-1.5 px-2 text-right tabular-nums font-bold text-blue-800 bg-blue-50/40">{formatInr(r.mainDealerWithTax)}</td>
                  <td className="py-1.5 px-2 text-right tabular-nums font-bold text-emerald-800 bg-emerald-50/40">{formatInr(r.ybc70Net)}</td>
                  <td className="py-1.5 px-2 text-right tabular-nums">{formatInr(r.kandhili50Margin)}</td>
                  <td className="py-1.5 px-2 text-right tabular-nums">{formatInr(r.insurance)}</td>
                  <td className="py-1.5 px-2.5 text-right tabular-nums font-bold text-amber-900 bg-amber-50/40">{formatInr(r.kandhili50Net)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <p className="text-[11px] text-slate-500 leading-relaxed">
        EVs (EC-06 &amp; Aerox E) use flat ₹2,500 LTRT across all sheets (fixing the legacy ICE 12% Excel bug on the full margin sheet).
      </p>
    </div>
  );
};

