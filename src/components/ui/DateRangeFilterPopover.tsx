"use client";

import React, { useEffect, useRef, useState } from "react";
import { Calendar, ChevronDown } from "lucide-react";
import { CustomDatePicker } from "./CustomDatePicker";

export type DatePresetId =
  | "all"
  | "today"
  | "yesterday"
  | "this_week"
  | "this_month"
  | "last_month"
  | "custom";

function getLocalDateStr(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatShortDate(iso: string): string {
  if (!iso) return "";
  const [y, m, d] = iso.split("-");
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y.slice(-2)}`;
}

const PRESETS: { id: Exclude<DatePresetId, "custom">; label: string }[] = [
  { id: "all", label: "All Time" },
  { id: "today", label: "Today" },
  { id: "yesterday", label: "Yesterday" },
  { id: "this_week", label: "This Week" },
  { id: "this_month", label: "This Month" },
  { id: "last_month", label: "Last Month" },
];

interface DateRangeFilterPopoverProps {
  isAllSelected: boolean;
  startDate: string;
  endDate: string;
  onApplyRange: (preset: DatePresetId, fromIso: string, toIso: string) => void;
  matchingLabel?: string;
  fullWidth?: boolean;
  triggerClassName?: string;
  popoverAlign?: "left" | "right" | "responsive";
  placement?: "auto" | "down";
}

export const DateRangeFilterPopover: React.FC<DateRangeFilterPopoverProps> = ({
  isAllSelected,
  startDate,
  endDate,
  onApplyRange,
  matchingLabel,
  fullWidth = false,
  triggerClassName = "",
  popoverAlign = "right",
  placement = "auto",
}) => {
  const [open, setOpen] = useState(false);
  const [openUpward, setOpenUpward] = useState(false);
  const [shiftX, setShiftX] = useState(0);
  const [activePreset, setActivePreset] = useState<DatePresetId>("all");
  const containerRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isAllSelected && !startDate && !endDate) {
      setActivePreset("all");
    }
  }, [isAllSelected, startDate, endDate]);

  useEffect(() => {
    if (!open) {
      setShiftX(0);
      return;
    }
    const updatePlacement = () => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const spaceBelow = window.innerHeight - rect.bottom;
      setOpenUpward(
        placement === "down" || window.innerWidth < 640
          ? false
          : spaceBelow < 320 && rect.top > spaceBelow
      );

      const popEl = popoverRef.current;
      if (popEl) {
        const popWidth = popEl.getBoundingClientRect().width;
        const margin = 12;
        const mainEl = containerRef.current?.closest("main");
        const mainRect = mainEl?.getBoundingClientRect();
        const minLeft = mainRect && window.innerWidth >= 768 ? Math.max(margin, mainRect.left + margin) : margin;
        const maxRight = mainRect && window.innerWidth >= 768
          ? Math.min(window.innerWidth - margin, mainRect.right - margin)
          : window.innerWidth - margin;

        const isLeftAligned =
          popoverAlign === "left" || (popoverAlign === "responsive" && window.innerWidth < 640);
        const naturalLeft = isLeftAligned ? rect.left : rect.right - popWidth;

        let shift = 0;
        if (naturalLeft + popWidth > maxRight) {
          shift = maxRight - (naturalLeft + popWidth);
        }
        if (naturalLeft + shift < minLeft) {
          shift = minLeft - naturalLeft;
        }
        setShiftX(Math.round(shift));
      }
    };
    updatePlacement();
    const rafId = window.requestAnimationFrame(updatePlacement);
    const handleOutside = (e: MouseEvent) => {
      const target = e.target;
      if (!(target instanceof Element)) return;
      if (target.closest('[role="dialog"][aria-label^="Choose "]')) return;
      if (containerRef.current && !containerRef.current.contains(target)) setOpen(false);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", updatePlacement);
    window.addEventListener("scroll", updatePlacement, true);
    return () => {
      window.cancelAnimationFrame(rafId);
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", updatePlacement);
      window.removeEventListener("scroll", updatePlacement, true);
    };
  }, [open, popoverAlign, placement]);

  const applyPreset = (preset: Exclude<DatePresetId, "custom">) => {
    setActivePreset(preset);
    const now = new Date();
    const todayStr = getLocalDateStr(now);

    if (preset === "all") {
      onApplyRange("all", "", "");
    } else if (preset === "today") {
      onApplyRange("today", todayStr, todayStr);
    } else if (preset === "yesterday") {
      const yest = new Date(now);
      yest.setDate(yest.getDate() - 1);
      const yestStr = getLocalDateStr(yest);
      onApplyRange("yesterday", yestStr, yestStr);
    } else if (preset === "this_week") {
      const weekAgo = new Date(now);
      weekAgo.setDate(weekAgo.getDate() - 6);
      onApplyRange("this_week", getLocalDateStr(weekAgo), todayStr);
    } else if (preset === "this_month") {
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
      onApplyRange("this_month", getLocalDateStr(firstDay), todayStr);
    } else if (preset === "last_month") {
      const firstLast = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const lastLast = new Date(now.getFullYear(), now.getMonth(), 0);
      onApplyRange("last_month", getLocalDateStr(firstLast), getLocalDateStr(lastLast));
    }
    setOpen(false);
  };

  const hasFilter = !isAllSelected || Boolean(startDate) || Boolean(endDate);

  const buttonText =
    activePreset !== "all" && activePreset !== "custom"
      ? PRESETS.find((p) => p.id === activePreset)?.label || "Date Filter"
      : startDate && endDate
      ? `${formatShortDate(startDate)} → ${formatShortDate(endDate)}`
      : startDate
      ? `From ${formatShortDate(startDate)}`
      : endDate
      ? `Up to ${formatShortDate(endDate)}`
      : "Date Filter";
  const popoverAlignmentClass =
    popoverAlign === "left"
      ? "left-0"
      : popoverAlign === "responsive"
      ? "left-0 sm:left-auto sm:right-0"
      : "right-0";

  return (
    <div ref={containerRef} className={`relative min-w-0 ${fullWidth ? "w-full" : "w-full sm:w-auto"}`}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label="Date Filter"
        className={`app-dropdown-trigger ${
          fullWidth ? "w-full justify-between px-4" : "w-full sm:w-auto justify-center px-4"
        } inline-flex items-center gap-1.5 py-2 sm:py-1.5 rounded-full text-xs sm:text-sm font-medium border transition-all cursor-pointer shadow-2xs whitespace-nowrap ${
          hasFilter
            ? "bg-blue-50 text-blue-700 border-blue-400 hover:bg-blue-100 ring-2 ring-blue-100"
            : open
            ? "bg-white text-blue-700 border-slate-900"
            : "bg-white text-slate-700 border-slate-300 hover:border-blue-400 hover:text-blue-600 hover:bg-slate-50"
        } ${triggerClassName}`}
      >
        <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
          <Calendar className="h-3.5 w-3.5 text-blue-600 shrink-0" />
          <span className="truncate">{buttonText}</span>
          {hasFilter && <span className="h-2 w-2 rounded-full bg-blue-600 shrink-0" />}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-slate-400 transition-transform duration-200 shrink-0 ${
            open ? "rotate-180 text-blue-600" : ""
          }`}
        />
      </button>

      {open && (
        <div
          ref={popoverRef}
          style={
            shiftX !== 0
              ? popoverAlign === "left" ||
                (popoverAlign === "responsive" &&
                  typeof window !== "undefined" &&
                  window.innerWidth < 640)
                ? { marginLeft: `${shiftX}px` }
                : { marginRight: `${-shiftX}px` }
              : undefined
          }
          className={`ipad-filter-popover absolute ${popoverAlignmentClass} ${
            openUpward ? "bottom-full mb-1.5" : "top-full mt-1.5"
          } z-[60] w-[min(320px,calc(100vw-24px))] max-h-[65dvh] overflow-y-auto sm:max-h-none sm:overflow-visible bg-white rounded-xl shadow-lg border border-slate-200 p-3 space-y-2.5 animate-in fade-in duration-100`}
        >
          <div className="flex items-center justify-between pb-1.5 border-b border-slate-100">
            <div className="flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-blue-600" />
              <span className="text-sm font-semibold text-slate-900">Date Range Filter</span>
            </div>
            {hasFilter && (
              <button
                type="button"
                onClick={() => applyPreset("all")}
                className="text-xs font-medium text-rose-600 hover:underline cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>

          {/* Quick Presets Grid */}
          <div>
            <span className="text-xs font-semibold text-slate-500 block mb-1.5">
              Quick Presets
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {PRESETS.map((preset) => {
                const isActive = activePreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset.id)}
                    className={`px-1.5 py-1.5 text-xs rounded-lg transition-all text-center cursor-pointer ${
                      isActive
                        ? "bg-blue-600 text-white font-semibold shadow-xs"
                        : "bg-slate-50 text-slate-700 hover:bg-slate-100 font-medium border border-slate-200"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Date Range */}
          <div className="pt-1.5 border-t border-slate-100 space-y-1.5">
            <span className="text-xs font-semibold text-slate-500 block">
              Custom Date Range
            </span>
            <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2 text-xs">
              <div>
                <label className="text-xs font-medium text-slate-600 block mb-0.5">From Date</label>
                <CustomDatePicker
                  compact
                  placeholder="mm/dd/yyyy"
                  value={startDate}
                  onChange={(date) => {
                    setActivePreset("custom");
                    onApplyRange("custom", date, endDate);
                  }}
                />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600 block mb-0.5">To Date</label>
                <CustomDatePicker
                  compact
                  placeholder="mm/dd/yyyy"
                  value={endDate}
                  onChange={(date) => {
                    setActivePreset("custom");
                    onApplyRange("custom", startDate, date);
                  }}
                />
              </div>
            </div>
          </div>

          <div className="pt-1.5 border-t border-slate-100 flex items-center justify-between">
            <span className="text-xs text-slate-500">{matchingLabel || ""}</span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs cursor-pointer transition-colors shadow-2xs"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
