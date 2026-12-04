"use client";

import React from "react";
import { AlertTriangle, ArrowRight, FileSpreadsheet } from "lucide-react";
import { getBranchById } from "@/core/config";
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

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5">
        <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200">
          <span className="text-[10px] font-bold text-slate-500 uppercase">Total Rows ({session.sheetName})</span>
          <div className="text-2xl font-black text-slate-900 mt-1">{session.totalRows}</div>
          <span className="text-[10px] text-slate-500 truncate block">{session.fileName}</span>
        </div>

        <div className="bg-emerald-50 p-4 rounded-2xl border border-emerald-200">
          <span className="text-[10px] font-bold text-emerald-700 uppercase">Valid to Inward</span>
          <div className="text-2xl font-black text-emerald-700 mt-1">{session.validRows}</div>
          <span className="text-[10px] text-emerald-700 font-semibold">Net: ₹{formatInr(session.validNetTotal)}</span>
        </div>

        <div className="bg-red-50 p-4 rounded-2xl border border-red-200">
          <span className="text-[10px] font-bold text-red-700 uppercase">Duplicates Blocked</span>
          <div className="text-2xl font-black text-red-600 mt-1">{session.duplicateRows}</div>
          <span className="text-[10px] text-red-700 font-semibold">Chassis &amp; Engine checked</span>
        </div>

        <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 flex items-center justify-center">
          <button
            type="button"
            onClick={onClear}
            className="w-full py-2 text-xs font-bold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-xl cursor-pointer"
          >
            Clear / Upload Another
          </button>
        </div>
      </div>

      {session.duplicateRows > 0 && (
        <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-2xl flex items-center gap-3 text-amber-900 text-xs">
          <AlertTriangle className="w-5 h-5 shrink-0 text-amber-600" />
          <span>
            <strong>Duplicate Protection Triggered:</strong> {session.duplicateRows} row(s) already registered in stock or repeated in this file were blocked automatically.
          </span>
        </div>
      )}

      {session.groups.length > 0 && (
        <div className="bg-blue-50/40 border border-blue-200/70 rounded-2xl p-4 space-y-2">
          <div className="text-xs font-bold text-blue-900 flex items-center gap-1.5">
            <FileSpreadsheet className="w-4 h-4 text-blue-600" />
            <span>Purchase Voucher Breakdown (Grouped by Model Code + Spec + Color)</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
            {session.groups.map((g) => (
              <div key={g.groupKey} className="bg-white border border-blue-100 rounded-xl px-3.5 py-2.5 flex justify-between items-center">
                <div>
                  <div className="font-bold text-slate-900">{g.modelName} &bull; {g.colorName}</div>
                  <div className="text-[10px] font-mono text-slate-500">
                    Code: {g.modelCode} | Spec: {g.specCode} | Color: {g.colorCode}
                  </div>
                </div>
                <div className="text-right font-mono">
                  <div className="font-bold text-blue-700">{g.qty} units</div>
                  <div className="text-[10px] text-slate-600">Net ₹{formatInr(g.netTotal)}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="border border-slate-200 rounded-2xl overflow-x-auto max-h-80 overflow-y-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-100 text-[10px] font-bold text-slate-600 uppercase sticky top-0">
            <tr>
              <th className="py-2.5 px-3">#</th>
              <th className="py-2.5 px-3">Check</th>
              <th className="py-2.5 px-3">Chassis No (VIN)</th>
              <th className="py-2.5 px-3">Engine No</th>
              <th className="py-2.5 px-3">Model / Code / Spec</th>
              <th className="py-2.5 px-3">Color</th>
              <th className="py-2.5 px-3 text-right">Net (INR)</th>
              <th className="py-2.5 px-3">Reason</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
            {session.rows.map((r) => (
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
                <td className="py-2 px-3 font-bold">{r.rowNumber}</td>
                <td className="py-2 px-3 font-sans">
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      r.isValid
                        ? "bg-emerald-100 text-emerald-800"
                        : r.isDuplicate
                        ? "bg-red-100 text-red-800"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {r.isValid ? "VALID" : r.isDuplicate ? "DUPLICATE" : "ERROR"}
                  </span>
                </td>
                <td className="py-2 px-3 font-bold text-blue-900">{r.chassisNumber || "—"}</td>
                <td className="py-2 px-3">{r.engineNumber || "—"}</td>
                <td className="py-2 px-3 font-sans">
                  <div className="font-semibold">{r.modelName}</div>
                  <div className="text-[10px] font-mono text-slate-500">{r.modelCode} {r.specCode ? `/ ${r.specCode}` : ""}</div>
                </td>
                <td className="py-2 px-3 font-sans">{r.colorName} {r.colorCode ? `(${r.colorCode})` : ""}</td>
                <td className="py-2 px-3 text-right font-bold">₹{formatInr(r.netAmount)}</td>
                <td className="py-2 px-3 font-sans text-xs">{r.reason || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 bg-slate-50 rounded-2xl border border-slate-200">
        <div className="text-xs text-slate-600">
          Ready to commit <strong className="text-slate-900">{session.validRows} vehicles</strong> to{" "}
          <strong className="text-blue-700">{branch.branchName}</strong> (Auto-generates Purchase Voucher)
        </div>
        <button
          type="button"
          onClick={onCommit}
          disabled={isProcessing || session.validRows === 0}
          className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white text-xs font-bold rounded-xl cursor-pointer"
        >
          <span>{isProcessing ? "Saving..." : `Confirm & Inward ${session.validRows} Vehicles`}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

