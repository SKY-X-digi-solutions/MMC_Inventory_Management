"use client";

import React, { useState, useRef, useEffect, useCallback, useId, useMemo } from "react";
import { createPortal } from "react-dom";
import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const WEEKDAY_LABELS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

const POPUP_WIDTH = 248;
const POPUP_ESTIMATED_HEIGHT = 300;
const COMPACT_POPUP_WIDTH = 220;
const COMPACT_POPUP_ESTIMATED_HEIGHT = 270;
const VIEWPORT_MARGIN = 12;

export interface ParsedIsoDate {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
}

/** Formats numeric Y/M/D parts into YYYY-MM-DD without UTC timezone shifts. */
export function toIsoDateString(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** Returns local calendar today in YYYY-MM-DD format. */
export function getLocalTodayIso(): string {
  const now = new Date();
  return toIsoDateString(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

/** Parses YYYY-MM-DD (or ISO prefix YYYY-MM-DDTHH:...) strictly in local calendar terms. */
export function parseIsoDate(iso: string | undefined | null): ParsedIsoDate | null {
  if (!iso) return null;
  const match = String(iso).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const probe = new Date(year, month - 1, day);
  if (
    probe.getFullYear() !== year ||
    probe.getMonth() !== month - 1 ||
    probe.getDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

/** Formats YYYY-MM-DD into DD-MM-YYYY for display. */
export function formatDisplayDate(iso: string | undefined | null): string {
  const parsed = parseIsoDate(iso);
  if (!parsed) return "";
  return `${String(parsed.day).padStart(2, "0")}-${String(parsed.month).padStart(2, "0")}-${String(parsed.year).padStart(4, "0")}`;
}

/** Shifts a YYYY-MM-DD date string by deltaDays using local calendar arithmetic. */
export function shiftIsoDays(iso: string, deltaDays: number): string {
  const parsed = parseIsoDate(iso);
  if (!parsed) return getLocalTodayIso();
  const dt = new Date(parsed.year, parsed.month - 1, parsed.day + deltaDays);
  return toIsoDateString(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
}

/** Shifts a YYYY-MM-DD date string by deltaMonths, clamping day to target month's length. */
export function shiftIsoMonths(iso: string, deltaMonths: number): string {
  const parsed = parseIsoDate(iso);
  if (!parsed) return getLocalTodayIso();
  const targetMonthIndex = parsed.month - 1 + deltaMonths;
  const targetFirst = new Date(parsed.year, targetMonthIndex, 1);
  const maxDay = new Date(targetFirst.getFullYear(), targetFirst.getMonth() + 1, 0).getDate();
  const clampedDay = Math.min(parsed.day, maxDay);
  return toIsoDateString(targetFirst.getFullYear(), targetFirst.getMonth() + 1, clampedDay);
}

export interface CalendarCell {
  iso: string;
  day: number;
  inCurrentMonth: boolean;
}

/** Builds a 42-cell (6x7) Sunday-first grid for the given year & 1-indexed month. */
export function buildCalendarGrid(year: number, month: number): CalendarCell[] {
  const firstDayOfWeek = new Date(year, month - 1, 1).getDay();
  const startOffset = -firstDayOfWeek;
  const cells: CalendarCell[] = [];
  for (let i = 0; i < 42; i++) {
    const dt = new Date(year, month - 1, 1 + startOffset + i);
    const cellYear = dt.getFullYear();
    const cellMonth = dt.getMonth() + 1;
    const cellDay = dt.getDate();
    cells.push({
      iso: toIsoDateString(cellYear, cellMonth, cellDay),
      day: cellDay,
      inCurrentMonth: cellYear === year && cellMonth === month,
    });
  }
  return cells;
}

interface CustomDatePickerProps {
  id?: string;
  label?: string;
  required?: boolean;
  value: string; // Expected YYYY-MM-DD or ""
  onChange: (isoDate: string) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  compact?: boolean;
}

export const CustomDatePicker: React.FC<CustomDatePickerProps> = ({
  id,
  label,
  required = false,
  value,
  onChange,
  placeholder = "DD-MM-YYYY",
  disabled = false,
  className = "",
  compact = false,
}) => {
  const generatedId = useId();
  const triggerId = id || `date-picker-${generatedId}`;
  const dialogId = `${triggerId}-dialog`;
  const errorId = `${triggerId}-error`;

  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const pendingFocusIsoRef = useRef<string | null>(null);

  const todayIso = getLocalTodayIso();
  const parsedSelected = useMemo(() => parseIsoDate(value), [value]);
  const initialFocusIso = parsedSelected
    ? toIsoDateString(parsedSelected.year, parsedSelected.month, parsedSelected.day)
    : todayIso;

  const [isOpen, setIsOpen] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [viewYear, setViewYear] = useState<number>(
    () => (parsedSelected ?? parseIsoDate(todayIso)!).year
  );
  const [viewMonth, setViewMonth] = useState<number>(
    () => (parsedSelected ?? parseIsoDate(todayIso)!).month
  );
  const [focusedIso, setFocusedIso] = useState<string>(initialFocusIso);
  const [popupCoords, setPopupCoords] = useState<{ top: number; left: number }>({
    top: 0,
    left: 0,
  });

  const normalizedSelectedIso = parsedSelected
    ? toIsoDateString(parsedSelected.year, parsedSelected.month, parsedSelected.day)
    : "";

  const displayText = formatDisplayDate(value);

  // Clear required validation message once a valid date is chosen
  useEffect(() => {
    if (normalizedSelectedIso && validationError) {
      setValidationError(null);
    }
  }, [normalizedSelectedIso, validationError]);

  const updatePopupPosition = useCallback(() => {
    const triggerEl = triggerRef.current;
    if (!triggerEl) return;
    const rect = triggerEl.getBoundingClientRect();
    const maxAllowedWidth = Math.max(220, window.innerWidth - VIEWPORT_MARGIN * 2);
    const popupHeight =
      popupRef.current?.offsetHeight ||
      (compact ? COMPACT_POPUP_ESTIMATED_HEIGHT : POPUP_ESTIMATED_HEIGHT);
    const popupWidth = Math.min(
      popupRef.current?.offsetWidth || (compact ? COMPACT_POPUP_WIDTH : POPUP_WIDTH),
      maxAllowedWidth
    );

    let left = rect.left;
    if (left + popupWidth > window.innerWidth - VIEWPORT_MARGIN) {
      left = Math.max(VIEWPORT_MARGIN, rect.right - popupWidth);
    }
    left = Math.max(
      VIEWPORT_MARGIN,
      Math.min(left, window.innerWidth - popupWidth - VIEWPORT_MARGIN)
    );

    let top = rect.bottom + 6;
    const maxTop = window.innerHeight - popupHeight - VIEWPORT_MARGIN;
    if (top + popupHeight > window.innerHeight - VIEWPORT_MARGIN) {
      top = Math.max(VIEWPORT_MARGIN, maxTop);
    }

    setPopupCoords({ top, left });
  }, [compact]);

  const openPicker = useCallback(() => {
    if (disabled) return;
    const anchor = parseIsoDate(normalizedSelectedIso) ?? parseIsoDate(getLocalTodayIso())!;
    const anchorIso = toIsoDateString(anchor.year, anchor.month, anchor.day);
    setViewYear(anchor.year);
    setViewMonth(anchor.month);
    setFocusedIso(anchorIso);
    pendingFocusIsoRef.current = anchorIso;
    setIsOpen(true);
  }, [disabled, normalizedSelectedIso]);

  const closePicker = useCallback((restoreTriggerFocus = false) => {
    setIsOpen(false);
    if (restoreTriggerFocus) {
      requestAnimationFrame(() => {
        triggerRef.current?.focus();
      });
    }
  }, []);

  // Recompute popup position when opened, scrolled, or viewport resizes
  useEffect(() => {
    if (!isOpen) return;
    updatePopupPosition();
    const frame = requestAnimationFrame(() => {
      updatePopupPosition();
      const targetIso = pendingFocusIsoRef.current;
      if (targetIso && popupRef.current) {
        const dayBtn = popupRef.current.querySelector<HTMLButtonElement>(
          `[data-date-iso="${targetIso}"]`
        );
        dayBtn?.focus();
        pendingFocusIsoRef.current = null;
      }
    });

    const handleReposition = () => updatePopupPosition();
    window.addEventListener("resize", handleReposition);
    window.addEventListener("scroll", handleReposition, true);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", handleReposition);
      window.removeEventListener("scroll", handleReposition, true);
    };
  }, [isOpen, updatePopupPosition]);

  // Outside click and Escape key handling while open
  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        containerRef.current &&
        !containerRef.current.contains(target) &&
        popupRef.current &&
        !popupRef.current.contains(target)
      ) {
        closePicker(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        closePicker(true);
        return;
      }

      if (e.key === "Tab" && popupRef.current) {
        const focusable = Array.from(
          popupRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]):not([tabindex="-1"])'
          )
        );
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (!popupRef.current.contains(document.activeElement)) {
          e.preventDefault();
          (e.shiftKey ? last : first).focus();
          return;
        }
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown, true);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown, true);
    };
  }, [isOpen, closePicker]);

  // Move focus when keyboard arrow navigation switches months
  useEffect(() => {
    if (!isOpen || !pendingFocusIsoRef.current || !popupRef.current) return;
    const targetIso = pendingFocusIsoRef.current;
    const frame = requestAnimationFrame(() => {
      const dayBtn = popupRef.current?.querySelector<HTMLButtonElement>(
        `[data-date-iso="${targetIso}"]`
      );
      if (dayBtn) {
        dayBtn.focus();
        pendingFocusIsoRef.current = null;
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [isOpen, viewYear, viewMonth, focusedIso]);

  const calendarCells = useMemo(
    () => buildCalendarGrid(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  const navigateMonth = (delta: number) => {
    const dt = new Date(viewYear, viewMonth - 1 + delta, 1);
    const nextYear = dt.getFullYear();
    const nextMonth = dt.getMonth() + 1;
    setViewYear(nextYear);
    setViewMonth(nextMonth);

    const nextCells = buildCalendarGrid(nextYear, nextMonth);
    if (!nextCells.some((c) => c.iso === focusedIso)) {
      const nextFocus =
        normalizedSelectedIso && nextCells.some((c) => c.iso === normalizedSelectedIso)
          ? normalizedSelectedIso
          : toIsoDateString(nextYear, nextMonth, 1);
      setFocusedIso(nextFocus);
    }
  };

  const focusAndSyncDate = (nextIso: string) => {
    const parsed = parseIsoDate(nextIso);
    if (!parsed) return;
    setFocusedIso(nextIso);
    pendingFocusIsoRef.current = nextIso;
    if (parsed.year !== viewYear || parsed.month !== viewMonth) {
      setViewYear(parsed.year);
      setViewMonth(parsed.month);
    } else {
      requestAnimationFrame(() => {
        popupRef.current
          ?.querySelector<HTMLButtonElement>(`[data-date-iso="${nextIso}"]`)
          ?.focus();
        pendingFocusIsoRef.current = null;
      });
    }
  };

  const handleSelectIso = (iso: string, shouldClose = false) => {
    const parsed = parseIsoDate(iso);
    if (parsed) {
      setViewYear(parsed.year);
      setViewMonth(parsed.month);
      setFocusedIso(iso);
    }
    setValidationError(null);
    onChange(iso);
    if (shouldClose) {
      closePicker(true);
    }
  };

  const handleTodayClick = () => {
    const nowIso = getLocalTodayIso();
    handleSelectIso(nowIso, false);
    focusAndSyncDate(nowIso);
  };

  const handleClearClick = () => {
    onChange("");
    const currentToday = parseIsoDate(getLocalTodayIso())!;
    const todayIsoStr = toIsoDateString(currentToday.year, currentToday.month, currentToday.day);
    setFocusedIso(todayIsoStr);
    requestAnimationFrame(() => {
      popupRef.current?.querySelector<HTMLButtonElement>('[data-picker-action="today"]')?.focus();
    });
  };

  const handleDayKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, cellIso: string) => {
    let nextIso: string | null = null;
    switch (e.key) {
      case "ArrowLeft":
        nextIso = shiftIsoDays(cellIso, -1);
        break;
      case "ArrowRight":
        nextIso = shiftIsoDays(cellIso, 1);
        break;
      case "ArrowUp":
        nextIso = shiftIsoDays(cellIso, -7);
        break;
      case "ArrowDown":
        nextIso = shiftIsoDays(cellIso, 7);
        break;
      case "Home": {
        const p = parseIsoDate(cellIso);
        if (p) {
          const dow = new Date(p.year, p.month - 1, p.day).getDay();
          nextIso = shiftIsoDays(cellIso, -dow);
        }
        break;
      }
      case "End": {
        const p = parseIsoDate(cellIso);
        if (p) {
          const dow = new Date(p.year, p.month - 1, p.day).getDay();
          nextIso = shiftIsoDays(cellIso, 6 - dow);
        }
        break;
      }
      case "PageUp":
        nextIso = shiftIsoMonths(cellIso, e.shiftKey ? -12 : -1);
        break;
      case "PageDown":
        nextIso = shiftIsoMonths(cellIso, e.shiftKey ? 12 : 1);
        break;
      default:
        break;
    }

    if (nextIso) {
      e.preventDefault();
      focusAndSyncDate(nextIso);
    }
  };

  const monthYearLabel = `${MONTH_NAMES[viewMonth - 1]} ${viewYear}`;

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      {label && (
        <label htmlFor={triggerId} className="text-sm font-semibold text-slate-700 block mb-1">
          {label} {required && <span className="text-blue-600">*</span>}
        </label>
      )}

      {/* Preserve native HTML form constraint validation for required fields without layout shift */}
      {required && (
        <input
          type="text"
          tabIndex={-1}
          aria-hidden="true"
          required
          value={normalizedSelectedIso}
          onChange={() => {}}
          onInvalid={(e) => {
            e.preventDefault();
            setValidationError("Please select an invoice date.");
            triggerRef.current?.focus();
            openPicker();
          }}
          className="absolute inset-x-0 bottom-0 h-px opacity-0 pointer-events-none"
        />
      )}

      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        disabled={disabled}
        onClick={() => (isOpen ? closePicker(false) : openPicker())}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-controls={isOpen ? dialogId : undefined}
        aria-invalid={Boolean(validationError) || undefined}
        aria-describedby={validationError ? errorId : undefined}
        className={`${compact ? "" : "app-dropdown-trigger"} w-full ${compact ? "h-8 px-2 text-xs rounded-lg" : "h-10 px-3 text-sm rounded-xl"} bg-white flex items-center justify-between gap-2 transition-all cursor-pointer shadow-2xs select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/20 focus-visible:border-blue-600 disabled:bg-slate-50 disabled:text-slate-400 disabled:cursor-not-allowed ${
          validationError
            ? "border-rose-400 ring-2 ring-rose-500/15"
            : isOpen
            ? "border-blue-600 ring-2 ring-blue-600/15"
            : "border border-slate-300 hover:border-slate-400"
        }`}
      >
        <span
          className={`truncate tabular-nums ${
            displayText ? "font-medium text-slate-800" : "font-normal text-slate-400"
          }`}
        >
          {displayText || placeholder}
        </span>

        <span
          aria-hidden="true"
          className={`flex items-center justify-center ${compact ? "h-5 w-5 rounded-md" : "h-6 w-6 rounded-lg"} shrink-0 transition-colors ${
            isOpen
              ? "bg-blue-50 text-blue-600"
              : "text-blue-600"
          }`}
        >
          <Calendar className="w-3.5 h-3.5" strokeWidth={2} />
        </span>
      </button>

      {validationError && (
        <p id={errorId} className="mt-1 text-xs font-medium text-rose-600">
          {validationError}
        </p>
      )}

      {isOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={popupRef}
            id={dialogId}
            role="dialog"
            aria-modal="false"
            aria-label={`Choose ${label || "date"}`}
            style={{
              top: popupCoords.top,
              left: popupCoords.left,
              width: compact ? COMPACT_POPUP_WIDTH : POPUP_WIDTH,
              maxWidth: "calc(100vw - 24px)",
            }}
            className={`fixed z-[90] bg-white rounded-xl border border-slate-200 shadow-xl font-sans select-none animate-scaleUp motion-reduce:animate-none ${
              compact ? "p-2 space-y-1.5" : "p-2.5 space-y-2"
            }`}
          >
            {/* Month / Year Header & Navigation */}
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
              <button
                type="button"
                onClick={() => navigateMonth(-1)}
                aria-label="Previous month"
                className={`flex items-center justify-center ${compact ? "h-6 w-6 rounded-md" : "h-7 w-7 rounded-lg"} border border-slate-200 bg-slate-50 text-slate-600 hover:bg-blue-50 hover:text-blue-600 hover:border-blue-200 transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 cursor-pointer`}
              >
                <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
              </button>

              <div
                aria-live="polite"
                className={`inline-flex items-center gap-1.5 ${
                  compact ? "text-xs" : "text-sm"
                } font-semibold text-slate-900 text-center`}
              >
                <Calendar className="w-3.5 h-3.5 text-blue-600 shrink-0" aria-hidden="true" />
                <span>{monthYearLabel}</span>
              </div>

              <button
                type="button"
                onClick={() => navigateMonth(1)}
                aria-label="Next month"
                className={`flex items-center justify-center ${compact ? "h-6 w-6 rounded-md" : "h-7 w-7 rounded-lg"} border border-slate-200 bg-slate-50 text-slate-600 hover:bg-blue-50 hover:text-blue-600 hover:border-blue-200 transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 cursor-pointer`}
              >
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            {/* Weekday Column Headings */}
            <div className="grid grid-cols-7 gap-0.5" role="row">
              {WEEKDAY_LABELS.map((dayName) => (
                <div
                  key={dayName}
                  className={`${
                    compact ? "h-4 text-[10px]" : "h-5 text-[11px]"
                  } flex items-center justify-center font-semibold text-slate-500`}
                >
                  {dayName}
                </div>
              ))}
            </div>

            {/* 6x7 Calendar Day Grid */}
            <div className="grid grid-cols-7 gap-0.5" role="grid" aria-label={monthYearLabel}>
              {calendarCells.map((cell) => {
                const isSelected = normalizedSelectedIso === cell.iso;
                const isToday = todayIso === cell.iso;
                const isTabStop = focusedIso === cell.iso;
                const formattedAria = formatDisplayDate(cell.iso);

                return (
                  <button
                    key={cell.iso}
                    type="button"
                    data-date-iso={cell.iso}
                    tabIndex={isTabStop ? 0 : -1}
                    aria-label={formattedAria}
                    aria-pressed={isSelected}
                    aria-current={isToday ? "date" : undefined}
                    onClick={() => handleSelectIso(cell.iso, false)}
                    onKeyDown={(e) => handleDayKeyDown(e, cell.iso)}
                    className={`${compact ? "h-6 w-6 text-[10px] rounded-md" : "h-7 w-7 text-[11px] rounded-lg"} mx-auto tabular-nums flex items-center justify-center transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-1 ${
                      isSelected
                        ? "bg-blue-600 text-white font-semibold shadow-xs hover:bg-blue-700"
                        : isToday
                        ? "bg-blue-50 text-blue-700 font-semibold border border-blue-200 hover:bg-blue-100"
                        : cell.inCurrentMonth
                        ? "font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-700"
                        : "font-normal text-slate-400 hover:bg-slate-50 hover:text-slate-600"
                    }`}
                  >
                    {cell.day}
                  </button>
                );
              })}
            </div>

            {/* Footer Controls: Clear, Today, Done */}
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleClearClick}
                  disabled={!normalizedSelectedIso}
                  className="px-2 py-1 rounded-lg text-xs font-medium text-rose-600 hover:bg-rose-50 disabled:text-slate-300 disabled:hover:bg-transparent transition-colors motion-reduce:transition-none cursor-pointer disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                >
                  Clear
                </button>
                <button
                  type="button"
                  data-picker-action="today"
                  onClick={handleTodayClick}
                  className="px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-50 hover:bg-blue-50 text-slate-700 hover:text-blue-700 border border-slate-200 hover:border-blue-200 transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                >
                  Today
                </button>
              </div>

              <button
                type="button"
                onClick={() => closePicker(true)}
                className="px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs cursor-pointer transition-colors motion-reduce:transition-none shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-1"
              >
                Done
              </button>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
