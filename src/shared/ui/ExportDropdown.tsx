"use client";

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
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
  const menuRef = useRef<HTMLDivElement>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; right: number } | null>(null);

  // The menu is rendered in a portal (fixed position) so parent containers with
  // `overflow: hidden` (e.g. the curved header action bar) cannot clip it.
  const updatePosition = useCallback(() => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    setMenuPos({ top: rect.bottom + 6, right: Math.max(8, window.innerWidth - rect.right) });
  }, []);

  useLayoutEffect(() => {
    if (!isOpen) return;
    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [isOpen, updatePosition]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (containerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setIsOpen(false);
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

      {isOpen && !disabled && menuPos && typeof document !== "undefined" && createPortal(
        <div
          ref={menuRef}
          role="menu"
          style={{ position: "fixed", top: menuPos.top, right: menuPos.right }}
          className="z-[1000] w-52 bg-white rounded-xl shadow-xl border border-slate-200 p-1.5 space-y-0.5 animate-in fade-in zoom-in-95 duration-100"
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
        </div>,
        document.body
      )}
    </div>
  );
};
