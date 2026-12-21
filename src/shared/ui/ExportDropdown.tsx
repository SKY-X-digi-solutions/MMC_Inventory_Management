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
  triggerClassName?: string;
  iconOnly?: boolean;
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
  triggerClassName = "",
  iconOnly = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<{ top?: number; bottom?: number; right: number; minWidth: number } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const updatePos = useCallback(() => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const estHeight = 110;
    const openUp = window.innerHeight - rect.bottom < estHeight + 12 && rect.top > estHeight + 12;
    const right = Math.max(8, window.innerWidth - rect.right);
    const minWidth = iconOnly ? 168 : Math.min(Math.max(rect.width, 168), window.innerWidth - 16);
    setMenuPos(
      openUp
        ? { bottom: window.innerHeight - rect.top + 6, right, minWidth }
        : { top: rect.bottom + 6, right, minWidth }
    );
  }, [iconOnly]);

  useLayoutEffect(() => {
    if (!isOpen) return;
    updatePos();
    window.addEventListener("scroll", updatePos, true);
    window.addEventListener("resize", updatePos);
    return () => {
      window.removeEventListener("scroll", updatePos, true);
      window.removeEventListener("resize", updatePos);
    };
  }, [isOpen, updatePos]);

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (containerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setIsOpen(false);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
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
        aria-label={title || label}
        title={title || label}
        className={
          iconOnly
            ? `inline-flex items-center justify-center w-9 h-9 sm:w-8 sm:h-8 rounded-full bg-transparent border-0 shadow-none text-blue-600 hover:bg-blue-50 hover:text-blue-700 active:bg-blue-100 disabled:text-slate-300 disabled:hover:bg-transparent disabled:cursor-not-allowed cursor-pointer transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-1 ${triggerClassName}`
            : `app-dropdown-trigger flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-xl whitespace-nowrap ${BUTTON_VARIANTS.secondary} ${triggerClassName}`
        }
      >
        {iconOnly ? (
          <Download className="w-[17px] h-[17px]" />
        ) : (
          <>
            <Download className="w-3.5 h-3.5 text-slate-600" />
            <span>{label}</span>
            <ChevronDown
              className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${
                isOpen ? "rotate-180 text-blue-600" : ""
              }`}
            />
          </>
        )}
      </button>

      {isOpen && !disabled && menuPos && typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            style={{
              top: menuPos.top,
              bottom: menuPos.bottom,
              right: menuPos.right,
              minWidth: menuPos.minWidth,
            }}
            className="fixed z-[9999] max-w-[calc(100vw-16px)] overflow-x-auto bg-white rounded-xl shadow-lg border border-slate-200 p-1 space-y-0.5 animate-in fade-in duration-100"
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
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-medium text-slate-700 whitespace-nowrap ${hoverColor} transition-colors cursor-pointer text-left`}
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
