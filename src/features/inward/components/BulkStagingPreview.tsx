"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, ArrowRight, CheckCircle2, RotateCcw, Search, X } from "lucide-react";
import toast from "react-hot-toast";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import { getBranchById } from "@/core/config";
import { BUTTON_VARIANTS } from "@/shared/ui/buttonStyles";
import { PaginationBar } from "@/shared/ui/PaginationBar";
import { formatInr } from "@/shared/utils/currency";
import { matchesFlexibleQuery } from "@/shared/utils/search";
import { InwardStagingSession } from "../inward.schema";
import { BulkGroupBreakdown } from "./BulkGroupBreakdown";

type RowStatusFilter = "ALL" | "VALID" | "DUPLICATE" | "ERROR";

const STATUS_OPTIONS = [
  { value: "ALL", label: "All Status" },
  { value: "VALID", label: "Valid Only" },
  { value: "DUPLICATE", label: "Duplicates" },
  { value: "ERROR", label: "Errors" },
];

interface BulkStagingPreviewProps {
  session: InwardStagingSession;
  branchId: string;
  isProcessing: boolean;
  onClear: () => void;
  onCommit: () => void;
}

export const BulkStagingPreview: React.FC<BulkStagingPreviewProps> = ({
  session,
  branchId,
  isProcessing,
  onClear,
  onCommit,
}) => {
  const branch = getBranchById(branchId);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<RowStatusFilter>("ALL");
  const [modelFilter, setModelFilter] = useState("ALL");
  const [selectedGroupKey, setSelectedGroupKey] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [verifiedRowIndices, setVerifiedRowIndices] = useState<Set<number>>(() => new Set());
  const pendingGoToPageRef = useRef<number | null>(null);

  useEffect(() => {
    setSearchQuery("");
    setStatusFilter("ALL");
    setModelFilter("ALL");
    setSelectedGroupKey(null);
    setCurrentPage(1);
    setVerifiedRowIndices(new Set());
  }, [session]);

  const unfilteredTotalPages = Math.max(1, Math.ceil(session.rows.length / pageSize));

  useEffect(() => {
    if (pendingGoToPageRef.current !== null) {
      const target = Math.min(Math.max(1, pendingGoToPageRef.current), unfilteredTotalPages);
      pendingGoToPageRef.current = null;
      setCurrentPage(target);
      return;
    }
    setCurrentPage(1);
  }, [searchQuery, statusFilter, modelFilter, selectedGroupKey, unfilteredTotalPages]);

  const modelOptions = useMemo(() => {
    const set = new Set<string>();
    session.rows.forEach((r) => {
      if (r.modelName) set.add(r.modelName.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [session.rows]);

  const filteredGroups = useMemo(() => {
    return session.groups.filter((g) => {
      if (
        modelFilter !== "ALL" &&
        g.modelName.trim().toLowerCase() !== modelFilter.toLowerCase()
      ) {
        return false;
      }
      if (!searchQuery.trim()) return true;
      return matchesFlexibleQuery(
        searchQuery,
        g.modelName,
        g.modelCode,
        g.specCode,
        g.colorName,
        g.colorCode,
        `${g.qty} units`,
        formatInr(g.netTotal)
      );
    });
  }, [session.groups, modelFilter, searchQuery]);

  const filteredRows = useMemo(() => {
    return session.rows.filter((r) => {
      if (statusFilter === "VALID" && !r.isValid) return false;
      if (statusFilter === "DUPLICATE" && !r.isDuplicate) return false;
      if (statusFilter === "ERROR" && (r.isValid || r.isDuplicate)) return false;

      if (
        modelFilter !== "ALL" &&
        r.modelName.trim().toLowerCase() !== modelFilter.toLowerCase()
      ) {
        return false;
      }

      if (selectedGroupKey) {
        const rowGroupKey = `${r.modelCode}__${r.specCode}__${r.colorCode}`;
        if (rowGroupKey !== selectedGroupKey) return false;
      }

      if (!searchQuery.trim()) return true;
      return matchesFlexibleQuery(
        searchQuery,
        r.rowNumber,
        r.chassisNumber,
        r.engineNumber,
        r.modelName,
        r.modelCode,
        r.specCode,
        r.colorName,
        r.colorCode,
        r.invoiceNo,
        r.reason,
        formatInr(r.netAmount)
      );
    });
  }, [session.rows, statusFilter, modelFilter, selectedGroupKey, searchQuery]);

  const isFiltered =
    statusFilter !== "ALL" ||
    modelFilter !== "ALL" ||
    selectedGroupKey !== null ||
    searchQuery.trim() !== "";

  const resetFilters = () => {
    setSearchQuery("");
    setStatusFilter("ALL");
    setModelFilter("ALL");
    setSelectedGroupKey(null);
  };

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedRows = filteredRows.slice((safePage - 1) * pageSize, safePage * pageSize);

  // Mark every row visible on the current unfiltered page as reviewed.
  // Switching Rows/page (e.g. 50) covers more rows per page so 100 units require only 2 pages.
  useEffect(() => {
    if (isFiltered || session.rows.length === 0) return;
    const startIdx = (safePage - 1) * pageSize;
    const endIdx = Math.min(startIdx + pageSize, session.rows.length);
    setVerifiedRowIndices((prev) => {
      let added = false;
      for (let i = startIdx; i < endIdx; i++) {
        if (!prev.has(i)) {
          added = true;
          break;
        }
      }
      if (!added) return prev;
      const next = new Set(prev);
      for (let i = startIdx; i < endIdx; i++) {
        next.add(i);
      }
      return next;
    });
  }, [isFiltered, session.rows.length, safePage, pageSize]);

  const totalRowsCount = session.rows.length;
  const verifiedCount = verifiedRowIndices.size;
  const allRowsVerified = totalRowsCount > 0 && verifiedCount >= totalRowsCount;
  const verifiedPct =
    totalRowsCount > 0 ? Math.min(100, Math.round((verifiedCount / totalRowsCount) * 100)) : 0;

  const unvisitedPages = useMemo(() => {
    const pages: number[] = [];
    for (let p = 1; p <= unfilteredTotalPages; p++) {
      const start = (p - 1) * pageSize;
      const end = Math.min(start + pageSize, totalRowsCount);
      for (let i = start; i < end; i++) {
        if (!verifiedRowIndices.has(i)) {
          pages.push(p);
          break;
        }
      }
    }
    return pages;
  }, [unfilteredTotalPages, pageSize, totalRowsCount, verifiedRowIndices]);

  const nextUnreviewedPage = unvisitedPages[0] ?? 1;
  const remainingPagesLabel =
    unvisitedPages.length <= 6
      ? `Page${unvisitedPages.length > 1 ? "s" : ""} ${unvisitedPages.join(", ")}`
      : `${unvisitedPages.length} pages left (next: Page ${nextUnreviewedPage})`;

  const canPost = !isProcessing && session.validRows > 0 && allRowsVerified;

  const handleGoToNextUnreviewed = () => {
    if (isFiltered) {
      pendingGoToPageRef.current = nextUnreviewedPage;
      resetFilters();
    } else {
      setCurrentPage(nextUnreviewedPage);
    }
  };

  const handleCommitClick = () => {
    if (!allRowsVerified) {
      toast.error(
        `Please review all pages first (${verifiedCount}/${totalRowsCount} vehicles checked — next: Page ${nextUnreviewedPage}).`
      );
      return;
    }
    onCommit();
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
        <button
          type="button"
          onClick={() => setStatusFilter("ALL")}
          className={`text-left p-4 rounded-2xl border transition-colors cursor-pointer ${
            statusFilter === "ALL"
              ? "bg-slate-50 border-blue-400 ring-2 ring-blue-500/15"
              : "bg-slate-50 border-slate-200 hover:border-blue-300"
          }`}
        >
          <span className="text-[13px] font-semibold text-slate-600">
            Total Rows ({session.sheetName})
          </span>
          <div className="text-2xl font-bold text-slate-900 mt-1">{session.totalRows}</div>
          <span className="text-xs text-slate-500 truncate block">{session.fileName}</span>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === "VALID" ? "ALL" : "VALID")}
          className={`text-left bg-emerald-50 p-4 rounded-2xl border transition-colors cursor-pointer ${
            statusFilter === "VALID"
              ? "border-emerald-500 ring-2 ring-emerald-500/20"
              : "border-emerald-200 hover:border-emerald-400"
          }`}
        >
          <span className="text-[13px] font-semibold text-emerald-700">Valid to Inward</span>
          <div className="text-2xl font-bold text-emerald-700 mt-1">{session.validRows}</div>
          <span className="text-xs text-emerald-700 font-medium">
            Net: ₹{formatInr(session.validNetTotal)}
          </span>
        </button>

        <button
          type="button"
          onClick={() =>
            setStatusFilter(statusFilter === "DUPLICATE" ? "ALL" : "DUPLICATE")
          }
          className={`text-left bg-red-50 p-4 rounded-2xl border transition-colors cursor-pointer ${
            statusFilter === "DUPLICATE"
              ? "border-red-500 ring-2 ring-red-500/20"
              : "border-red-200 hover:border-red-400"
          }`}
        >
          <span className="text-[13px] font-semibold text-red-700">Duplicates Blocked</span>
          <div className="text-2xl font-bold text-red-600 mt-1">{session.duplicateRows}</div>
          <span className="text-xs text-red-700 font-medium">
            Chassis &amp; Engine checked
          </span>
        </button>

        <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 flex flex-col justify-center gap-2">
          <button
            type="button"
            onClick={handleCommitClick}
            disabled={!canPost}
            title={
              !allRowsVerified && session.validRows > 0
                ? `Review all pages to verify all vehicles (${verifiedCount}/${totalRowsCount} checked)`
                : undefined
            }
            className="w-full py-2 px-3 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-xs font-bold rounded-xl cursor-pointer flex items-center justify-center gap-1.5"
          >
            <span>
              {isProcessing
                ? "Posting to Firestore..."
                : `Confirm & Post Stock (${session.validRows})`}
            </span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
          {!allRowsVerified && session.validRows > 0 && (
            <button
              type="button"
              onClick={handleGoToNextUnreviewed}
              className="w-full text-[11px] font-semibold text-amber-700 hover:text-amber-800 hover:underline text-center cursor-pointer tabular-nums"
            >
              {verifiedCount}/{totalRowsCount} reviewed &bull; Go to Page {nextUnreviewedPage}
            </button>
          )}
          <button
            type="button"
            onClick={onClear}
            className={`w-full py-1.5 text-xs font-medium rounded-xl ${BUTTON_VARIANTS.secondary}`}
          >
            Clear / Upload Another
          </button>
        </div>
      </div>

      {isProcessing && (
        <div
          role="status"
          aria-live="polite"
          className="p-4 bg-slate-50 border border-blue-200 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-3"
        >
          <div className="text-center sm:text-left">
            <div className="text-sm font-semibold text-blue-950">
              Posting Bulk Inward Batch...
            </div>
            <div className="text-xs text-slate-600">
              Saving {session.validRows} unit(s) and generating purchase voucher.
            </div>
          </div>
          <div
            className="w-10 h-12 shrink-0 relative overflow-hidden flex items-center justify-center"
            style={{
              maskImage:
                "linear-gradient(to bottom, transparent 0%, black 24%, black 76%, transparent 100%)",
              WebkitMaskImage:
                "linear-gradient(to bottom, transparent 0%, black 24%, black 76%, transparent 100%)",
            }}
          >
            <svg
              viewBox="0 0 64 64"
              aria-hidden="true"
              className="animate-arrow-move absolute w-7 h-7 text-blue-600"
            >
              <path d="M32 6L10 30h13v28h18V30h13L32 6z" fill="currentColor" />
            </svg>
            <svg
              viewBox="0 0 64 64"
              aria-hidden="true"
              style={{ animationDelay: "-0.65s" }}
              className="animate-arrow-move absolute w-7 h-7 text-blue-600"
            >
              <path d="M32 6L10 30h13v28h18V30h13L32 6z" fill="currentColor" />
            </svg>
          </div>
        </div>
      )}

      {session.duplicateRows > 0 && (
        <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-2xl flex items-center gap-3 text-amber-900 text-[13px]">
          <AlertTriangle className="w-5 h-5 shrink-0 text-amber-600" />
          <span>
            <strong>Duplicate Protection Triggered:</strong> {session.duplicateRows} row(s)
            already registered in stock or repeated in this file were blocked automatically.
          </span>
        </div>
      )}

      {/* Search & Filter Bar for Breakdown Groups and Staged Rows */}
      <div className="bg-white p-3 sm:p-3.5 rounded-2xl border border-slate-200 shadow-2xs flex flex-col lg:flex-row items-stretch lg:items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter by Model, Code, Spec, Color, Chassis No, Engine No..."
            className="w-full h-10 pl-8.5 pr-8 bg-slate-50 focus:bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              title="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 lg:w-auto shrink-0">
          <CustomDropdown
            value={modelFilter}
            onChange={setModelFilter}
            placeholder="All Models"
            searchPlaceholder="Filter model..."
            pinnedValues={["ALL"]}
            className="w-full lg:w-52"
            options={[
              { value: "ALL", label: "All Models" },
              ...modelOptions.map((m) => ({ value: m, label: m })),
            ]}
          />

          <CustomDropdown
            value={statusFilter}
            onChange={(val) => setStatusFilter(val as RowStatusFilter)}
            searchable={false}
            placeholder="All Status"
            className="w-full lg:w-40"
            options={STATUS_OPTIONS}
          />
        </div>

        {isFiltered && (
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center justify-center gap-1.5 h-10 px-3 rounded-xl text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        )}
      </div>

      {session.groups.length > 0 && (
        <BulkGroupBreakdown
          groups={filteredGroups}
          totalGroupCount={session.groups.length}
          selectedGroupKey={selectedGroupKey}
          onSelectGroup={setSelectedGroupKey}
        />
      )}

      <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-slate-100 text-xs font-semibold text-slate-600">
              <tr>
                <th className="py-2.5 px-3 text-center w-12">S.No</th>
                <th className="py-2.5 px-3">Check</th>
                <th className="py-2.5 px-3">Chassis No (VIN)</th>
                <th className="py-2.5 px-3">Engine No</th>
                <th className="py-2.5 px-3">Model / Code / Spec</th>
                <th className="py-2.5 px-3">Color</th>
                <th className="py-2.5 px-3 text-right">Net (INR)</th>
                <th className="py-2.5 px-3">Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums text-[13px]">
              {paginatedRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400 font-sans">
                    No staged rows match the active filter.
                  </td>
                </tr>
              ) : (
                paginatedRows.map((r) => (
                  <tr
                    key={r.rowNumber}
                    className={
                      r.isDuplicate
                        ? "bg-red-50/70 text-red-800"
                        : !r.isValid
                        ? "bg-amber-50/70 text-amber-800"
                        : "hover:bg-slate-50 text-slate-800"
                    }
                  >
                    <td className="py-2.5 px-3 font-semibold">{r.rowNumber}</td>
                    <td className="py-2.5 px-3 font-sans">
                      <span
                        className={`px-2 py-0.5 rounded text-xs font-semibold ${
                          r.isValid
                            ? "bg-emerald-100 text-emerald-800"
                            : r.isDuplicate
                            ? "bg-red-100 text-red-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {r.isValid ? "Valid" : r.isDuplicate ? "Duplicate" : "Error"}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-blue-900">
                      <div>{r.chassisNumber || "—"}</div>
                      {r.invoiceNo && (
                        <div className="text-[11px] font-medium text-slate-400">
                          Inv: {r.invoiceNo}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3">
                      <div>{r.engineNumber || "—"}</div>
                      {(r.keyNumber || r.batteryNumber) && (
                        <div className="text-[11px] text-slate-500">
                          {[
                            r.keyNumber ? `Key: ${r.keyNumber}` : null,
                            r.batteryNumber ? `Bat: ${r.batteryNumber}` : null,
                          ]
                            .filter(Boolean)
                            .join(" • ")}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 font-sans">
                      <div className="font-medium text-sm">{r.modelName}</div>
                      <div className="text-xs tabular-nums text-slate-500">
                        {r.modelCode} {r.specCode ? `/ ${r.specCode}` : ""}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 font-sans text-sm">
                      {r.colorName} {r.colorCode ? `(${r.colorCode})` : ""}
                    </td>
                    <td className="py-2.5 px-3 text-right font-semibold">
                      <div>₹{formatInr(r.netAmount)}</div>
                      {r.gstAmount > 0 && (
                        <div className="text-[11px] font-normal text-slate-500">
                          Gross ₹{formatInr(r.grossAmount)} + GST ₹{formatInr(r.gstAmount)}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 font-sans text-[13px]">{r.reason || "—"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <PaginationBar
          currentPage={safePage}
          totalPages={totalPages}
          pageSize={pageSize}
          pageSizeOptions={[5, 10, 20, 50]}
          totalItems={filteredRows.length}
          itemLabel="vehicles"
          onPageChange={setCurrentPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setCurrentPage(1);
          }}
        />
      </div>

      <div
        className={`flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 rounded-2xl border transition-colors ${
          !allRowsVerified && session.validRows > 0
            ? "bg-amber-50 border-amber-300"
            : "bg-emerald-50/60 border-emerald-200"
        }`}
      >
        <div className="text-sm text-slate-700 flex items-start gap-2.5 min-w-0 flex-1">
          {!allRowsVerified && session.validRows > 0 ? (
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          )}
          <div className="min-w-0 flex-1 space-y-1.5">
            <div>
              {!allRowsVerified && session.validRows > 0 ? (
                <>
                  <strong className="text-amber-900">All-Pages Verification Required:</strong>{" "}
                  Reviewed{" "}
                  <strong className="text-slate-900 tabular-nums">
                    {verifiedCount} / {totalRowsCount}
                  </strong>{" "}
                  vehicles ({remainingPagesLabel}). You can increase <strong>Rows</strong> (e.g.{" "}
                  <strong>50</strong>) to review fewer pages.
                </>
              ) : (
                <>
                  <strong className="text-emerald-800">
                    All {totalRowsCount} vehicles reviewed
                  </strong>{" "}
                  — ready to post{" "}
                  <strong className="text-slate-900">{session.validRows} vehicles</strong> as{" "}
                  <strong className="text-emerald-700">AVAILABLE</strong> in{" "}
                  <strong className="text-blue-700">{branch.branchName}</strong> (Auto-generates{" "}
                  <strong>1</strong> consolidated Purchase Voucher &amp; syncs Firestore live)
                </>
              )}
            </div>
            {!allRowsVerified && session.validRows > 0 && (
              <div className="w-full max-w-md h-1.5 rounded-full bg-amber-200/80 overflow-hidden">
                <div
                  className="h-full rounded-full bg-amber-500 transition-[width] duration-200"
                  style={{ width: `${verifiedPct}%` }}
                />
              </div>
            )}
          </div>
        </div>
        <div className="w-full sm:w-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
          {!allRowsVerified && session.validRows > 0 && (
            <button
              type="button"
              onClick={handleGoToNextUnreviewed}
              className="w-full sm:w-auto justify-center flex items-center gap-1.5 px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-white text-sm font-semibold rounded-xl cursor-pointer whitespace-nowrap transition-colors"
            >
              <span>Next Unreviewed Page ({nextUnreviewedPage})</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={handleCommitClick}
            disabled={!canPost}
            title={
              !allRowsVerified && session.validRows > 0
                ? `Review all pages to verify all vehicles (${verifiedCount}/${totalRowsCount} checked)`
                : undefined
            }
            className="w-full sm:w-auto justify-center flex items-center gap-2 px-6 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-sm font-medium rounded-xl cursor-pointer whitespace-nowrap"
          >
            <span>
              {isProcessing
                ? "Posting to Firestore..."
                : `Confirm & Post ${session.validRows} Vehicles`}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
