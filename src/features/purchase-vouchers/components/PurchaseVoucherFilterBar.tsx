"use client";

import React from "react";
import { RotateCcw, Search, X } from "lucide-react";
import { CheckboxDropdown } from "@/components/ui/CheckboxDropdown";
import { CustomDatePicker } from "@/components/ui/CustomDatePicker";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import { VoucherSearchField } from "../usePurchaseVoucherFilters";
import { VoucherModeFilter } from "../usePurchaseVouchers";

export type VoucherDateFilter = "ALL" | "TODAY" | "WEEK" | "MONTH" | "CUSTOM";

const DATE_FILTER_OPTIONS = [
  { value: "ALL", label: "All Time" },
  { value: "TODAY", label: "Today" },
  { value: "WEEK", label: "Last 7 Days" },
  { value: "MONTH", label: "Last 30 Days" },
  { value: "CUSTOM", label: "Custom Range" },
];

const SEARCH_FIELD_OPTIONS: { value: VoucherSearchField; label: string }[] = [
  { value: "INVOICE_NO", label: "Invoice No" },
  { value: "LOCATION", label: "Location" },
  { value: "UNIT", label: "Unit" },
];

function buildSearchPlaceholder(fields: VoucherSearchField[]): string {
  if (fields.length === 0) {
    return "Search Voucher No, Invoice No, Location, Model, Unit, Net Total, Date...";
  }
  const labels = fields.map(
    (f) => SEARCH_FIELD_OPTIONS.find((opt) => opt.value === f)?.label || f
  );
  return `Search by ${labels.join(", ")}...`;
}

interface PurchaseVoucherFilterBarProps {
  searchQuery: string;
  onSearchChange: (val: string) => void;
  searchFields: VoucherSearchField[];
  onSearchFieldsChange: (val: VoucherSearchField[]) => void;
  modeFilter: VoucherModeFilter;
  onModeChange: (val: VoucherModeFilter) => void;
  modelFilter: string;
  onModelChange: (val: string) => void;
  modelOptions: string[];
  plantFilter: string;
  onPlantChange: (val: string) => void;
  plantOptions: string[];
  dateFilter: VoucherDateFilter;
  onDateFilterChange: (val: VoucherDateFilter) => void;
  dateFrom: string;
  onDateFromChange: (val: string) => void;
  dateTo: string;
  onDateToChange: (val: string) => void;
  counts: { total: number; bulk: number; single: number };
  isFiltered: boolean;
  onReset: () => void;
}

export const PurchaseVoucherFilterBar: React.FC<PurchaseVoucherFilterBarProps> = ({
  searchQuery,
  onSearchChange,
  searchFields,
  onSearchFieldsChange,
  modeFilter,
  onModeChange,
  modelFilter,
  onModelChange,
  modelOptions,
  plantFilter,
  onPlantChange,
  plantOptions,
  dateFilter,
  onDateFilterChange,
  dateFrom,
  onDateFromChange,
  dateTo,
  onDateToChange,
  counts,
  isFiltered,
  onReset,
}) => {
  return (
    <div className="bg-white p-3 sm:p-3.5 rounded-2xl border border-slate-200 shadow-2xs space-y-2.5">
      {/* Row 1 (Top): Mode, Model, Plant & Date Dropdown Filters */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        <CustomDropdown
          value={modeFilter}
          onChange={(val) => onModeChange(val as VoucherModeFilter)}
          searchable={false}
          placeholder="All Vouchers"
          options={[
            { value: "ALL", label: `All Vouchers (${counts.total})` },
            { value: "BULK_DISPATCH", label: `Auto-Bulk (${counts.bulk})` },
            { value: "SINGLE_ENTRY", label: `Single Entry (${counts.single})` },
          ]}
        />

        <CustomDropdown
          value={modelFilter}
          onChange={onModelChange}
          menuAlign="right"
          placeholder="All Models"
          searchPlaceholder="Filter model name..."
          pinnedValues={["ALL"]}
          options={[
            { value: "ALL", label: "All Models" },
            ...modelOptions.map((m) => ({ value: m, label: m })),
          ]}
        />

        <CustomDropdown
          value={plantFilter}
          onChange={onPlantChange}
          searchable={false}
          placeholder="All Plants"
          options={[
            { value: "ALL", label: "All Plants" },
            ...plantOptions.map((p) => ({ value: p, label: `${p} Plant` })),
          ]}
        />

        <CustomDropdown
          value={dateFilter}
          onChange={(val) => onDateFilterChange(val as VoucherDateFilter)}
          searchable={false}
          menuAlign="right"
          placeholder="All Time"
          options={DATE_FILTER_OPTIONS}
        />
      </div>

      {dateFilter === "CUSTOM" && (
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 text-xs">
          <span className="text-[11px] font-bold text-slate-500">Invoice Date Range:</span>
          <CustomDatePicker
            id="voucher-filter-from"
            value={dateFrom}
            onChange={onDateFromChange}
            placeholder="From DD-MM-YYYY"
            className="w-40"
          />
          <span className="text-slate-400">to</span>
          <CustomDatePicker
            id="voucher-filter-to"
            value={dateTo}
            onChange={onDateToChange}
            placeholder="To DD-MM-YYYY"
            className="w-40"
          />
        </div>
      )}

      {/* Row 2 (Bottom): Multi-Select Checkbox Field Filter + Search Bar */}
      <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
        <CheckboxDropdown
          selectedValues={searchFields}
          onChange={(next) => onSearchFieldsChange(next as VoucherSearchField[])}
          options={SEARCH_FIELD_OPTIONS}
          placeholder="Field Filters"
          className="w-full sm:w-52 shrink-0"
        />

        <div className="relative flex-1 min-w-0">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={buildSearchPlaceholder(searchFields)}
            className="w-full h-10 pl-8.5 pr-8 bg-white border border-slate-300 hover:border-slate-400 rounded-xl text-sm font-normal text-slate-800 placeholder:text-slate-400 shadow-2xs focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              title="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {isFiltered && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center justify-center gap-1.5 h-10 px-3 rounded-xl text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        )}
      </div>
    </div>
  );
};
