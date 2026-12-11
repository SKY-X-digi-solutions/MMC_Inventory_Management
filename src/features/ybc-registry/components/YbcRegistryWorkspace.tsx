"use client";

import React, { useMemo, useState } from "react";
import {
  Building2,
  Edit3,
  FileSpreadsheet,
  FileText,
  Plus,
  Search,
  ShieldOff,
  Sparkles,
  Trash2,
} from "lucide-react";
import toast from "react-hot-toast";
import { CircleSegmentLoader } from "@/shared/ui/CircleSegmentLoader";
import {
  HEADER_ACTION_BUTTONS,
  HEADER_ACTION_GROUP,
} from "@/shared/ui/buttonStyles";
import { formatInr } from "@/shared/utils/currency";
import { SubDealerRecord, SubDealerType } from "../ybcRegistry.schema";
import {
  exportYbcRegistryExcel,
  exportYbcRegistryPdf,
} from "../ybcRegistry.service";
import { useYbcRegistry } from "../useYbcRegistry";
import { YbcDealerEditorModal } from "./YbcDealerEditorModal";

interface YbcRegistryWorkspaceProps {
  selectedBranch: string;
}

export const YbcRegistryWorkspace: React.FC<YbcRegistryWorkspaceProps> = ({
  selectedBranch,
}) => {
  const {
    dealers,
    databaseId,
    isLoading,
    isSaving,
    dbError,
    saveDealer,
    archiveDealer,
    seedDealers,
  } = useYbcRegistry(selectedBranch, true);

  const [searchTerm, setSearchTerm] = useState("");
  const [typeFilter, setTypeFilter] = useState<"ALL" | SubDealerType>("ALL");
  const [editingDealer, setEditingDealer] = useState<SubDealerRecord | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return dealers.filter((d) => {
      if (typeFilter !== "ALL" && d.dealerType !== typeFilter) return false;
      if (!q) return true;
      return (
        d.dealerName.toLowerCase().includes(q) ||
        d.dealerCode.toLowerCase().includes(q) ||
        d.city.toLowerCase().includes(q) ||
        d.rtoZone.toLowerCase().includes(q) ||
        d.contactPerson.toLowerCase().includes(q)
      );
    });
  }, [dealers, typeFilter, searchTerm]);

  const stats = useMemo(() => {
    const ledgerEnabled = dealers.filter((d) => d.enableYbcLedger).length;
    const totalFolderStock = dealers.reduce(
      (sum, d) => sum + (d.stockFolderSummary?.closingWithDealer || 0),
      0
    );
    const netBalance = dealers.reduce((sum, d) => sum + (d.currentBalance || 0), 0);
    return { ledgerEnabled, totalFolderStock, netBalance };
  }, [dealers]);

  return (
    <div className="relative space-y-4" aria-busy={isLoading}>
      <div
        className={
          isLoading
            ? "workspace-loading-content space-y-4 pointer-events-none select-none"
            : "space-y-4"
        }
      >
      <div className="dashboard-page-header bg-white px-3.5 py-2.5 sm:px-5 sm:py-3.5 rounded-xl border border-slate-200 shadow-xs flex flex-col xl:flex-row xl:items-center justify-between gap-2.5 sm:gap-3">
        <div className="min-w-0 w-full xl:w-auto">
          <h1 className="text-[15px] sm:text-xl lg:text-2xl font-bold leading-snug text-slate-900 tracking-tight truncate">
            <span className="sm:hidden">YBC Master Registry</span>
            <span className="hidden sm:inline">YBC &amp; Sub-Dealer Master Registry</span>
          </h1>
        </div>

        <div data-dashboard-actions className={HEADER_ACTION_GROUP}>
          <button
            type="button"
            onClick={() => void seedDealers()}
            disabled={isSaving}
            aria-label="Seed YBC Dealers (21)"
            className={HEADER_ACTION_BUTTONS.secondary}
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span className="sm:hidden">Seed (21)</span>
            <span className="hidden sm:inline">Seed YBC Dealers (21)</span>
          </button>
          <button
            type="button"
            onClick={() => {
              exportYbcRegistryExcel(filtered);
              toast.success("Downloaded YBC Master Registry Excel (.xlsx)");
            }}
            disabled={filtered.length === 0}
            aria-label="Export Excel"
            className={HEADER_ACTION_BUTTONS.secondary}
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>Excel</span>
          </button>
          <button
            type="button"
            onClick={() =>
              void exportYbcRegistryPdf(filtered).then(() =>
                toast.success("Downloaded YBC Master Registry PDF")
              )
            }
            disabled={filtered.length === 0}
            aria-label="Export PDF"
            className={HEADER_ACTION_BUTTONS.secondary}
          >
            <FileText className="w-3.5 h-3.5 text-rose-600 shrink-0" />
            <span>PDF</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingDealer(null);
              setIsModalOpen(true);
            }}
            aria-label="Add Sub-Dealer"
            className={HEADER_ACTION_BUTTONS.primary}
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            <span className="sm:hidden">Add Dealer</span>
            <span className="hidden sm:inline">Add Sub-Dealer</span>
          </button>
        </div>
      </div>

      {dbError && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
          Firestore error: {dbError}
        </div>
      )}

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-2.5 sm:gap-3">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <div className="text-xs font-semibold text-slate-500">Mapped Sub-Dealers</div>
          <div className="text-xl sm:text-2xl font-bold text-slate-900 mt-1 tabular-nums">{dealers.length}</div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <div className="text-xs font-semibold text-slate-500">YBC Ledger Enabled</div>
          <div className="text-xl sm:text-2xl font-bold text-blue-700 mt-1 tabular-nums">{stats.ledgerEnabled}</div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <div className="text-xs font-semibold text-slate-500">Dealer Folder Stock</div>
          <div className="text-xl sm:text-2xl font-bold text-slate-900 mt-1 tabular-nums">
            {stats.totalFolderStock} units
          </div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <div className="text-xs font-semibold text-slate-500">Net YBC Balance</div>
          <div
            className={`text-xl sm:text-2xl font-bold tabular-nums mt-1 ${
              stats.netBalance < 0 ? "text-amber-700" : "text-emerald-700"
            }`}
          >
            {stats.netBalance < 0 ? "-" : "+"}₹{formatInr(Math.abs(stats.netBalance))}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-3.5 sm:p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="inline-flex flex-nowrap w-full sm:w-auto gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200/80 [&>button]:flex-1 sm:[&>button]:flex-initial [&>button]:justify-center [&>button]:whitespace-nowrap [&>button]:min-w-0">
            {[
              { id: "ALL" as const, label: "All Dealers", shortLabel: "All" },
              { id: "YBC_SUB_DEALER" as const, label: "YBC Sub-Dealers", shortLabel: "YBC Dealers" },
              { id: "OTHER_DEALER" as const, label: "Other External Dealers", shortLabel: "External" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTypeFilter(tab.id)}
                aria-label={tab.label}
                className={`px-2 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold cursor-pointer transition-colors ${
                  typeFilter === tab.id
                    ? "bg-white text-blue-700 shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <span className="sm:hidden">{tab.shortLabel}</span>
                <span className="hidden sm:inline">{tab.label}</span>
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search code, dealer, city, RTO..."
              className="w-full h-10 pl-9 pr-3 bg-white border border-slate-300 hover:border-slate-400 rounded-xl text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all shadow-2xs"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-[13px]">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Dealer / Code</th>
                <th className="py-3 px-3">Parent Branch &amp; RTO</th>
                <th className="py-3 px-3">Contact</th>
                <th className="py-3 px-3 text-center">Folder Stock</th>
                <th className="py-3 px-3 text-right">Current Balance</th>
                <th className="py-3 px-3 text-center">Rules</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    No sub-dealers found in Firestore ({databaseId}). Click{" "}
                    <strong>Seed YBC Dealers (21)</strong> or <strong>Add Sub-Dealer</strong>.
                  </td>
                </tr>
              ) : (
                filtered.map((d) => (
                  <tr key={d.subDealerId} className="hover:bg-blue-50/35 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-900">{d.dealerName}</div>
                      <div className="flex items-center gap-1.5 mt-0.5 text-xs">
                        <span className="font-semibold text-blue-700">
                          {d.dealerCode}
                        </span>
                        <span className="text-slate-300">&bull;</span>
                        <span className="text-slate-500">
                          {d.dealerType === "YBC_SUB_DEALER" ? "YBC Sub-Dealer" : "External Dealer"}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="inline-flex items-center gap-1 font-medium text-slate-800">
                        <Building2 className="w-3.5 h-3.5 text-blue-600" />
                        <span>{d.parentBranchName}</span>
                      </div>
                      <div className="text-xs text-slate-500">{d.rtoZone || d.city}</div>
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="font-medium text-slate-800">{d.contactPerson || "—"}</div>
                      <div className="text-xs text-slate-500">{d.mobile || "—"}</div>
                    </td>
                    <td className="py-3.5 px-3 text-center font-semibold text-slate-800">
                      {d.stockFolderSummary?.closingWithDealer ?? 0}
                    </td>
                    <td className="py-3.5 px-3 text-right font-semibold">
                      <span
                        className={
                          d.currentBalance < 0
                            ? "text-amber-700"
                            : d.currentBalance > 0
                            ? "text-emerald-700"
                            : "text-slate-500"
                        }
                      >
                        {d.currentBalance < 0 ? "-" : d.currentBalance > 0 ? "+" : ""}₹
                        {formatInr(Math.abs(d.currentBalance))}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 text-center">
                      <div className="flex flex-col items-center gap-1">
                        {d.enableYbcLedger && (
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200">
                            Ledger On
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                          <ShieldOff className="w-3 h-3" /> No MMC Push
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingDealer(d);
                            setIsModalOpen(true);
                          }}
                          className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-blue-50 text-slate-600 hover:text-blue-700 cursor-pointer transition-colors"
                          title="Edit Sub-Dealer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void archiveDealer(d)}
                          className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-red-50 text-slate-600 hover:text-red-600 cursor-pointer transition-colors"
                          title="Archive Sub-Dealer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isModalOpen && (
        <YbcDealerEditorModal
          key={editingDealer?.subDealerId || "new-ybc-dealer"}
          isOpen={isModalOpen}
          initialDealer={editingDealer}
          defaultBranchId={selectedBranch}
          isSaving={isSaving}
          onClose={() => setIsModalOpen(false)}
          onSave={saveDealer}
        />
      )}
      </div>

      {isLoading && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-50/35"
        >
          <CircleSegmentLoader fullScreen label="Loading..." />
        </div>
      )}
    </div>
  );
};

