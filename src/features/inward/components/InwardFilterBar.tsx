"use client";

import React from "react";
import { Bike, Calendar, ChevronDown, Factory, RotateCcw, Search, X } from "lucide-react";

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
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-2">
        <div className="relative flex-1 min-w-[210px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search Voucher No, Invoice No, Model, Chassis..."
            className="w-full h-9 pl-8.5 pr-8 bg-slate-50 focus:bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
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

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Dispatch Plant Filter */}
          <div className="relative">
            <Factory className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              value={plantFilter}
              onChange={(e) => onPlantChange(e.target.value)}
              aria-label="Filter by Dispatch Plant"
              className="h-9 pl-8 pr-7 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 appearance-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            >
              <option value="ALL">All Plants</option>
              {plantOptions.map((p) => (
                <option key={p} value={p}>
                  {p} Plant
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Model Filter */}
          <div className="relative">
            <Bike className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              value={modelFilter}
              onChange={(e) => onModelChange(e.target.value)}
              aria-label="Filter by Model"
              className="h-9 pl-8 pr-7 max-w-[190px] bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 appearance-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 truncate"
            >
              <option value="ALL">All Models</option>
              {modelOptions.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Date Filter */}
          <div className="relative">
            <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              value={dateFilter}
              onChange={(e) => onDateFilterChange(e.target.value as InwardDateFilter)}
              aria-label="Filter by Date Range"
              className="h-9 pl-8 pr-7 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 appearance-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            >
              <option value="ALL">All Time</option>
              <option value="TODAY">Today</option>
              <option value="WEEK">Last 7 Days</option>
              <option value="MONTH">Last 30 Days</option>
              <option value="CUSTOM">Custom Range</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>
      </div>

      {/* Custom Date Range Pickers */}
      {dateFilter === "CUSTOM" && (
        <div className="flex flex-wrap items-center gap-2 pt-1.5 border-t border-slate-100 text-xs">
          <span className="text-[11px] font-bold text-slate-500">Invoice Date Range:</span>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => onDateFromChange(e.target.value)}
            className="h-8 px-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800"
          />
          <span className="text-slate-400">to</span>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => onDateToChange(e.target.value)}
            className="h-8 px-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800"
          />
        </div>
      )}

      {/* Row 2: Quick Mode Filter Chips & Reset */}
      <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mr-0.5">
            Quick Filter:
          </span>
          {(
            [
              { id: "ALL", label: "All Inwards", count: counts.total },
              { id: "BULK_DISPATCH", label: "Bulk Inward", count: counts.bulk },
              { id: "SINGLE_ENTRY", label: "Single-Unit Entry", count: counts.single },
            ] as const
          ).map((chip) => {
            const active = modeFilter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => onModeChange(chip.id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  active
                    ? "bg-blue-600 text-white shadow-2xs"
                    : "bg-slate-100 hover:bg-slate-200/80 text-slate-600 border border-slate-200/70"
                }`}
              >
                <span>{chip.label}</span>
                <span
                  className={`font-mono text-[10px] px-1.5 py-0.2 rounded-full ${
                    active ? "bg-white/20 text-white" : "bg-white text-slate-700 border border-slate-200"
                  }`}
                >
                  {chip.count}
                </span>
              </button>
            );
          })}
        </div>

        {isFiltered && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 cursor-pointer transition-colors"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset Filters</span>
          </button>
        )}
      </div>
    </div>
  );
};
