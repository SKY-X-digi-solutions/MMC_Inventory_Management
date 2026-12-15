"use client";

import React, { useEffect, useRef, useState } from "react";
import { ChevronDown, SlidersHorizontal } from "lucide-react";
import type { TransferSearchField } from "../useTransferFilters";

export interface TransferFieldConfigItem {
  value: TransferSearchField;
  label: string;
  desc: string;
}

interface TransferFiltersPopoverProps {
  fields: TransferFieldConfigItem[];
  selectedFields: TransferSearchField[];
  onFieldsChange: (next: TransferSearchField[]) => void;
  modelOptions: { value: string; label: string }[];
  selectedModels: string[];
  onModelsChange: (next: string[]) => void;
  seriesOptions: { value: string; label: string }[];
  selectedSeries: string[];
  onSeriesChange: (next: string[]) => void;
  matchingCount: number;
  totalCount: number;
  className?: string;
}

type FilterTab = "fields" | "models" | "series";

/**
 * Multi-tab popover for toggling optional Transfer Register columns and filtering by vehicle model or series.
 */
export function TransferFiltersPopover({
  fields,
  selectedFields,
  onFieldsChange,
  modelOptions,
  selectedModels,
  onModelsChange,
  seriesOptions,
  selectedSeries,
  onSeriesChange,
  matchingCount,
  totalCount,
  className = "",
}: TransferFiltersPopoverProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<FilterTab>("fields");
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const activeTotalCount = selectedFields.length + selectedModels.length + selectedSeries.length;

  const toggleItem = <T extends string>(current: T[], item: T, setter: (next: T[]) => void) => {
    if (current.includes(item)) {
      setter(current.filter((entry) => entry !== item));
      return;
    }
    setter([...current, item]);
  };

  const handleCheckAll = () => {
    if (activeTab === "fields") {
      onFieldsChange(fields.map((f) => f.value));
      return;
    }
    if (activeTab === "models") {
      onModelsChange(modelOptions.map((m) => m.value));
      return;
    }
    onSeriesChange(seriesOptions.map((s) => s.value));
  };

  const handleResetTab = () => {
    if (activeTab === "fields") {
      onFieldsChange([]);
      return;
    }
    if (activeTab === "models") {
      onModelsChange([]);
      return;
    }
    onSeriesChange([]);
  };

  const renderNumberedRow = (
    key: string,
    index: number,
    label: string,
    description: string,
    checked: boolean,
    onToggle: () => void
  ) => (
    <label
      key={key}
      className={`flex items-center justify-between py-1.5 px-2 rounded-lg border text-xs cursor-pointer transition-colors select-none ${
        checked
          ? "border-blue-400 bg-blue-50/70 text-blue-950 font-semibold shadow-2xs"
          : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 font-medium"
      }`}
    >
      <div className="min-w-0 pr-2">
        <div className="flex items-center gap-1">
          <span className="text-[11px] font-medium text-slate-400 tabular-nums w-4 shrink-0">
            {index + 1}.
          </span>
          <span className="text-xs font-semibold text-slate-800 truncate">{label}</span>
        </div>
        <span className="text-[11px] text-slate-500 block font-normal truncate pl-5">
          {description}
        </span>
      </div>
      <input
        type="checkbox"
        checked={checked}
        onChange={onToggle}
        className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 h-3.5 w-3.5 cursor-pointer shrink-0"
      />
    </label>
  );

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        className={`w-full inline-flex items-center justify-between sm:justify-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium border transition-all cursor-pointer shadow-2xs whitespace-nowrap ${
          activeTotalCount > 0
            ? "bg-blue-50 text-blue-900 border-blue-400 ring-2 ring-blue-100"
            : "bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-50"
        }`}
        title="Toggle table columns and filter by vehicle model or series"
      >
        <span className="inline-flex items-center gap-1.5 min-w-0">
          <SlidersHorizontal className="h-3.5 w-3.5 text-blue-600 shrink-0" />
          <span className="truncate">Transfer Filters</span>
          {activeTotalCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-600 text-white leading-tight">
              {activeTotalCount}
            </span>
          )}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-slate-400 transition-transform duration-200 shrink-0 ${
            isOpen ? "rotate-180 text-blue-600" : ""
          }`}
        />
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-label="Transfer Filters"
          className="ipad-filter-popover ipad-vehicle-filter-popover absolute left-0 top-full mt-2 z-50 w-[min(330px,calc(100vw-2.5rem))] sm:w-[356px] max-h-[65dvh] overflow-y-auto sm:max-h-none sm:overflow-visible bg-white rounded-xl shadow-xl border border-slate-200 p-2.5 space-y-2 animate-in fade-in zoom-in-95 duration-150"
        >
          {/* Popover Header */}
          <div className="flex items-center justify-between pb-1.5 border-b border-slate-100">
            <div className="flex items-center gap-1.5 min-w-0">
              <div className="p-1 bg-blue-50 text-blue-600 rounded-lg shrink-0">
                <SlidersHorizontal className="h-3.5 w-3.5" />
              </div>
              <div className="min-w-0">
                <span className="text-xs font-semibold text-slate-900 block leading-tight">
                  Transfer Filters
                </span>
                <span className="text-[11px] text-slate-500 block truncate">
                  Toggle columns, models &amp; series
                </span>
              </div>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] shrink-0 pl-2">
              <button
                type="button"
                onClick={handleCheckAll}
                className="font-semibold text-blue-600 hover:underline cursor-pointer"
              >
                Check All
              </button>
              <span className="text-slate-300">&bull;</span>
              <button
                type="button"
                onClick={handleResetTab}
                className="font-medium text-slate-500 hover:underline cursor-pointer"
              >
                Reset
              </button>
            </div>
          </div>

          {/* Segmented Tabs: Fields | Models | Series */}
          <div className="flex items-center p-0.5 bg-slate-100 rounded-lg text-[11px] font-medium gap-0.5">
            <button
              type="button"
              onClick={() => setActiveTab("fields")}
              className={`flex-1 py-1 px-1.5 rounded-md text-center transition-all cursor-pointer whitespace-nowrap ${
                activeTab === "fields"
                  ? "bg-white text-blue-700 shadow-2xs font-semibold"
                  : "text-slate-600 hover:text-slate-900 font-medium"
              }`}
            >
              Fields ({selectedFields.length}/{fields.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("models")}
              className={`flex-1 py-1 px-1.5 rounded-md text-center transition-all cursor-pointer whitespace-nowrap ${
                activeTab === "models"
                  ? "bg-white text-blue-700 shadow-2xs font-semibold"
                  : "text-slate-600 hover:text-slate-900 font-medium"
              }`}
            >
              Models ({selectedModels.length}/{modelOptions.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("series")}
              className={`flex-1 py-1 px-1.5 rounded-md text-center transition-all cursor-pointer whitespace-nowrap ${
                activeTab === "series"
                  ? "bg-white text-blue-700 shadow-2xs font-semibold"
                  : "text-slate-600 hover:text-slate-900 font-medium"
              }`}
            >
              Series ({selectedSeries.length}/{seriesOptions.length})
            </button>
          </div>

          {/* Scrollable Numbered Rows */}
          <div className="space-y-1 max-h-52 overflow-y-auto pr-1">
            {activeTab === "fields" &&
              fields.map((field, idx) =>
                renderNumberedRow(
                  field.value,
                  idx,
                  field.label,
                  field.desc,
                  selectedFields.includes(field.value),
                  () => toggleItem(selectedFields, field.value, onFieldsChange)
                )
              )}

            {activeTab === "models" &&
              (modelOptions.length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-400">
                  No vehicle models in recorded challans.
                </p>
              ) : (
                modelOptions.map((opt, idx) =>
                  renderNumberedRow(
                    opt.value,
                    idx,
                    opt.label,
                    "Filter challans containing this vehicle model",
                    selectedModels.includes(opt.value),
                    () => toggleItem(selectedModels, opt.value, onModelsChange)
                  )
                )
              ))}

            {activeTab === "series" &&
              (seriesOptions.length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-400">
                  No vehicle series in recorded challans.
                </p>
              ) : (
                seriesOptions.map((opt, idx) =>
                  renderNumberedRow(
                    opt.value,
                    idx,
                    opt.label,
                    "Filter challans in this vehicle series",
                    selectedSeries.includes(opt.value),
                    () => toggleItem(selectedSeries, opt.value, onSeriesChange)
                  )
                )
              ))}
          </div>

          {/* Popover Footer */}
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-xs text-slate-500 font-normal">
              {matchingCount} of {totalCount} challans visible
            </span>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs cursor-pointer shadow-2xs transition-all"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
