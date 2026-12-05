"use client";

import React, { useMemo, useState } from "react";
import {
  Building2,
  Database,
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
    <div className="space-y-4">
      <div className="bg-white px-5 py-4 rounded-2xl border border-slate-200 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
              YBC &amp; Sub-Dealer Master Registry
            </h1>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
              <Database className="w-3 h-3 text-emerald-600" />
              Live Firestore ({databaseId})
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Branch-mapped YBC Sub-Dealers &amp; External Dealer Folders (Tirupattur active now; ready for Thiruvannamalai mapping)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void seedDealers()}
            disabled={isSaving}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl border border-slate-300 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-blue-600" />
            <span>Seed YBC Dealers (21)</span>
          </button>
          <button
            type="button"
            onClick={() => {
              exportYbcRegistryExcel(filtered);
              toast.success("Downloaded YBC Master Registry Excel (.xlsx)");
            }}
            disabled={filtered.length === 0}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-700 text-xs font-bold rounded-xl border border-slate-300 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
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
            className="flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-700 text-xs font-bold rounded-xl border border-slate-300 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 text-rose-600" />
            <span>PDF</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingDealer(null);
              setIsModalOpen(true);
            }}
            className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Sub-Dealer</span>
          </button>
        </div>
      </div>

      {dbError && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
          Firestore error: {dbError}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <div className="text-[10px] font-bold uppercase text-slate-500">Mapped Sub-Dealers</div>
          <div className="text-2xl font-black text-slate-900 mt-1">{dealers.length}</div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <div className="text-[10px] font-bold uppercase text-slate-500">YBC Ledger Enabled</div>
          <div className="text-2xl font-black text-blue-700 mt-1">{stats.ledgerEnabled}</div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <div className="text-[10px] font-bold uppercase text-slate-500">Dealer Folder Stock</div>
          <div className="text-2xl font-black text-slate-900 mt-1">
            {stats.totalFolderStock} units
          </div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <div className="text-[10px] font-bold uppercase text-slate-500">Net YBC Balance</div>
          <div
            className={`text-xl font-black font-mono mt-1 ${
              stats.netBalance < 0 ? "text-amber-700" : "text-emerald-700"
            }`}
          >
            {stats.netBalance < 0 ? "-" : "+"}₹{formatInr(Math.abs(stats.netBalance))}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: "ALL" as const, label: "All Dealers" },
              { id: "YBC_SUB_DEALER" as const, label: "YBC Sub-Dealers" },
              { id: "OTHER_DEALER" as const, label: "Other External Dealers" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTypeFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  typeFilter === tab.id
                    ? "bg-blue-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search code, dealer, city, RTO..."
              className="w-full h-9 pl-8 pr-3 bg-slate-50 border border-slate-200 rounded-xl text-xs"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[10px] font-bold text-slate-500 uppercase border-b border-slate-200">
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
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    Loading live YBC sub-dealer registry from Firestore...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    No sub-dealers found in Firestore ({databaseId}). Click{" "}
                    <strong>Seed YBC Dealers (21)</strong> or <strong>Add Sub-Dealer</strong>.
                  </td>
                </tr>
              ) : (
                filtered.map((d) => (
                  <tr key={d.subDealerId} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">{d.dealerName}</div>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className="text-[10px] font-mono font-bold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded">
                          {d.dealerCode}
                        </span>
                        <span className="text-[10px] text-slate-500">
                          {d.dealerType === "YBC_SUB_DEALER" ? "YBC Sub-Dealer" : "External Dealer"}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="inline-flex items-center gap-1 font-semibold text-slate-800">
                        <Building2 className="w-3 h-3 text-blue-600" />
                        <span>{d.parentBranchName}</span>
                      </div>
                      <div className="text-[11px] text-slate-500">{d.rtoZone || d.city}</div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-semibold text-slate-800">{d.contactPerson || "—"}</div>
                      <div className="text-[11px] font-mono text-slate-500">{d.mobile || "—"}</div>
                    </td>
                    <td className="py-3 px-3 text-center font-mono">
                      <span className="inline-block px-2 py-0.5 rounded-md bg-slate-100 font-bold text-slate-800">
                        {d.stockFolderSummary?.closingWithDealer ?? 0}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-bold">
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
                    <td className="py-3 px-3 text-center">
                      <div className="flex flex-col items-center gap-1">
                        {d.enableYbcLedger && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                            Ledger On
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-600">
                          <ShieldOff className="w-2.5 h-2.5" /> No MMC Push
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
                          className="p-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 cursor-pointer"
                          title="Edit Sub-Dealer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void archiveDealer(d)}
                          className="p-1.5 rounded-lg bg-slate-100 hover:bg-red-50 text-slate-600 hover:text-red-600 cursor-pointer"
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
  );
};

