"use client";

import React from "react";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { BranchStockSnapshot } from "../branchStock.schema";

interface BranchSyncStatusBarProps {
  databaseId: string;
  branchSnapshots: BranchStockSnapshot[];
  isLoading: boolean;
  dbError: string | null;
  lastSyncedAt: string | null;
  onRefresh: () => void;
}

export const BranchSyncStatusBar: React.FC<BranchSyncStatusBarProps> = ({
  branchSnapshots,
  dbError,
}) => {
  if (!dbError && branchSnapshots.length === 0) {
    return null;
  }

  return (
    <div className="bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 sm:px-4 shadow-2xs flex flex-wrap items-center gap-2 text-xs">
      {branchSnapshots
        .filter((b) => b.branchId === "BR001" || b.totalUnits > 0)
        .map((b) => (
        <span
          key={b.branchId}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200/80 text-slate-700 font-medium"
        >
          <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
          <span>
            {b.branchName} ({b.branchCode}):{" "}
            <strong className="font-semibold text-slate-900 tabular-nums">
              {b.availableUnits} Available
            </strong>
            {b.totalUnits !== b.availableUnits && (
              <span className="text-slate-500 tabular-nums">
                {" "}
                / {b.totalUnits} Total
              </span>
            )}
          </span>
        </span>
      ))}

      {dbError && (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-red-50 text-red-700 border border-red-200 font-medium">
          <AlertCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />
          <span>{dbError}</span>
        </span>
      )}
    </div>
  );
};

