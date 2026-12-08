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
import { CircleSegmentLoader } from "@/shared/ui/CircleSegmentLoader";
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
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-2.5 sm:gap-3.5">
        <button
          type="button"
          onClick={() => setModeFilter("ALL")}
          aria-pressed={modeFilter === "ALL"}
          className={`flex flex-col justify-between h-full text-left p-3 sm:p-4 rounded-xl border transition-colors cursor-pointer shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 ${
            modeFilter === "ALL"
              ? "bg-blue-50/50 border-blue-400 ring-2 ring-blue-500/15"
              : "bg-white border-slate-200 hover:border-blue-300"
          }`}
        >
          <div className="flex items-center justify-between gap-2 w-full">
            <span className="text-xs font-semibold text-slate-600">
              Total Inward Vehicles
            </span>
            <span
              className={`p-1.5 rounded-lg transition-colors shrink-0 ${
                modeFilter === "ALL"
                  ? "bg-blue-600 text-white shadow-xs"
                  : "bg-blue-50 text-blue-600"
              }`}
            >
              <Layers className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2">
            <div className="text-xl sm:text-2xl font-bold text-slate-900 tabular-nums">
              {stats.totalUnits}
            </div>
            <div className="text-xs font-medium text-slate-500 mt-0.5">
              across {stats.totalEntries} {stats.totalEntries === 1 ? "entry" : "entries"}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setModeFilter("BULK_DISPATCH")}
          aria-pressed={modeFilter === "BULK_DISPATCH"}
          className={`flex flex-col justify-between h-full text-left p-3 sm:p-4 rounded-xl border transition-colors cursor-pointer shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-600 focus-visible:ring-offset-2 ${
            modeFilter === "BULK_DISPATCH"
              ? "bg-purple-50/50 border-purple-400 ring-2 ring-purple-500/15"
              : "bg-white border-slate-200 hover:border-purple-300"
          }`}
        >
          <div className="flex items-center justify-between gap-2 w-full">
            <span className="text-xs font-semibold text-slate-600">
              Bulk Inward (.xlsx / .csv)
            </span>
            <span
              className={`p-1.5 rounded-lg transition-colors shrink-0 ${
                modeFilter === "BULK_DISPATCH"
                  ? "bg-purple-600 text-white shadow-xs"
                  : "bg-purple-50 text-purple-600"
              }`}
            >
              <UploadCloud className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2">
            <div className="text-xl sm:text-2xl font-bold text-purple-700 tabular-nums">
              {stats.bulkCount}
            </div>
            <div className="text-xs font-medium text-slate-500 mt-0.5">
              {stats.bulkCount === 1 ? "batch" : "batches"} ({stats.bulkUnits}{" "}
              {stats.bulkUnits === 1 ? "unit" : "units"})
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setModeFilter("SINGLE_ENTRY")}
          aria-pressed={modeFilter === "SINGLE_ENTRY"}
          className={`flex flex-col justify-between h-full text-left p-3 sm:p-4 rounded-xl border transition-colors cursor-pointer shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 ${
            modeFilter === "SINGLE_ENTRY"
              ? "bg-emerald-50/50 border-emerald-400 ring-2 ring-emerald-500/15"
              : "bg-white border-slate-200 hover:border-emerald-300"
          }`}
        >
          <div className="flex items-center justify-between gap-2 w-full">
            <span className="text-xs font-semibold text-slate-600">
              Single-Unit Entries
            </span>
            <span
              className={`p-1.5 rounded-lg transition-colors shrink-0 ${
                modeFilter === "SINGLE_ENTRY"
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "bg-emerald-50 text-emerald-600"
              }`}
            >
              <Bike className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2">
            <div className="text-xl sm:text-2xl font-bold text-emerald-700 tabular-nums">
              {stats.singleCount}
            </div>
            <div className="text-xs font-medium text-slate-500 mt-0.5">
              {stats.singleCount === 1 ? "entry" : "entries"} ({stats.singleUnits}{" "}
              {stats.singleUnits === 1 ? "unit" : "units"})
            </div>
          </div>
        </button>

        <div className="group flex flex-col justify-between h-full bg-white p-3 sm:p-4 rounded-xl border border-slate-200 shadow-xs transition-colors hover:bg-orange-50/40 hover:border-orange-300">
          <div className="flex items-center justify-between gap-2 w-full">
            <span className="text-xs font-semibold text-slate-600">
              Total Purchase Value
            </span>
            <span className="p-1.5 rounded-lg bg-orange-50 text-orange-600 group-hover:bg-orange-500 group-hover:text-white group-hover:shadow-xs transition-colors shrink-0">
              <IndianRupee className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2">
            <div className="text-base sm:text-xl font-bold text-slate-900 tabular-nums truncate">
              ₹{formatInr(stats.totalNet)}
            </div>
            <div className="text-xs font-medium text-slate-500 mt-0.5">
              Incl. GST &amp; CESS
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
        <div className="px-3.5 py-2.5 sm:px-5 sm:py-3 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/50">
          <h3 className="text-sm sm:text-base font-semibold text-slate-900 flex items-center gap-2 min-w-0">
            <FileSpreadsheet className="w-4 h-4 text-blue-600 shrink-0" />
            <span className="sm:hidden truncate">Inward Register</span>
            <span className="hidden sm:inline truncate">Combined Inward Register (Bulk &amp; Single-Unit)</span>
          </h3>
          <span className="text-xs font-medium text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-full border border-blue-200/60 tabular-nums whitespace-nowrap shrink-0">
            {totalItems} {totalItems === 1 ? "Record" : "Records"}
          </span>
        </div>

        <div className="w-full overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
          <table className="w-full text-left text-xs sm:text-[13px] border-collapse">
            <thead className="bg-slate-50/90 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <tr>
                <th className="py-3 px-3 text-center w-12">S.No</th>
                <th className="py-3 px-3 whitespace-nowrap">Entry Type</th>
                <th className="py-3 px-3 whitespace-nowrap">Voucher No</th>
                <th className="py-3 px-3 whitespace-nowrap">Invoice &amp; Date</th>
                <th className="py-3 px-3">Branch / Plant</th>
                <th className="py-3 px-3">Models &amp; Qty</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Net Total (₹)</th>
                <th className="py-3 px-3 text-center w-24">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="py-4 text-center">
                    <CircleSegmentLoader compact label="Loading..." />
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
                        className="mt-2 text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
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
                      className="hover:bg-blue-50/35 cursor-pointer transition-colors"
                    >
                      <td className="py-3.5 px-3 text-center font-medium text-slate-500 text-xs">
                        {startIndex + idx + 1}
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                            isBulk
                              ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                              : "bg-emerald-50 text-emerald-700 border-emerald-200"
                          }`}
                        >
                          {isBulk ? "Bulk Inward" : "Single Entry"}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap font-semibold text-blue-700">
                        {rec.voucherNumber}
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <div className="font-semibold text-slate-800">{rec.supplierInvoiceNo}</div>
                        <div className="text-xs text-slate-500">{rec.invoiceDate || "—"}</div>
                      </td>
                      <td className="py-3.5 px-3 leading-snug">
                        <div className="font-medium text-slate-800">{rec.branchName}</div>
                        <div className="text-xs text-slate-500">{rec.plantLocation}</div>
                      </td>
                      <td className="py-3.5 px-3 leading-snug">
                        <div className="font-medium text-slate-900">
                          {primaryModel}
                          {extraModels}
                        </div>
                        <div className="text-xs text-slate-500">
                          {rec.totalQuantity} {rec.totalQuantity === 1 ? "Unit" : "Units"}
                        </div>
                      </td>
                      <td className="py-3.5 px-3 text-right font-semibold text-emerald-700 whitespace-nowrap">
                        ₹{formatInr(rec.grandTotal)}
                      </td>
                      <td className="py-3.5 px-3 text-center whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => onViewVoucher(rec)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white border border-blue-200 rounded-lg text-xs font-semibold transition-all cursor-pointer"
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
