"use client";

import React from "react";
import { Bike, Factory, RotateCcw, Search, X } from "lucide-react";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import { DateRangeFilterPopover } from "@/components/ui/DateRangeFilterPopover";

export type InwardModeFilter = "ALL" | "BULK_DISPATCH" | "SINGLE_ENTRY";
export type InwardDateFilter = "ALL" | "TODAY" | "WEEK" | "MONTH" | "CUSTOM";

interface InwardFilterBarProps {
  searchQuery: string;
  onSearchChange: (val: string) => void;
  modeFilter: InwardModeFilter;
  onModeChange: (val: InwardModeFilter) => void;
  plantFilter: string;
  onPlantChange: (val: string) => void;
  plantOptions: string[];
  modelFilter: string;
  onModelChange: (val: string) => void;
  modelOptions: string[];
  dateFilter: InwardDateFilter;
  onDateFilterChange: (val: InwardDateFilter) => void;
  dateFrom: string;
  onDateFromChange: (val: string) => void;
  dateTo: string;
  onDateToChange: (val: string) => void;
  counts: { total: number; bulk: number; single: number };
  isFiltered: boolean;
  onReset: () => void;
}

export const InwardFilterBar: React.FC<InwardFilterBarProps> = ({
  searchQuery,
  onSearchChange,
  modeFilter,
  onModeChange,
  plantFilter,
  onPlantChange,
  plantOptions,
  modelFilter,
  onModelChange,
  modelOptions,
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
      {/* Row 1: Search & Dropdown Filters */}
      <div className="ipad-inward-filter-controls flex flex-col lg:flex-row items-stretch lg:items-center gap-2.5">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search Voucher No, Invoice No, Model, Chassis..."
            className="w-full h-10 pl-9 pr-8 bg-white border border-slate-300 hover:border-slate-400 rounded-xl text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all shadow-2xs"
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

        <div className="ipad-inward-dropdowns grid grid-cols-3 md:grid-cols-1 lg:flex lg:flex-nowrap items-center gap-1 sm:gap-2 w-full lg:w-auto shrink-0">
          {/* Dispatch Plant Filter */}
          <CustomDropdown
            value={plantFilter}
            onChange={onPlantChange}
            searchable={false}
            ariaLabel="Filter by Dispatch Plant"
            className="w-full sm:w-auto min-w-0"
            triggerClassName="!h-9 sm:!h-10 !px-1.5 sm:!px-3 !gap-1 sm:!gap-1.5 !text-[11px] sm:!text-sm"
            icon={<Factory className="w-3 h-3 sm:w-4 sm:h-4 text-slate-400 shrink-0" />}
            options={[
              { value: "ALL", label: "All Plants" },
              ...plantOptions.map((p) => ({ value: p, label: `${p} Plant` })),
            ]}
          />

          {/* Model Filter */}
          <CustomDropdown
            value={modelFilter}
            onChange={onModelChange}
            searchable={modelOptions.length > 6}
            searchPlaceholder="Search model..."
            ariaLabel="Filter by Model"
            className="w-full sm:w-auto sm:max-w-[200px] min-w-0"
            triggerClassName="!h-9 sm:!h-10 !px-1.5 sm:!px-3 !gap-1 sm:!gap-1.5 !text-[11px] sm:!text-sm"
            icon={<Bike className="w-3 h-3 sm:w-4 sm:h-4 text-slate-400 shrink-0" />}
            options={[
              { value: "ALL", label: "All Models" },
              ...modelOptions.map((m) => ({ value: m, label: m })),
            ]}
          />

          {/* Date Filter (Matching Stock Yard Date Range Filter) */}
          <div className="ipad-inward-date-filter">
            <DateRangeFilterPopover
              isAllSelected={dateFilter === "ALL"}
              startDate={dateFrom}
              endDate={dateTo}
              onApplyRange={(preset, fromIso, toIso) => {
                onDateFromChange(fromIso);
                onDateToChange(toIso);
                onDateFilterChange(preset === "all" && !fromIso && !toIso ? "ALL" : "CUSTOM");
              }}
              matchingLabel={`${counts.total} inward entries`}
              triggerClassName="!h-9 sm:!h-10 !px-2 sm:!px-3.5"
            />
          </div>
        </div>
      </div>

      {/* Row 2: Quick Mode Filter Chips & Reset */}
      <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="grid grid-cols-3 sm:flex sm:flex-wrap items-center gap-1.5 w-full sm:w-auto">
          <span className="col-span-3 sm:col-span-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider sm:mr-0.5">
            Quick Filter:
          </span>
          {(
            [
              { id: "ALL", label: "All Inwards", shortLabel: "All", count: counts.total },
              { id: "BULK_DISPATCH", label: "Bulk Inward", shortLabel: "Bulk", count: counts.bulk },
              { id: "SINGLE_ENTRY", label: "Single-Unit Entry", shortLabel: "Single-Unit", count: counts.single },
            ] as const
          ).map((chip) => {
            const active = modeFilter === chip.id;
            return (
            <button
              key={chip.id}
              type="button"
              onClick={() => onModeChange(chip.id)}
              aria-label={chip.label}
              className={`inline-flex items-center justify-between sm:justify-start gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs border cursor-pointer transition-colors whitespace-nowrap ${
                active
                  ? "bg-blue-600 text-white border-transparent font-semibold shadow-2xs"
                  : "bg-slate-100 hover:bg-slate-200/80 text-slate-600 font-medium border-slate-200/70"
              }`}
            >
                <span className="sm:hidden">{chip.shortLabel}</span>
                <span className="hidden sm:inline">{chip.label}</span>
                <span
                  className={`tabular-nums text-[10px] px-1.5 py-0.2 rounded-full ${
                    active ? "bg-white/20 text-white" : "bg-white text-slate-700 border border-slate-200"
                  }`}
                >
                  {chip.count}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onReset}
          disabled={!isFiltered}
          tabIndex={isFiltered ? 0 : -1}
          aria-hidden={!isFiltered}
          className={`w-full sm:w-auto items-center justify-center gap-1 px-2.5 py-1.5 sm:py-1 rounded-lg text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors shrink-0 ${
            isFiltered ? "inline-flex opacity-100 cursor-pointer" : "hidden sm:inline-flex opacity-0 pointer-events-none"
          }`}
        >
          <RotateCcw className="w-3 h-3" />
          <span>Reset Filters</span>
        </button>
      </div>
    </div>
  );
};
