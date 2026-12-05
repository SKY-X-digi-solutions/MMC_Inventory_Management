"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Bike,
  Eye,
  Factory,
  FileSpreadsheet,
  IndianRupee,
  Layers,
  Sparkles,
  UploadCloud,
} from "lucide-react";
import { PaginationBar } from "@/shared/ui/PaginationBar";
import { formatInr, roundInr } from "@/shared/utils/currency";
import { SprintVoucherRecord } from "../purchaseVouchers.schema";
import { usePurchaseVoucherFilters } from "../usePurchaseVoucherFilters";
import { PurchaseVoucherFilterBar } from "./PurchaseVoucherFilterBar";

function formatShortSupplier(name: string): string {
  if (/india\s+yamaha/i.test(name)) return "India Yamaha";
  return name.replace(/^M\/S\.?\s+/i, "").split(",")[0].trim() || name;
}

function formatShortModel(name: string): string {
  return name.replace(/^YAMAHA\s+/i, "").trim() || name;
}

interface PurchaseVouchersDashboardProps {
  records: SprintVoucherRecord[];
  isLoading: boolean;
  filterState: ReturnType<typeof usePurchaseVoucherFilters>;
  onViewVoucher: (voucher: SprintVoucherRecord) => void;
}

export const PurchaseVouchersDashboard: React.FC<PurchaseVouchersDashboardProps> = ({
  records,
  isLoading,
  filterState,
  onViewVoucher,
}) => {
  const {
    searchQuery,
    setSearchQuery,
    searchFields,
    setSearchFields,
    modeFilter,
    setModeFilter,
    modelFilter,
    setModelFilter,
    plantFilter,
    setPlantFilter,
    dateFilter,
    setDateFilter,
    dateFrom,
    setDateFrom,
    dateTo,
    setDateTo,
    modelOptions,
    plantOptions,
    filtered,
    stats,
    isFiltered,
    resetFilters,
  } = filterState;

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, searchFields, modeFilter, modelFilter, plantFilter, dateFilter, dateFrom, dateTo]);

  const modelBreakdown = useMemo(() => {
    const map = new Map<string, { modelName: string; units: number; net: number }>();
    records.forEach((r) => {
      r.items.forEach((it) => {
        const key = (it.modelName || it.modelCode || "Yamaha Unit").trim();
        const existing = map.get(key) || { modelName: key, units: 0, net: 0 };
        existing.units += it.quantity || 0;
        existing.net = roundInr(existing.net + (it.netAmount || 0));
        map.set(key, existing);
      });
    });
    return Array.from(map.values())
      .sort((a, b) => b.units - a.units || b.net - a.net)
      .slice(0, 4);
  }, [records]);

  const plantBreakdown = useMemo(() => {
    const map = new Map<string, { plant: string; count: number; units: number; net: number }>();
    records.forEach((r) => {
      const key = r.plantLocation || "Surajpur";
      const existing = map.get(key) || { plant: key, count: 0, units: 0, net: 0 };
      existing.count += 1;
      existing.units += r.totalQuantity || 0;
      existing.net = roundInr(existing.net + (r.grandTotal || 0));
      map.set(key, existing);
    });
    return Array.from(map.values()).sort((a, b) => b.units - a.units);
  }, [records]);

  const filteredSpend = useMemo(
    () => roundInr(filtered.reduce((s, r) => s + (r.grandTotal || 0), 0)),
    [filtered]
  );

  const showInvoiceCol = searchFields.includes("INVOICE_NO");
  const showLocationCol = searchFields.includes("LOCATION");
  const showUnitCol = searchFields.includes("UNIT");
  const totalCols =
    8 + (showInvoiceCol ? 1 : 0) + (showLocationCol ? 1 : 0) + (showUnitCol ? 1 : 0);

  const totalItems = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalItems);
  const paginatedVouchers = filtered.slice(startIndex, endIndex);

  return (
    <div className="space-y-4">
      {/* Interactive KPI Summary Strip */}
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
              Total Vouchers
            </span>
            <span className="p-1.5 rounded-lg bg-blue-50 text-blue-600">
              <Layers className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900 tabular-nums">
              {stats.totalCount}
            </span>
            <span className="text-[11px] font-semibold text-slate-500">
              {stats.totalUnits} {stats.totalUnits === 1 ? "vehicle" : "vehicles"}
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
              Auto-Bulk Dispatch
            </span>
            <span className="p-1.5 rounded-lg bg-indigo-50 text-indigo-600">
              <UploadCloud className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-indigo-700 tabular-nums">
              {stats.bulkCount}
            </span>
            <span className="text-[11px] font-semibold text-slate-500">
              {stats.bulkUnits} {stats.bulkUnits === 1 ? "unit" : "units"}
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
              Single-Entry Vouchers
            </span>
            <span className="p-1.5 rounded-lg bg-emerald-50 text-emerald-600">
              <Bike className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-emerald-700 tabular-nums">
              {stats.singleCount}
            </span>
            <span className="text-[11px] font-semibold text-slate-500">
              {stats.singleUnits} {stats.singleUnits === 1 ? "unit" : "units"}
            </span>
          </div>
        </button>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Total Net Spend
            </span>
            <span className="p-1.5 rounded-lg bg-amber-50 text-amber-600">
              <IndianRupee className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2">
            <div className="text-xl font-black text-slate-900 tabular-nums truncate">
              ₹{formatInr(isFiltered ? filteredSpend : stats.totalNet)}
            </div>
            <div className="text-[10.5px] font-semibold text-slate-500 mt-0.5 truncate">
              Incl. ₹{formatInr(stats.totalTax)} GST &amp; CESS
            </div>
          </div>
        </div>
      </div>

      {/* Analytics Row: Top Models + Plant & Tax Summary */}
      {records.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                <Bike className="w-3.5 h-3.5 text-blue-600" />
                <span>Model-Wise Purchase Spend</span>
              </h3>
              <span className="text-[11px] font-semibold text-slate-400">
                Click model to filter
              </span>
            </div>
            <div className="space-y-2">
              {modelBreakdown.map((m) => {
                const pct =
                  stats.totalUnits > 0 ? Math.round((m.units / stats.totalUnits) * 100) : 0;
                const active = modelFilter === m.modelName;
                return (
                  <button
                    key={m.modelName}
                    type="button"
                    onClick={() => setModelFilter(active ? "ALL" : m.modelName)}
                    className={`w-full text-left p-2.5 rounded-xl border transition-all cursor-pointer ${
                      active
                        ? "bg-blue-50/70 border-blue-400"
                        : "bg-slate-50/60 border-slate-100 hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-800">
                      <span className="truncate pr-2">{m.modelName}</span>
                      <span className="tabular-nums text-slate-900">
                        ₹{formatInr(m.net)}
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center gap-2">
                      <div className="flex-1 h-1.5 bg-slate-200/80 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-blue-600 rounded-full"
                          style={{ width: `${Math.max(4, pct)}%` }}
                        />
                      </div>
                      <span className="text-[10.5px] font-semibold text-slate-500 tabular-nums shrink-0">
                        {m.units} {m.units === 1 ? "unit" : "units"} ({pct}%)
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs space-y-3">
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
              <Factory className="w-3.5 h-3.5 text-indigo-600" />
              <span>Dispatch Plant &amp; Tax Breakdown</span>
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              {plantBreakdown.map((p) => {
                const active = plantFilter.toLowerCase() === p.plant.toLowerCase();
                return (
                  <button
                    key={p.plant}
                    type="button"
                    onClick={() => setPlantFilter(active ? "ALL" : p.plant)}
                    className={`text-left p-2.5 rounded-xl border transition-all cursor-pointer ${
                      active
                        ? "bg-indigo-50/70 border-indigo-400"
                        : "bg-slate-50/60 border-slate-100 hover:border-slate-300"
                    }`}
                  >
                    <div className="text-[11px] font-bold text-slate-500 uppercase">
                      {p.plant} Plant
                    </div>
                    <div className="mt-1 text-sm font-black text-slate-900 tabular-nums">
                      {p.units} Units
                    </div>
                    <div className="text-[11px] font-semibold text-slate-500 tabular-nums">
                      {p.count} {p.count === 1 ? "voucher" : "vouchers"} &bull; ₹
                      {formatInr(p.net)}
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-xs">
              <div className="bg-slate-50 px-2.5 py-2 rounded-xl">
                <div className="text-[10px] font-bold text-slate-400 uppercase">Taxable Base</div>
                <div className="font-bold text-slate-800 tabular-nums mt-0.5">
                  ₹{formatInr(stats.totalSubtotal)}
                </div>
              </div>
              <div className="bg-slate-50 px-2.5 py-2 rounded-xl">
                <div className="text-[10px] font-bold text-slate-400 uppercase">GST Tax</div>
                <div className="font-bold text-blue-700 tabular-nums mt-0.5">
                  ₹{formatInr(stats.totalGst)}
                </div>
              </div>
              <div className="bg-slate-50 px-2.5 py-2 rounded-xl">
                <div className="text-[10px] font-bold text-slate-400 uppercase">CESS</div>
                <div className="font-bold text-slate-700 tabular-nums mt-0.5">
                  ₹{formatInr(stats.totalCess)}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Search & Multi-Facet Filter Bar */}
      <PurchaseVoucherFilterBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchFields={searchFields}
        onSearchFieldsChange={setSearchFields}
        modeFilter={modeFilter}
        onModeChange={setModeFilter}
        modelFilter={modelFilter}
        onModelChange={setModelFilter}
        modelOptions={modelOptions}
        plantFilter={plantFilter}
        onPlantChange={setPlantFilter}
        plantOptions={plantOptions}
        dateFilter={dateFilter}
        onDateFilterChange={setDateFilter}
        dateFrom={dateFrom}
        onDateFromChange={setDateFrom}
        dateTo={dateTo}
        onDateToChange={setDateTo}
        counts={{
          total: stats.totalCount,
          bulk: stats.bulkCount,
          single: stats.singleCount,
        }}
        isFiltered={isFiltered}
        onReset={resetFilters}
      />

      {/* Registered Vouchers Register */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2">
          <h3 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-blue-600" />
            <span>
              Registered Purchase Vouchers ({filtered.length}
              {isFiltered ? ` of ${records.length}` : ""})
            </span>
          </h3>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 text-[11px] font-semibold text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-2 text-center w-9">S.No</th>
                <th className="py-2.5 px-2.5 whitespace-nowrap">Voucher No</th>
                <th className="py-2.5 px-2 whitespace-nowrap">Mode</th>
                <th className="py-2.5 px-2.5 whitespace-nowrap">Supplier</th>
                {showInvoiceCol && (
                  <th className="py-2.5 px-2.5 whitespace-nowrap">Invoice No</th>
                )}
                {showLocationCol && (
                  <th className="py-2.5 px-2.5 whitespace-nowrap">Location</th>
                )}
                <th className="py-2.5 px-2.5 whitespace-nowrap">Models</th>
                {showUnitCol && (
                  <th className="py-2.5 px-2 text-center whitespace-nowrap">Unit</th>
                )}
                <th className="py-2.5 px-2.5 text-right whitespace-nowrap">Net Total (₹)</th>
                <th className="py-2.5 px-2.5 text-center whitespace-nowrap">Date</th>
                <th className="py-2.5 px-2.5 text-center whitespace-nowrap">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={totalCols} className="py-8 text-center text-slate-400">
                    Loading live purchase vouchers from Firestore...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={totalCols} className="py-8 text-center text-slate-400">
                    {isFiltered
                      ? "No purchase vouchers match the active filters."
                      : "No purchase vouchers found."}
                  </td>
                </tr>
              ) : (
                paginatedVouchers.map((v, idx) => {
                  const firstModel = v.items[0]?.modelName || "Yamaha Unit";
                  const extraModels = v.items.length - 1;
                  return (
                    <tr
                      key={v.purchaseId}
                      onClick={() => onViewVoucher(v)}
                      className="hover:bg-blue-50/40 cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-2 text-center tabular-nums text-slate-400 font-medium text-xs">
                        {startIndex + idx + 1}
                      </td>
                      <td className="py-3 px-2.5 tabular-nums font-semibold text-blue-700 whitespace-nowrap">
                        {v.voucherNumber}
                      </td>
                      <td className="py-3 px-2 whitespace-nowrap">
                        {v.entryMode === "BULK_DISPATCH" ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200 whitespace-nowrap">
                            <Sparkles className="w-3 h-3" />
                            Auto-Bulk
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200 whitespace-nowrap">
                            Single Entry
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-2.5 whitespace-nowrap">
                        <div
                          className="font-semibold text-slate-900 text-xs whitespace-nowrap"
                          title={v.supplierName}
                        >
                          {formatShortSupplier(v.supplierName)}
                        </div>
                      </td>
                      {showInvoiceCol && (
                        <td className="py-3 px-2.5 tabular-nums font-medium text-slate-700 whitespace-nowrap">
                          {v.supplierInvoiceNo || "—"}
                        </td>
                      )}
                      {showLocationCol && (
                        <td className="py-3 px-2.5 whitespace-nowrap">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 text-slate-700 whitespace-nowrap">
                            {v.plantLocation || "—"}
                          </span>
                        </td>
                      )}
                      <td className="py-3 px-2.5 whitespace-nowrap">
                        <div
                          className="font-semibold text-slate-800 text-xs whitespace-nowrap"
                          title={firstModel}
                        >
                          {formatShortModel(firstModel)}
                          {extraModels > 0 && (
                            <span className="text-slate-400 font-normal">
                              {" "}
                              +{extraModels} more
                            </span>
                          )}
                        </div>
                      </td>
                      {showUnitCol && (
                        <td className="py-3 px-2 text-center whitespace-nowrap">
                          <span className="inline-block px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200 whitespace-nowrap">
                            {v.totalQuantity} {v.totalQuantity === 1 ? "Unit" : "Units"}
                          </span>
                        </td>
                      )}
                      <td className="py-3 px-2.5 text-right tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                        ₹{formatInr(v.grandTotal)}
                      </td>
                      <td className="py-3 px-2.5 text-center tabular-nums text-xs text-slate-600 whitespace-nowrap">
                        {v.invoiceDate || "—"}
                      </td>
                      <td
                        className="py-3 px-2.5 text-center whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => onViewVoucher(v)}
                          className="inline-flex items-center gap-1 h-7.5 px-2.5 bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white text-xs font-semibold rounded-lg border border-blue-200 cursor-pointer transition-colors whitespace-nowrap"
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
