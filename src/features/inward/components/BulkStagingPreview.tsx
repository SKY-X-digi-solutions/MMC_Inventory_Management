"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, ArrowRight, FileSpreadsheet } from "lucide-react";
import { getBranchById } from "@/core/config";
import { BUTTON_VARIANTS } from "@/shared/ui/buttonStyles";
import { PaginationBar } from "@/shared/ui/PaginationBar";
import { formatInr } from "@/shared/utils/currency";
import { InwardStagingSession } from "../inward.schema";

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
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => {
    setCurrentPage(1);
  }, [session]);

  const totalPages = Math.max(1, Math.ceil(session.rows.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedRows = session.rows.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
        <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200">
          <span className="text-[13px] font-semibold text-slate-600">Total Rows ({session.sheetName})</span>
          <div className="text-2xl font-bold text-slate-900 mt-1">{session.totalRows}</div>
          <span className="text-xs text-slate-500 truncate block">{session.fileName}</span>
        </div>

        <div className="bg-emerald-50 p-4 rounded-2xl border border-emerald-200">
          <span className="text-[13px] font-semibold text-emerald-700">Valid to Inward</span>
          <div className="text-2xl font-bold text-emerald-700 mt-1">{session.validRows}</div>
          <span className="text-xs text-emerald-700 font-medium">Net: ₹{formatInr(session.validNetTotal)}</span>
        </div>

        <div className="bg-red-50 p-4 rounded-2xl border border-red-200">
          <span className="text-[13px] font-semibold text-red-700">Duplicates Blocked</span>
          <div className="text-2xl font-bold text-red-600 mt-1">{session.duplicateRows}</div>
          <span className="text-xs text-red-700 font-medium">Chassis &amp; Engine checked</span>
        </div>

        <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 flex flex-col justify-center gap-2">
          <button
            type="button"
            onClick={onCommit}
            disabled={isProcessing || session.validRows === 0}
            className="w-full py-2 px-3 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white text-xs font-bold rounded-xl cursor-pointer flex items-center justify-center gap-1.5"
          >
            <span>{isProcessing ? "Posting to Firestore..." : `Confirm & Post Stock (${session.validRows})`}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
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
            <div className="text-sm font-semibold text-blue-950">Posting Bulk Inward Batch...</div>
            <div className="text-xs text-slate-600">Saving {session.validRows} unit(s) and generating purchase vouchers.</div>
          </div>
          <div
            className="w-10 h-12 shrink-0 relative overflow-hidden flex items-center justify-center"
            style={{
              maskImage: "linear-gradient(to bottom, transparent 0%, black 24%, black 76%, transparent 100%)",
              WebkitMaskImage: "linear-gradient(to bottom, transparent 0%, black 24%, black 76%, transparent 100%)",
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
            <strong>Duplicate Protection Triggered:</strong> {session.duplicateRows} row(s) already registered in stock or repeated in this file were blocked automatically.
          </span>
        </div>
      )}

      {session.groups.length > 0 && (
        <div className="bg-blue-50/40 border border-blue-200/70 rounded-2xl p-4 space-y-2.5">
          <div className="text-sm font-semibold text-blue-900 flex items-center gap-1.5">
            <FileSpreadsheet className="w-4 h-4 text-blue-600" />
            <span>Purchase Voucher Breakdown (Grouped by Model Code + Spec + Color)</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-sm">
            {session.groups.map((g) => (
              <div key={g.groupKey} className="bg-white border border-blue-100 rounded-xl px-3.5 py-2.5 flex justify-between items-center">
                <div>
                  <div className="font-semibold text-slate-900">{g.modelName} &bull; {g.colorName}</div>
                  <div className="text-xs tabular-nums text-slate-500">
                    Code: {g.modelCode} | Spec: {g.specCode} | Color: {g.colorCode}
                  </div>
                </div>
                <div className="text-right tabular-nums">
                  <div className="font-semibold text-blue-700">{g.qty} units</div>
                  <div className="text-xs text-slate-600">Net ₹{formatInr(g.netTotal)}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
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
              {paginatedRows.map((r) => (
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
                  <td className="py-2.5 px-3 font-semibold text-blue-900">{r.chassisNumber || "—"}</td>
                  <td className="py-2.5 px-3">{r.engineNumber || "—"}</td>
                  <td className="py-2.5 px-3 font-sans">
                    <div className="font-medium text-sm">{r.modelName}</div>
                    <div className="text-xs tabular-nums text-slate-500">{r.modelCode} {r.specCode ? `/ ${r.specCode}` : ""}</div>
                  </td>
                  <td className="py-2.5 px-3 font-sans text-sm">{r.colorName} {r.colorCode ? `(${r.colorCode})` : ""}</td>
                  <td className="py-2.5 px-3 text-right font-semibold">₹{formatInr(r.netAmount)}</td>
                  <td className="py-2.5 px-3 font-sans text-[13px]">{r.reason || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <PaginationBar
          currentPage={safePage}
          totalPages={totalPages}
          pageSize={pageSize}
          pageSizeOptions={[5, 10, 20, 50]}
          totalItems={session.rows.length}
          itemLabel="vehicles"
          onPageChange={setCurrentPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setCurrentPage(1);
          }}
        />
      </div>

      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 bg-slate-50 rounded-2xl border border-slate-200">
        <div className="text-sm text-slate-600">
          Ready to post <strong className="text-slate-900">{session.validRows} vehicles</strong> as{" "}
          <strong className="text-emerald-700">AVAILABLE</strong> in{" "}
          <strong className="text-blue-700">{branch.branchName}</strong> (Auto-generates{" "}
          <strong>{Math.max(1, session.distinctInvoices.length)}</strong> Purchase Voucher
          {session.distinctInvoices.length > 1 ? "s" : ""} &amp; syncs Firestore live)
        </div>
        <button
          type="button"
          onClick={onCommit}
          disabled={isProcessing || session.validRows === 0}
          className="w-full sm:w-auto justify-center flex items-center gap-2 px-6 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white text-sm font-medium rounded-xl cursor-pointer"
        >
          <span>{isProcessing ? "Posting to Firestore..." : `Confirm & Post ${session.validRows} Vehicles`}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

