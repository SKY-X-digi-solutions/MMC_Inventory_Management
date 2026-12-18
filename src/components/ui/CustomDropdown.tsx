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
  menuAlign?: "left" | "right";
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
  menuAlign = "left",
  ariaLabel,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        setSearchQuery("");
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        setIsOpen(false);
        setSearchQuery("");
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && searchable) {
      const id = window.setTimeout(() => {
        searchInputRef.current?.focus();
      }, 20);
      return () => window.clearTimeout(id);
    }
  }, [isOpen, searchable]);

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
        aria-label={ariaLabel || label}
        aria-expanded={isOpen}
        className={`app-dropdown-trigger w-full h-10 px-3 rounded-xl text-sm font-medium text-slate-800 flex items-center justify-between gap-1.5 transition-all cursor-pointer shadow-2xs select-none focus:outline-none ${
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
          style={{
            width: "min(280px, calc(100vw - 32px))",
            maxWidth: "calc(100vw - 24px)",
            minWidth: 0,
          }}
          className={`app-dropdown-menu absolute ${menuAlign === "right" ? "right-0" : "left-0"} top-full mt-1 z-50 ${
            searchable ? "w-[280px]" : "w-[280px]"
          } ${fitMenuContentOnDesktop ? "desktop-fit-dropdown-menu" : ""} max-w-[calc(100vw-24px)] bg-white rounded-xl shadow-xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-100`}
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
                    if (e.key === "Enter") {
                      e.preventDefault();
                      if (matchedOptions.length === 1) {
                        handleSelectOption(matchedOptions[0]);
                      }
                    }
                  }}
                  placeholder={searchPlaceholder}
                  className="w-full h-8 pl-8 pr-7 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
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

          <div className="p-1 space-y-0 max-h-56 overflow-y-auto overflow-x-hidden w-full">
            {matchedOptions.length === 0 ? (
              <div className="px-3 py-2 text-xs text-slate-400 font-medium text-center">
                No matching options found
              </div>
            ) : (
              matchedOptions.map((opt, idx) => {
                const isSelected = selectedOption?.value === opt.value;
                return (
                  <button
                    key={`${opt.value}-${idx}`}
                    type="button"
                    onClick={() => handleSelectOption(opt)}
                    className={`w-full min-h-9 flex items-center px-3 py-2 rounded-none text-xs font-bold transition-all cursor-pointer text-left ${
                      isSelected
                        ? "bg-blue-50 text-blue-700"
                        : "text-slate-700 hover:bg-slate-50 hover:text-slate-900"
                    }`}
                  >
                    <div className="flex min-h-full items-center gap-2 pr-2 w-full">
                      <span
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                          isSelected ? "bg-blue-600" : "bg-slate-300"
                        }`}
                      />
                      <span className="min-w-0 break-words">{opt.label}</span>
                      {opt.subLabel && (
                        <span className="shrink-0 text-[10px] text-slate-400 font-normal whitespace-nowrap">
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
                      onClick={() => handleSelectOption(opt)}
                      className={`w-full min-h-9 flex items-center px-3 py-2 rounded-none text-xs font-bold transition-all cursor-pointer text-left ${
                        isSelected
                          ? "bg-blue-50 text-blue-700"
                          : "text-blue-700 hover:bg-blue-50/70"
                      }`}
                    >
                      <div className="flex min-h-full w-full items-center gap-2 pr-2">
                        <span
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                            isSelected ? "bg-blue-600" : "bg-blue-400"
                          }`}
                        />
                        <span className="min-w-0 break-words">{opt.label}</span>
                        {opt.subLabel && (
                          <span className="shrink-0 text-[10px] text-blue-400 font-normal whitespace-nowrap">
                            ({opt.subLabel})
                          </span>
                        )}
                      </div>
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
