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
  const [openUpward, setOpenUpward] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const updatePlacement = () => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const spaceBelow = window.innerHeight - rect.bottom;
      setOpenUpward(spaceBelow < 240 && rect.top > spaceBelow);
    };
    updatePlacement();
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("pointerdown", handleClickOutside);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", updatePlacement);
    window.addEventListener("scroll", updatePlacement, true);
    return () => {
      document.removeEventListener("pointerdown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", updatePlacement);
      window.removeEventListener("scroll", updatePlacement, true);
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
        className={`app-dropdown-trigger box-border w-full h-10 px-3 rounded-xl text-sm font-medium text-slate-800 flex items-center justify-between transition-[background-color,border-color,color,box-shadow] duration-150 cursor-pointer shadow-2xs select-none focus:outline-none ${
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
        <div
          className={`app-dropdown-menu absolute left-0 ${
            openUpward ? "bottom-full mb-1.5" : "top-full mt-1.5"
          } z-[60] min-w-full w-max max-w-[calc(100vw-24px)] max-h-60 overflow-y-auto overflow-x-auto bg-white rounded-xl shadow-lg border border-slate-200 p-1 space-y-0.5 animate-in fade-in duration-100`}
        >
          {options.length === 0 ? (
            <div className="px-2.5 py-2 text-xs text-slate-400 text-center">
              No options available
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3 px-2.5 py-1.5 border-b border-slate-100">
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
                className={`box-border w-full flex items-center gap-2 px-2.5 py-1.5 min-h-[34px] rounded-lg text-xs sm:text-[13px] transition-colors duration-150 cursor-pointer text-left ${
                  checked
                    ? "bg-blue-50 text-blue-700 font-semibold"
                    : "text-slate-700 hover:bg-blue-50/70 font-medium"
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
