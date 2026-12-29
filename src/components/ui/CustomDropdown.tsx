"use client";

import React, { useState, useRef, useEffect, useMemo } from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";
import { matchesFlexibleQuery } from "@/shared/utils/search";

export interface CustomDropdownOption {
  value: string;
  label: string;
  subLabel?: string;
}

interface CustomDropdownProps {
  label?: string;
  required?: boolean;
  value: string;
  onChange: (value: string, searchQuery?: string) => void;
  options: (string | CustomDropdownOption)[];
  placeholder?: string;
  searchPlaceholder?: string;
  searchable?: boolean;
  pinnedValues?: string[];
  error?: string;
  className?: string;
  icon?: React.ReactNode;
  triggerClassName?: string;
  fitMenuContentOnDesktop?: boolean;
  matchTriggerWidth?: boolean;
  menuAlign?: "left" | "right";
  placement?: "auto" | "down";
  ariaLabel?: string;
}

export const CustomDropdown: React.FC<CustomDropdownProps> = ({
  label,
  required = false,
  value,
  onChange,
  options,
  placeholder = "Select...",
  searchPlaceholder = "Filter options...",
  searchable = true,
  pinnedValues = [],
  error,
  className = "",
  icon,
  triggerClassName = "",
  fitMenuContentOnDesktop = false,
  matchTriggerWidth = false,
  menuAlign = "left",
  placement = "auto",
  ariaLabel,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [openUpward, setOpenUpward] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [menuShiftX, setMenuShiftX] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) {
      setMenuShiftX(0);
      return;
    }
    const updatePlacement = () => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const spaceBelow = window.innerHeight - rect.bottom;
      const spaceAbove = rect.top - 72;
      setOpenUpward(placement === "down" ? false : spaceBelow < 240 && spaceAbove > spaceBelow);

      if (matchTriggerWidth) {
        setMenuShiftX(0);
        return;
      }

      const menuEl = menuRef.current;
      if (menuEl) {
        const menuWidth = menuEl.getBoundingClientRect().width;
        const margin = 12;
        const mainEl = containerRef.current?.closest("main");
        const mainRect = mainEl?.getBoundingClientRect();
        const minLeft = mainRect && window.innerWidth >= 768 ? Math.max(margin, mainRect.left + margin) : margin;
        const maxRight = mainRect && window.innerWidth >= 768
          ? Math.min(window.innerWidth - margin, mainRect.right - margin)
          : window.innerWidth - margin;
        const naturalLeft = menuAlign === "right" ? rect.right - menuWidth : rect.left;
        let shift = 0;
        if (naturalLeft + menuWidth > maxRight) {
          shift = maxRight - (naturalLeft + menuWidth);
        }
        if (naturalLeft + shift < minLeft) {
          shift = minLeft - naturalLeft;
        }
        setMenuShiftX(Math.round(shift));
      }
    };
    updatePlacement();
    const rafId = window.requestAnimationFrame(updatePlacement);
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        setSearchQuery("");
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsOpen(false);
        setSearchQuery("");
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", updatePlacement);
    window.addEventListener("scroll", updatePlacement, true);
    return () => {
      window.cancelAnimationFrame(rafId);
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", updatePlacement);
      window.removeEventListener("scroll", updatePlacement, true);
    };
  }, [isOpen, menuAlign, placement, searchQuery, matchTriggerWidth]);

  useEffect(() => {
    if (isOpen && searchable) {
      const id = window.setTimeout(() => {
        searchInputRef.current?.focus();
      }, 20);
      return () => window.clearTimeout(id);
    }
  }, [isOpen, searchable]);

  useEffect(() => {
    setHighlightedIndex(-1);
  }, [searchQuery, isOpen]);

  const normalizedOptions: CustomDropdownOption[] = useMemo(() => {
    return options.map((opt) => {
      if (typeof opt === "string") {
        return { value: opt, label: opt };
      }
      return opt;
    });
  }, [options]);

  const pinnedSet = useMemo(() => new Set(pinnedValues), [pinnedValues]);

  const { matchedOptions, pinnedOptions } = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const regular: CustomDropdownOption[] = [];
    const pinned: CustomDropdownOption[] = [];

    normalizedOptions.forEach((opt) => {
      if (pinnedSet.has(opt.value)) {
        pinned.push(opt);
        return;
      }
      if (matchesFlexibleQuery(q, opt.label, opt.subLabel, opt.value)) {
        regular.push(opt);
      }
    });

    return { matchedOptions: regular, pinnedOptions: pinned };
  }, [normalizedOptions, searchQuery, pinnedSet]);

  const selectedOption =
    normalizedOptions.find((opt) => opt.value === value) ||
    normalizedOptions.find((opt) => opt.label === value);

  const hasSelection = Boolean(selectedOption || value);
  const displayLabel = selectedOption ? selectedOption.label : value || placeholder;

  const handleToggle = () => {
    setIsOpen((prev) => {
      if (prev) setSearchQuery("");
      return !prev;
    });
  };

  const handleSelectOption = (opt: CustomDropdownOption) => {
    const querySnapshot = searchQuery.trim();
    onChange(opt.value, querySnapshot);
    setIsOpen(false);
    setSearchQuery("");
  };

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      {label && (
        <label className="text-sm font-semibold text-slate-700 block mb-1">
          {label} {required && <span className="text-blue-600">*</span>}
        </label>
      )}

      {/* Main Trigger Box */}
      <button
        type="button"
        onClick={handleToggle}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            if (!isOpen) {
              setIsOpen(true);
              setHighlightedIndex(0);
            } else if (matchedOptions.length > 0) {
              setHighlightedIndex((prev) => (prev + 1) % matchedOptions.length);
            }
          } else if (e.key === "ArrowUp" && isOpen && matchedOptions.length > 0) {
            e.preventDefault();
            setHighlightedIndex((prev) => (prev <= 0 ? matchedOptions.length - 1 : prev - 1));
          } else if (e.key === "Enter" && isOpen && highlightedIndex >= 0 && matchedOptions[highlightedIndex]) {
            e.preventDefault();
            handleSelectOption(matchedOptions[highlightedIndex]);
          }
        }}
        aria-label={ariaLabel || label}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        className={`app-dropdown-trigger box-border w-full h-10 px-3 rounded-xl text-sm font-medium text-slate-800 flex items-center justify-between gap-1.5 transition-[background-color,border-color,color,box-shadow] duration-150 cursor-pointer shadow-2xs select-none focus:outline-none ${
          error
            ? "bg-rose-50/30 border border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20"
            : isOpen
            ? "bg-white border border-blue-500 ring-2 ring-blue-500/20"
            : "bg-white border border-slate-300 hover:border-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
        } ${triggerClassName}`}
      >
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          {icon}
          <span
            className={`truncate text-left ${
              hasSelection ? "font-medium text-slate-800" : "font-normal text-slate-500"
            }`}
          >
            {displayLabel}
          </span>
        </div>
        <ChevronDown
          size={14}
          className={`text-slate-400 transition-transform duration-200 shrink-0 ${
            isOpen ? "rotate-180 text-blue-600" : ""
          }`}
        />
      </button>

      {error && (
        <p className="mt-1 text-[10.5px] font-semibold text-rose-600 leading-tight">
          {error}
        </p>
      )}

      {/* Floating Popover List with Live Field Filtration */}
      {isOpen && (
        <div
          ref={menuRef}
          role="listbox"
          style={
            !matchTriggerWidth && menuShiftX !== 0
              ? {
                  marginLeft: menuAlign === "right" ? undefined : `${menuShiftX}px`,
                  marginRight: menuAlign === "right" ? `${-menuShiftX}px` : undefined,
                }
              : undefined
          }
          className={`app-dropdown-menu absolute ${menuAlign === "right" ? "right-0" : "left-0"} ${
            openUpward ? "bottom-full mb-1.5" : "top-full mt-1.5"
          } z-50 ${
            matchTriggerWidth
              ? "w-full max-w-full"
              : `${fitMenuContentOnDesktop ? "desktop-fit-dropdown-menu" : ""} min-w-full w-max max-w-[calc(100vw-24px)]`
          } bg-white rounded-xl shadow-lg border border-slate-200 overflow-hidden animate-in fade-in duration-100`}
        >
          {searchable && (
            <div className="p-1.5 border-b border-slate-100 bg-slate-50/70">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowDown" && matchedOptions.length > 0) {
                      e.preventDefault();
                      setHighlightedIndex((prev) => (prev + 1) % matchedOptions.length);
                    } else if (e.key === "ArrowUp" && matchedOptions.length > 0) {
                      e.preventDefault();
                      setHighlightedIndex((prev) => (prev <= 0 ? matchedOptions.length - 1 : prev - 1));
                    } else if (e.key === "Enter") {
                      e.preventDefault();
                      if (highlightedIndex >= 0 && matchedOptions[highlightedIndex]) {
                        handleSelectOption(matchedOptions[highlightedIndex]);
                      } else if (matchedOptions.length === 1) {
                        handleSelectOption(matchedOptions[0]);
                      }
                    }
                  }}
                  placeholder={searchPlaceholder}
                  className="box-border w-full h-8 pl-8 pr-7 bg-white border border-slate-200 rounded-lg text-xs font-normal text-slate-800 placeholder:text-slate-400 transition-[border-color,box-shadow] duration-150 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      searchInputRef.current?.focus();
                    }}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    title="Clear filter"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="p-1 space-y-0.5 max-h-56 overflow-y-auto overflow-x-auto w-full">
            {matchedOptions.length === 0 ? (
              <div className="px-3 py-2 text-xs text-slate-400 font-medium text-center whitespace-nowrap">
                No matching options found
              </div>
            ) : (
              matchedOptions.map((opt, idx) => {
                const isSelected = selectedOption?.value === opt.value;
                const isHighlighted = idx === highlightedIndex;
                return (
                  <button
                    key={`${opt.value}-${idx}`}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setHighlightedIndex(idx)}
                    onClick={() => handleSelectOption(opt)}
                    title={opt.subLabel ? `${opt.label} (${opt.subLabel})` : opt.label}
                    className={`box-border w-full min-h-[34px] flex items-center justify-between gap-2.5 px-2.5 py-1.5 rounded-lg text-xs sm:text-[13px] whitespace-nowrap transition-colors duration-150 cursor-pointer text-left ${
                      isSelected
                        ? "bg-blue-50 text-blue-700 font-semibold"
                        : isHighlighted
                        ? "bg-blue-50/70 text-slate-900 font-medium"
                        : "text-slate-700 hover:bg-blue-50/70 hover:text-slate-900 font-medium"
                    }`}
                  >
                    <div className={`flex items-center gap-2 whitespace-nowrap ${matchTriggerWidth ? "min-w-0 flex-1 overflow-hidden" : ""}`}>
                      <span
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                          isSelected ? "bg-blue-600" : "bg-slate-300"
                        }`}
                      />
                      <span className={`whitespace-nowrap leading-snug ${matchTriggerWidth ? "truncate" : ""}`}>{opt.label}</span>
                      {opt.subLabel && (
                        <span className="shrink-0 text-[10.5px] text-slate-400 font-normal whitespace-nowrap">
                          ({opt.subLabel})
                        </span>
                      )}
                    </div>
                    {isSelected && <Check className="w-3.5 h-3.5 text-blue-600 shrink-0" />}
                  </button>
                );
              })
            )}

            {pinnedOptions.length > 0 && (
              <div className="pt-1 mt-1 border-t border-slate-100 space-y-0.5">
                {pinnedOptions.map((opt, idx) => {
                  const isSelected = selectedOption?.value === opt.value;
                  return (
                    <button
                      key={`pinned-${opt.value}-${idx}`}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => handleSelectOption(opt)}
                      className={`box-border w-full min-h-[34px] flex items-center justify-between gap-2.5 px-2.5 py-1.5 rounded-lg text-xs sm:text-[13px] whitespace-nowrap transition-colors duration-150 cursor-pointer text-left ${
                        isSelected
                          ? "bg-blue-50 text-blue-700 font-semibold"
                          : "text-blue-700 hover:bg-blue-50/70 font-medium"
                      }`}
                    >
                      <div className="flex items-center gap-2 whitespace-nowrap">
                        <span
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                            isSelected ? "bg-blue-600" : "bg-blue-400"
                          }`}
                        />
                        <span className="whitespace-nowrap leading-snug">{opt.label}</span>
                        {opt.subLabel && (
                          <span className="shrink-0 text-[10.5px] text-blue-400 font-normal whitespace-nowrap">
                            ({opt.subLabel})
                          </span>
                        )}
                      </div>
                      {isSelected && <Check className="w-3.5 h-3.5 text-blue-600 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
