"use client";

import React, { useEffect, useRef, useState } from "react";
import { ChevronDown, Download, FileSpreadsheet, FileText } from "lucide-react";
import { BUTTON_VARIANTS } from "./buttonStyles";

interface CommonExportDropdownProps {
  disabled?: boolean;
  title?: string;
  label?: string;
  csvLabel?: string;
  excelLabel?: string;
  pdfLabel?: string;
}

type ExportDropdownProps = CommonExportDropdownProps &
  (
    | {
        onExportCsv: () => unknown;
        onExportExcel?: () => unknown;
        onExportPdf?: () => unknown;
      }
    | {
        onExportCsv?: undefined;
        onExportExcel: () => unknown;
        onExportPdf: () => unknown;
      }
  );

interface ExportAction {
  key: "csv" | "excel" | "pdf";
  label: string;
  onSelect: () => unknown;
}

/**
 * Shared secondary dropdown trigger for downloadable reports.
 */
export const ExportDropdown: React.FC<ExportDropdownProps> = ({
  disabled = false,
  onExportExcel,
  onExportPdf,
  onExportCsv,
  title,
  label = "Report",
  csvLabel = "Export CSV",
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

  const actions: ExportAction[] = [];
  if (onExportCsv) actions.push({ key: "csv", label: csvLabel, onSelect: onExportCsv });
  if (onExportExcel) actions.push({ key: "excel", label: excelLabel, onSelect: onExportExcel });
  if (onExportPdf) actions.push({ key: "pdf", label: pdfLabel, onSelect: onExportPdf });

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-haspopup="menu"
        title={title}
        className={`app-dropdown-trigger flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-xl whitespace-nowrap ${BUTTON_VARIANTS.secondary}`}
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
          {actions.map((action) => {
            const isPdf = action.key === "pdf";
            const isCsv = action.key === "csv";
            const Icon = isPdf ? FileText : FileSpreadsheet;
            const iconColor = isPdf ? "text-rose-600" : isCsv ? "text-blue-600" : "text-emerald-600";
            const hoverColor = isPdf
              ? "hover:bg-rose-50 hover:text-rose-800"
              : isCsv
              ? "hover:bg-blue-50 hover:text-blue-800"
              : "hover:bg-emerald-50 hover:text-emerald-800";

            return (
              <button
                key={action.key}
                type="button"
                role="menuitem"
                onClick={() => {
                  setIsOpen(false);
                  void action.onSelect();
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-medium text-slate-700 ${hoverColor} transition-colors cursor-pointer text-left`}
              >
                <Icon className={`w-4 h-4 ${iconColor} shrink-0`} />
                <span>{action.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
