"use client";

import React from "react";
import { AlertCircle, CheckCircle2, Database, RefreshCw } from "lucide-react";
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
  databaseId,
  branchSnapshots,
  isLoading,
  dbError,
  lastSyncedAt,
  onRefresh,
}) => {
  const formattedTime = lastSyncedAt
    ? new Date(lastSyncedAt).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      })
    : null;

  return (
    <div className="bg-white border border-slate-200 rounded-2xl px-4 py-2.5 shadow-2xs flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2.5 text-xs">
        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-bold border ${
            dbError
              ? "bg-red-50 text-red-700 border-red-200"
              : "bg-emerald-50 text-emerald-800 border-emerald-200"
          }`}
        >
          {dbError ? (
            <AlertCircle className="w-3.5 h-3.5 text-red-600" />
          ) : (
            <Database className="w-3.5 h-3.5 text-emerald-600" />
          )}
          <span>
            {dbError
              ? `Firestore (${databaseId}) Error`
              : `Live Firestore Sync (${databaseId})`}
          </span>
        </span>

        {branchSnapshots.map((b) => (
          <span
            key={b.branchId}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-slate-700 font-semibold"
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-blue-600" />
            <span>
              {b.branchName} ({b.branchCode}):{" "}
              <strong className="text-slate-900">{b.availableUnits} Available</strong>
              {b.totalUnits !== b.availableUnits && (
                <span className="text-slate-500"> / {b.totalUnits} Total</span>
              )}
            </span>
          </span>
        ))}

        {dbError && (
          <span className="text-[11px] font-medium text-red-600">{dbError}</span>
        )}
      </div>

      <div className="flex items-center gap-2.5 text-[11px] text-slate-500">
        {formattedTime && !dbError && (
          <span className="hidden sm:inline font-mono">Synced {formattedTime}</span>
        )}
        <button
          type="button"
          onClick={onRefresh}
          disabled={isLoading}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-700 font-bold rounded-lg border border-slate-200 cursor-pointer transition-colors"
        >
          <RefreshCw className={`w-3 h-3 ${isLoading ? "animate-spin" : ""}`} />
          <span>{isLoading ? "Syncing..." : "Sync Now"}</span>
        </button>
      </div>
    </div>
  );
};

