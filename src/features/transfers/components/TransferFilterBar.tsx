"use client";

import React from "react";
import { RotateCcw, Search, X } from "lucide-react";
import { TransferFiltersPopover, type TransferFieldConfigItem } from "./TransferFiltersPopover";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import { DateRangeFilterPopover } from "@/components/ui/DateRangeFilterPopover";
import {
  TransferDateFilter,
  TransferSearchField,
  TransferTypeFilter,
} from "../useTransferFilters";

const SEARCH_FIELD_OPTIONS: TransferFieldConfigItem[] = [
  { value: "DATE", label: "Date", desc: "Dispatch challan date (YYYY-MM-DD)" },
  { value: "ENGINE_NO", label: "Engine No", desc: "Factory stamped engine block serial" },
  { value: "CHASSIS_NO", label: "Chassis No", desc: "Vehicle identification number (VIN)" },
  { value: "MODEL_CODE", label: "Model Code", desc: "Vehicle model name & variant code" },
];

function buildSearchPlaceholder(fields: TransferSearchField[]): string {
  if (fields.length === 0) {
    return "Search challan no, destination, VIN, model, driver, value (select Date in Transfer Filters for date)...";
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
  modelOptions: { value: string; label: string }[];
  selectedModels: string[];
  onModelsChange: (val: string[]) => void;
  seriesOptions: { value: string; label: string }[];
  selectedSeries: string[];
  onSeriesChange: (val: string[]) => void;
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
  modelOptions,
  selectedModels,
  onModelsChange,
  seriesOptions,
  selectedSeries,
  onSeriesChange,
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
    <div className="transfer-filter-layout px-3 py-3 sm:px-5 bg-slate-50/50 border-b border-slate-100 space-y-2.5">
      <div className="transfer-filter-primary-row ipad-transfer-filter-grid grid grid-cols-3 gap-1.5 sm:gap-2">
        <CustomDropdown
          value={typeFilter}
          onChange={(val) => onTypeChange(val as TransferTypeFilter)}
          searchable={false}
          placeholder="Transfer Types"
          fitMenuContentOnDesktop
          triggerClassName="!px-3.5 !text-xs sm:!text-sm"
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
          triggerClassName="!px-3.5 !text-xs sm:!text-sm"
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
            triggerClassName="!px-4 !text-xs sm:!text-sm"
          />
        </div>
      </div>

      <div className="ipad-transfer-search-row flex flex-col sm:flex-row sm:flex-wrap lg:flex-nowrap items-stretch sm:items-center gap-1.5 sm:gap-2">
        <TransferFiltersPopover
          fields={SEARCH_FIELD_OPTIONS}
          selectedFields={searchFields}
          onFieldsChange={onSearchFieldsChange}
          modelOptions={modelOptions}
          selectedModels={selectedModels}
          onModelsChange={onModelsChange}
          seriesOptions={seriesOptions}
          selectedSeries={selectedSeries}
          onSeriesChange={onSeriesChange}
          matchingCount={matchingCount}
          totalCount={counts.total}
          className="w-full sm:w-auto shrink-0"
        />

        <div className="relative flex-1 min-w-[180px]">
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
