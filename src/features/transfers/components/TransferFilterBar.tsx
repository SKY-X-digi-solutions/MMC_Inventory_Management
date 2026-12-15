"use client";

import React from "react";
import { RotateCcw, Search, X } from "lucide-react";
import { CheckboxDropdown } from "@/components/ui/CheckboxDropdown";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import { DateRangeFilterPopover } from "@/components/ui/DateRangeFilterPopover";
import {
  TransferDateFilter,
  TransferSearchField,
  TransferTypeFilter,
} from "../useTransferFilters";

const SEARCH_FIELD_OPTIONS: { value: TransferSearchField; label: string }[] = [
  { value: "DATE", label: "Date" },
  { value: "ENGINE_NO", label: "Engine No" },
  { value: "CHASSIS_NO", label: "Chassis No" },
  { value: "MODEL_CODE", label: "Model Code" },
];

function buildSearchPlaceholder(fields: TransferSearchField[]): string {
  if (fields.length === 0) {
    return "Search challan no, destination, VIN, model, driver, value (select Date in Field Filters for date)...";
  }
  const labels = fields.map(
    (f) => SEARCH_FIELD_OPTIONS.find((opt) => opt.value === f)?.label || f
  );
  return `Search by ${labels.join(", ")}...`;
}

interface TransferFilterBarProps {
  searchQuery: string;
  onSearchChange: (val: string) => void;
  searchFields: TransferSearchField[];
  onSearchFieldsChange: (val: TransferSearchField[]) => void;
  typeFilter: TransferTypeFilter;
  onTypeChange: (val: TransferTypeFilter) => void;
  destinationFilter: string;
  onDestinationChange: (val: string) => void;
  destinationOptions: string[];
  dateFilter: TransferDateFilter;
  onDateFilterChange: (val: TransferDateFilter) => void;
  dateFrom: string;
  onDateFromChange: (val: string) => void;
  dateTo: string;
  onDateToChange: (val: string) => void;
  counts: { total: number; branchLocal: number; dealer: number; remote: number };
  matchingCount: number;
  isFiltered: boolean;
  onReset: () => void;
}

export const TransferFilterBar: React.FC<TransferFilterBarProps> = ({
  searchQuery,
  onSearchChange,
  searchFields,
  onSearchFieldsChange,
  typeFilter,
  onTypeChange,
  destinationFilter,
  onDestinationChange,
  destinationOptions,
  dateFilter,
  onDateFilterChange,
  dateFrom,
  onDateFromChange,
  dateTo,
  onDateToChange,
  counts,
  matchingCount,
  isFiltered,
  onReset,
}) => {
  return (
    <div className="px-3 py-3 sm:px-5 bg-slate-50/50 border-b border-slate-100 space-y-2.5">
      <div className="ipad-transfer-filter-grid grid grid-cols-3 gap-1.5 sm:gap-2">
        <CustomDropdown
          value={typeFilter}
          onChange={(val) => onTypeChange(val as TransferTypeFilter)}
          searchable={false}
          placeholder="Transfer Types"
          fitMenuContentOnDesktop
          triggerClassName="!px-1.5 !text-xs"
          options={[
            { value: "ALL", label: `Transfer Types (${counts.total})` },
            { value: "BRANCH_LOCAL", label: `Branch to Branch (${counts.branchLocal})` },
            { value: "DEALER", label: `YBC Sub-Dealer (${counts.dealer})` },
            { value: "REMOTE", label: `TVM Branch (${counts.remote})` },
          ]}
        />

        <CustomDropdown
          value={destinationFilter}
          onChange={onDestinationChange}
          searchable={destinationOptions.length > 4}
          searchPlaceholder="Filter destination..."
          placeholder="All Destinations"
          triggerClassName="!px-1.5 !text-xs"
          options={[
            { value: "ALL", label: "All Destinations" },
            ...destinationOptions.map((dest) => ({ value: dest, label: dest })),
          ]}
        />

        <div className="ipad-transfer-date-filter w-full min-w-0">
          <DateRangeFilterPopover
            fullWidth
            isAllSelected={dateFilter === "ALL"}
            startDate={dateFrom}
            endDate={dateTo}
            onApplyRange={(preset, fromIso, toIso) => {
              onDateFromChange(fromIso);
              onDateToChange(toIso);
              onDateFilterChange(preset === "all" && !fromIso && !toIso ? "ALL" : "CUSTOM");
            }}
            matchingLabel={`${matchingCount} challans`}
            triggerClassName="!px-1.5 !text-xs"
          />
        </div>
      </div>

      <div className="ipad-transfer-search-row grid grid-cols-[118px_minmax(0,1fr)_40px] items-center gap-1.5 sm:flex sm:gap-2">
        <CheckboxDropdown
          selectedValues={searchFields}
          onChange={(next) => onSearchFieldsChange(next as TransferSearchField[])}
          options={SEARCH_FIELD_OPTIONS}
          placeholder="Field Filters"
          className="w-[118px] sm:w-52 shrink-0"
        />

        <div className="relative flex-1 min-w-0">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchFields.length === 0 ? "Search challan or route..." : buildSearchPlaceholder(searchFields)}
            className="w-full min-w-0 h-10 pl-8.5 pr-8 bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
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
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center gap-1.5 rounded-xl text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors cursor-pointer sm:w-auto sm:px-3"
            aria-label="Reset filters"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Reset</span>
          </button>
        )}
      </div>
    </div>
  );
};
