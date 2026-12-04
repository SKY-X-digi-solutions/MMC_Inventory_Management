"use client";

import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface PaginationBarProps {
  currentPage: number;
  totalPages: number;
  pageSize: number;
  pageSizeOptions?: number[];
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
  onPageChange,
  onPageSizeChange,
}) => {
  const safePage = Math.min(Math.max(1, currentPage), Math.max(1, totalPages));

  return (
    <div className="p-3 sm:px-5 border-t border-slate-200 bg-slate-50/60 flex flex-col sm:flex-row items-center justify-between gap-2.5 text-xs">
      <div className="flex items-center gap-1.5 text-slate-500">
        <span className="text-[11px] text-slate-400 font-semibold">Rows:</span>
        <select
          value={pageSize}
          onChange={(e) => onPageSizeChange(Number(e.target.value))}
          aria-label="Rows per page"
          className="bg-white border border-slate-300 text-slate-800 font-bold rounded-lg px-2 py-0.5 text-xs cursor-pointer focus:outline-none focus:ring-1 focus:ring-blue-500"
        >
          {pageSizeOptions.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, safePage - 1))}
          disabled={safePage <= 1}
          className="flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-slate-700 font-semibold hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer text-xs shadow-2xs"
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
                className={`w-6.5 h-6.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  safePage === pg
                    ? "bg-blue-600 text-white shadow-xs"
                    : "bg-white border border-slate-300 text-slate-700 hover:bg-slate-100"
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
          className="flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-slate-700 font-semibold hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer text-xs shadow-2xs"
          title="Next Page"
        >
          <span>Next</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
