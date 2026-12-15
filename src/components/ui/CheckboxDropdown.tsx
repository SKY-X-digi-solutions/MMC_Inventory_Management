"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

export interface CheckboxDropdownOption {
  value: string;
  label: string;
}

interface CheckboxDropdownProps {
  selectedValues: string[];
  onChange: (nextValues: string[]) => void;
  options: CheckboxDropdownOption[];
  placeholder?: string;
  className?: string;
}

export const CheckboxDropdown: React.FC<CheckboxDropdownProps> = ({
  selectedValues,
  onChange,
  options,
  placeholder = "Field Filters",
  className = "",
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) setIsOpen(false);
    };
    document.addEventListener("pointerdown", handleClickOutside);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const toggleOption = (val: string) => {
    if (selectedValues.includes(val)) {
      onChange(selectedValues.filter((v) => v !== val));
      return;
    }
    onChange([...selectedValues, val]);
  };

  const triggerLabel =
    selectedValues.length > 0
      ? `${placeholder} (${selectedValues.length})`
      : placeholder;

  return (
    <div
      ref={containerRef}
      className={`relative w-full ${isOpen ? "z-50" : ""} ${className}`}
    >
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`app-dropdown-trigger w-full h-10 px-3 rounded-xl text-sm font-medium text-slate-800 flex items-center justify-between transition-all cursor-pointer shadow-2xs select-none focus:outline-none ${
          isOpen
            ? "bg-white border border-blue-500 ring-2 ring-blue-500/20"
            : "bg-white border border-slate-300 hover:border-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
        }`}
      >
        <span className="truncate pr-2 text-sm font-medium text-slate-800">
          {triggerLabel}
        </span>
        <ChevronDown
          size={14}
          className={`text-slate-500 transition-transform duration-200 shrink-0 ${
            isOpen ? "rotate-180 text-blue-600" : ""
          }`}
        />
      </button>

      {isOpen && (
        <div className="absolute left-0 top-full mt-1.5 z-[60] w-[220px] max-w-[calc(100vw-2rem)] max-h-60 overflow-y-auto bg-white rounded-xl shadow-xl border border-slate-200 p-1.5 space-y-0.5 animate-in fade-in zoom-in-95 duration-100">
          {options.length === 0 ? (
            <div className="px-2.5 py-2 text-xs text-slate-400 text-center">
              No options available
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 border-b border-slate-100">
              <button
                type="button"
                onClick={() => onChange(options.map((option) => option.value))}
                className="text-xs font-semibold text-blue-700 hover:text-blue-900 cursor-pointer"
              >
                Check All
              </button>
              <button
                type="button"
                onClick={() => onChange([])}
                className="text-xs font-semibold text-slate-500 hover:text-slate-700 cursor-pointer"
              >
                Reset All
              </button>
            </div>
          )}
          {options.map((opt) => {
            const checked = selectedValues.includes(opt.value);
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => toggleOption(opt.value)}
                className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm transition-colors cursor-pointer text-left ${
                  checked
                    ? "bg-blue-50/70 text-blue-800 font-semibold"
                    : "text-slate-700 hover:bg-slate-50 font-medium"
                }`}
              >
                <span
                  className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 transition-colors ${
                    checked
                      ? "bg-blue-600 border-blue-600 text-white"
                      : "bg-white border-slate-300"
                  }`}
                >
                  {checked && <Check className="w-3 h-3 stroke-[3]" />}
                </span>
                <span className="whitespace-nowrap">{opt.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
