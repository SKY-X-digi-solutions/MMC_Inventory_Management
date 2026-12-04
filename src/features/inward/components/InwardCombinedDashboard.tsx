"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Bike,
  Eye,
  FileSpreadsheet,
  IndianRupee,
  Layers,
  UploadCloud,
} from "lucide-react";
import { PaginationBar } from "@/shared/ui/PaginationBar";
import { formatInr, roundInr } from "@/shared/utils/currency";
import { normalizeToIsoDate } from "@/shared/utils/date";
import { SprintVoucherRecord } from "../../purchase-vouchers/purchaseVouchers.schema";
import {
  InwardDateFilter,
  InwardFilterBar,
  InwardModeFilter,
} from "./InwardFilterBar";

interface InwardCombinedDashboardProps {
  records: SprintVoucherRecord[];
  isLoading: boolean;
  onViewVoucher: (voucher: SprintVoucherRecord) => void;
}

export const InwardCombinedDashboard: React.FC<InwardCombinedDashboardProps> = ({
  records,
  isLoading,
  onViewVoucher,
}) => {
  const [modeFilter, setModeFilter] = useState<InwardModeFilter>("ALL");
  const [plantFilter, setPlantFilter] = useState<string>("ALL");
  const [modelFilter, setModelFilter] = useState<string>("ALL");
  const [dateFilter, setDateFilter] = useState<InwardDateFilter>("ALL");
  const [dateFrom, setDateFrom] = useState<string>("");
  const [dateTo, setDateTo] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  useEffect(() => {
    setCurrentPage(1);
  }, [modeFilter, plantFilter, modelFilter, dateFilter, dateFrom, dateTo, searchQuery]);

  const plantOptions = useMemo(() => {
    const set = new Set<string>(["Surajpur", "Chennai"]);
    records.forEach((r) => {
      if (r.plantLocation) set.add(r.plantLocation);
    });
    return Array.from(set);
  }, [records]);

  const modelOptions = useMemo(() => {
    const set = new Set<string>();
    records.forEach((r) => {
      r.items.forEach((it) => {
        if (it.modelName) set.add(it.modelName.trim());
      });
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [records]);

  const stats = useMemo(() => {
    const bulkRecords = records.filter((r) => r.entryMode === "BULK_DISPATCH");
    const singleRecords = records.filter((r) => r.entryMode === "SINGLE_ENTRY");
    const bulkUnits = bulkRecords.reduce((s, r) => s + (r.totalQuantity || 0), 0);
    const singleUnits = singleRecords.reduce((s, r) => s + (r.totalQuantity || 0), 0);
    const totalNet = roundInr(records.reduce((s, r) => s + (r.grandTotal || 0), 0));
    const totalTax = roundInr(
      records.reduce((s, r) => s + (r.taxAmount || 0) + (r.cessAmount || 0), 0)
    );
    return {
      totalEntries: records.length,
      bulkCount: bulkRecords.length,
      singleCount: singleRecords.length,
      bulkUnits,
      singleUnits,
      totalUnits: bulkUnits + singleUnits,
      totalNet,
      totalTax,
    };
  }, [records]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const todayIso = new Date().toISOString().split("T")[0];
    const now = new Date();
    const weekAgo = new Date(now);
    weekAgo.setDate(now.getDate() - 7);
    const monthAgo = new Date(now);
    monthAgo.setDate(now.getDate() - 30);

    return records.filter((r) => {
      if (modeFilter !== "ALL" && r.entryMode !== modeFilter) return false;

      if (
        plantFilter !== "ALL" &&
        r.plantLocation.toLowerCase() !== plantFilter.toLowerCase()
      ) {
        return false;
      }

      if (
        modelFilter !== "ALL" &&
        !r.items.some((it) => it.modelName.trim() === modelFilter)
      ) {
        return false;
      }

      if (dateFilter !== "ALL") {
        const recIso = normalizeToIsoDate(r.invoiceDate || r.createdAt, false);
        if (!recIso) return false;
        const recDate = new Date(`${recIso}T00:00:00`);
        if (dateFilter === "TODAY" && recIso !== todayIso) return false;
        if (dateFilter === "WEEK" && recDate < weekAgo) return false;
        if (dateFilter === "MONTH" && recDate < monthAgo) return false;
        if (dateFilter === "CUSTOM") {
          if (dateFrom && recIso < dateFrom) return false;
          if (dateTo && recIso > dateTo) return false;
        }
      }

      if (!q) return true;
      const itemMatch = r.items.some(
        (it) =>
          it.modelName.toLowerCase().includes(q) ||
          it.modelCode.toLowerCase().includes(q) ||
          it.chassisList.some(
            (c) =>
              c.chassisNumber.toLowerCase().includes(q) ||
              c.engineNumber.toLowerCase().includes(q)
          )
      );
      return (
        r.voucherNumber.toLowerCase().includes(q) ||
        r.supplierInvoiceNo.toLowerCase().includes(q) ||
        r.branchName.toLowerCase().includes(q) ||
        r.plantLocation.toLowerCase().includes(q) ||
        r.supplierName.toLowerCase().includes(q) ||
        itemMatch
      );
    });
  }, [records, modeFilter, plantFilter, modelFilter, dateFilter, dateFrom, dateTo, searchQuery]);

  const isFiltered =
    modeFilter !== "ALL" ||
    plantFilter !== "ALL" ||
    modelFilter !== "ALL" ||
    dateFilter !== "ALL" ||
    searchQuery.trim() !== "";

  const handleResetFilters = () => {
    setModeFilter("ALL");
    setPlantFilter("ALL");
    setModelFilter("ALL");
    setDateFilter("ALL");
    setDateFrom("");
    setDateTo("");
    setSearchQuery("");
  };

  const totalItems = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalItems);
  const paginated = filtered.slice(startIndex, endIndex);

  return (
    <div className="space-y-4">
      {/* Combined KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <button
          type="button"
          onClick={() => setModeFilter("ALL")}
          className={`text-left bg-white p-4 rounded-2xl border transition-all cursor-pointer shadow-2xs ${
            modeFilter === "ALL"
              ? "border-blue-500 ring-2 ring-blue-500/15"
              : "border-slate-200 hover:border-blue-300"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Total Inward Vehicles
            </span>
            <span className="p-1.5 rounded-lg bg-blue-50 text-blue-600">
              <Layers className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900 font-mono">{stats.totalUnits}</span>
            <span className="text-[11px] font-semibold text-slate-500">
              across {stats.totalEntries} {stats.totalEntries === 1 ? "entry" : "entries"}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setModeFilter("BULK_DISPATCH")}
          className={`text-left bg-white p-4 rounded-2xl border transition-all cursor-pointer shadow-2xs ${
            modeFilter === "BULK_DISPATCH"
              ? "border-indigo-500 ring-2 ring-indigo-500/15"
              : "border-slate-200 hover:border-indigo-300"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Bulk Inward (.xlsx / .csv)
            </span>
            <span className="p-1.5 rounded-lg bg-indigo-50 text-indigo-600">
              <UploadCloud className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-indigo-700 font-mono">{stats.bulkCount}</span>
            <span className="text-[11px] font-semibold text-slate-500">
              {stats.bulkCount === 1 ? "batch" : "batches"} ({stats.bulkUnits}{" "}
              {stats.bulkUnits === 1 ? "unit" : "units"})
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setModeFilter("SINGLE_ENTRY")}
          className={`text-left bg-white p-4 rounded-2xl border transition-all cursor-pointer shadow-2xs ${
            modeFilter === "SINGLE_ENTRY"
              ? "border-emerald-500 ring-2 ring-emerald-500/15"
              : "border-slate-200 hover:border-emerald-300"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Single-Unit Entries
            </span>
            <span className="p-1.5 rounded-lg bg-emerald-50 text-emerald-600">
              <Bike className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-emerald-700 font-mono">{stats.singleCount}</span>
            <span className="text-[11px] font-semibold text-slate-500">
              {stats.singleCount === 1 ? "entry" : "entries"} ({stats.singleUnits}{" "}
              {stats.singleUnits === 1 ? "unit" : "units"})
            </span>
          </div>
        </button>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Total Purchase Value
            </span>
            <span className="p-1.5 rounded-lg bg-amber-50 text-amber-600">
              <IndianRupee className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2">
            <div className="text-xl font-black text-slate-900 font-mono truncate">
              ₹{formatInr(stats.totalNet)}
            </div>
            <div className="text-[10px] font-semibold text-slate-400">
              Incl. ₹{formatInr(stats.totalTax)} GST &amp; CESS
            </div>
          </div>
        </div>
      </div>

      {/* Filtration Bar */}
      <InwardFilterBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        modeFilter={modeFilter}
        onModeChange={setModeFilter}
        plantFilter={plantFilter}
        onPlantChange={setPlantFilter}
        plantOptions={plantOptions}
        modelFilter={modelFilter}
        onModelChange={setModelFilter}
        modelOptions={modelOptions}
        dateFilter={dateFilter}
        onDateFilterChange={setDateFilter}
        dateFrom={dateFrom}
        onDateFromChange={setDateFrom}
        dateTo={dateTo}
        onDateToChange={setDateTo}
        counts={{
          total: stats.totalEntries,
          bulk: stats.bulkCount,
          single: stats.singleCount,
        }}
        isFiltered={isFiltered}
        onReset={handleResetFilters}
      />

      {/* Unified Inward Register Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/50 text-xs">
          <h3 className="font-extrabold text-slate-800 uppercase tracking-wider flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-blue-600" />
            <span>Combined Inward Register (Bulk &amp; Single-Unit)</span>
          </h3>
          <span className="text-[11px] font-bold text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-lg border border-blue-200/60">
            {totalItems} {totalItems === 1 ? "Record" : "Records"}
          </span>
        </div>

        <div className="w-full overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
          <table className="w-full text-center text-xs border-collapse">
            <thead className="bg-slate-50/90 border-b border-slate-200 text-[10.5px] font-bold text-slate-500 uppercase tracking-wider">
              <tr>
                <th className="py-2.5 px-2 text-center w-10">S.No</th>
                <th className="py-2.5 px-2 text-center whitespace-nowrap">Entry Type</th>
                <th className="py-2.5 px-2 text-center whitespace-nowrap">Voucher No</th>
                <th className="py-2.5 px-2 text-center whitespace-nowrap">Invoice &amp; Date</th>
                <th className="py-2.5 px-2 text-center">Branch / Plant</th>
                <th className="py-2.5 px-2 text-center">Models &amp; Qty</th>
                <th className="py-2.5 px-2 text-center whitespace-nowrap">Net Total (₹)</th>
                <th className="py-2.5 px-2 text-center w-24">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-400">
                    Loading inward entries...
                  </td>
                </tr>
              ) : paginated.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-400">
                    <div>No matching Bulk Inward or Single-Unit entries found.</div>
                    {isFiltered && (
                      <button
                        type="button"
                        onClick={handleResetFilters}
                        className="mt-2 text-xs font-bold text-blue-600 hover:underline cursor-pointer"
                      >
                        Clear all filters
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                paginated.map((rec, idx) => {
                  const isBulk = rec.entryMode === "BULK_DISPATCH";
                  const primaryModel = rec.items[0]?.modelName || "Yamaha Unit";
                  const extraModels = rec.items.length > 1 ? ` +${rec.items.length - 1} more` : "";
                  return (
                    <tr
                      key={rec.purchaseId}
                      onClick={() => onViewVoucher(rec)}
                      className="hover:bg-blue-50/40 cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-2 font-mono font-bold text-slate-500 text-xs">
                        {startIndex + idx + 1}
                      </td>
                      <td className="py-3 px-2 whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase ${
                            isBulk
                              ? "bg-indigo-50 text-indigo-700 border border-indigo-200"
                              : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          }`}
                        >
                          {isBulk ? "Bulk Inward" : "Single Entry"}
                        </span>
                      </td>
                      <td className="py-3 px-2 whitespace-nowrap">
                        <span className="inline-block bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200/70 font-mono font-bold text-blue-700 text-[11px]">
                          {rec.voucherNumber}
                        </span>
                      </td>
                      <td className="py-3 px-2 whitespace-nowrap">
                        <div className="font-mono font-bold text-slate-800">{rec.supplierInvoiceNo}</div>
                        <div className="text-[10px] text-slate-400 font-mono">{rec.invoiceDate || "—"}</div>
                      </td>
                      <td className="py-3 px-2 leading-snug">
                        <div className="font-bold text-slate-800">{rec.branchName}</div>
                        <div className="text-[10px] text-slate-500">{rec.plantLocation}</div>
                      </td>
                      <td className="py-3 px-2 leading-snug">
                        <div className="font-semibold text-slate-900">
                          {primaryModel}
                          {extraModels}
                        </div>
                        <span className="inline-block mt-0.5 px-2 py-0.2 bg-slate-100 text-slate-700 rounded text-[10px] font-bold">
                          {rec.totalQuantity} {rec.totalQuantity === 1 ? "Unit" : "Units"}
                        </span>
                      </td>
                      <td className="py-3 px-2 font-mono font-bold text-emerald-700 whitespace-nowrap">
                        ₹{formatInr(rec.grandTotal)}
                      </td>
                      <td className="py-3 px-2 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => onViewVoucher(rec)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white border border-blue-200 rounded-lg text-xs font-bold transition-all cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>View</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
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
  );
};
