"use client";

import React, { useEffect, useRef, useState } from "react";
import { ChevronDown, Download, FileSpreadsheet, FileText } from "lucide-react";
import { BUTTON_VARIANTS } from "./buttonStyles";

interface ExportDropdownProps {
  disabled?: boolean;
  onExportExcel: () => unknown;
  onExportPdf: () => unknown;
  label?: string;
  excelLabel?: string;
  pdfLabel?: string;
}

/**
 * Shared secondary dropdown trigger grouping Excel (.xlsx) and PDF (.pdf) exports.
 */
export const ExportDropdown: React.FC<ExportDropdownProps> = ({
  disabled = false,
  onExportExcel,
  onExportPdf,
  label = "Export",
  excelLabel = "Export Excel (.xlsx)",
  pdfLabel = "Export PDF (.pdf)",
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
    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-haspopup="menu"
        className={`flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-xl ${BUTTON_VARIANTS.secondary}`}
      >
        <Download className="w-3.5 h-3.5 text-slate-600" />
        <span>{label}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${
            isOpen ? "rotate-180 text-blue-600" : ""
          }`}
        />
      </button>

      {isOpen && !disabled && (
        <div
          role="menu"
          className="absolute right-0 top-full mt-1.5 z-50 w-48 bg-white rounded-xl shadow-xl border border-slate-200 p-1.5 space-y-0.5 animate-in fade-in zoom-in-95 duration-100"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setIsOpen(false);
              onExportExcel();
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-medium text-slate-700 hover:bg-emerald-50 hover:text-emerald-800 transition-colors cursor-pointer text-left"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{excelLabel}</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setIsOpen(false);
              void onExportPdf();
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-medium text-slate-700 hover:bg-rose-50 hover:text-rose-800 transition-colors cursor-pointer text-left"
          >
            <FileText className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{pdfLabel}</span>
          </button>
        </div>
      )}
    </div>
  );
};
