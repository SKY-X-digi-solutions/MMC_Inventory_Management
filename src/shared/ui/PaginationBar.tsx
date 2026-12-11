"use client";

import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface PaginationBarProps {
  currentPage: number;
  totalPages: number;
  pageSize: number;
  pageSizeOptions?: number[];
  totalItems?: number;
  itemLabel?: string;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
}

/**
 * Shared light-themed table pagination footer (always renders page navigation controls).
 */
export const PaginationBar: React.FC<PaginationBarProps> = ({
  currentPage,
  totalPages,
  pageSize,
  pageSizeOptions = [5, 10, 20, 50],
  totalItems,
  itemLabel = "vehicles",
  onPageChange,
  onPageSizeChange,
}) => {
  const safePage = Math.min(Math.max(1, currentPage), Math.max(1, totalPages));
  const startItem = totalItems && totalItems > 0 ? (safePage - 1) * pageSize + 1 : 0;
  const endItem = totalItems && totalItems > 0 ? Math.min(safePage * pageSize, totalItems) : 0;

  return (
    <div
      role="navigation"
      aria-label="Table pagination"
      className="min-h-14 px-3 py-2.5 sm:px-5 border-t border-slate-200 bg-white flex flex-col sm:flex-row items-center justify-between gap-2.5 text-xs"
    >
      <div className="flex flex-wrap items-center gap-2 text-slate-600">
        {typeof totalItems === "number" && (
          <>
            <span className="text-xs text-slate-600 tabular-nums font-medium">
              Showing <strong className="text-slate-900">{startItem}</strong> to{" "}
              <strong className="text-slate-900">{endItem}</strong> of{" "}
              <strong className="text-slate-900">{totalItems}</strong> {itemLabel}
            </span>
            <span className="text-slate-300">|</span>
          </>
        )}
        <div className="flex items-center gap-1.5">
          <span className="text-xs text-slate-500 font-medium">Rows:</span>
          <select
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            aria-label="Rows per page"
            className="bg-white border border-slate-300 text-slate-800 font-semibold rounded-lg px-2 py-0.5 text-xs cursor-pointer focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            {pageSizeOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, safePage - 1))}
          disabled={safePage <= 1}
          className="flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-300 bg-white text-slate-700 font-semibold hover:border-blue-300 hover:bg-blue-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer text-xs shadow-2xs"
          title="Previous Page"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          <span>Prev</span>
        </button>

        {Array.from({ length: totalPages }, (_, i) => i + 1).map((pg) => {
          if (
            pg === 1 ||
            pg === totalPages ||
            (pg >= safePage - 1 && pg <= safePage + 1)
          ) {
            return (
              <button
                key={pg}
                type="button"
                onClick={() => onPageChange(pg)}
                aria-current={safePage === pg ? "page" : undefined}
                className={`w-8 h-8 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                  safePage === pg
                    ? "bg-blue-600 text-white ring-2 ring-blue-100 shadow-md"
                    : "bg-white border border-slate-300 text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                }`}
              >
                {pg}
              </button>
            );
          }
          if (pg === safePage - 2 || pg === safePage + 2) {
            return (
              <span key={pg} className="text-slate-400 px-0.5 select-none text-xs">
                ...
              </span>
            );
          }
          return null;
        })}

        <button
          type="button"
          onClick={() => onPageChange(Math.min(totalPages, safePage + 1))}
          disabled={safePage >= totalPages}
          className="flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-300 bg-white text-slate-700 font-semibold hover:border-blue-300 hover:bg-blue-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer text-xs shadow-2xs"
          title="Next Page"
        >
          <span>Next</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
