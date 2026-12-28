"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  Boxes,
  Building2,
  Edit3,
  IndianRupee,
  Plus,
  Search,
  ShieldOff,
  Trash2,
} from "lucide-react";
import toast from "react-hot-toast";
import { PurchaseLedgerWorkspace } from "@/features/accounts";
import { YbcTabLoader } from "./YbcTabLoader";
import {
  BUTTON_VARIANTS,
  FILTER_TAB_BUTTON,
  FILTER_TAB_GROUP,
  SEARCH_BAR_INPUT,
  SEARCH_BAR_WRAPPER,
} from "@/shared/ui/buttonStyles";
import { ExportDropdown } from "@/shared/ui/ExportDropdown";
import { DASHBOARD_PAGE_ICONS, PageHeading } from "@/shared/ui/PageHeading";
import { PaginationBar } from "@/shared/ui/PaginationBar";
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
  isActive?: boolean;
}

export const YbcRegistryWorkspace: React.FC<YbcRegistryWorkspaceProps> = ({
  selectedBranch,
  isActive = true,
}) => {
  const {
    dealers,
    databaseId,
    isLoading,
    isSaving,
    dbError,
    saveDealer,
    archiveDealer,
  } = useYbcRegistry(selectedBranch, true);

  const [searchTerm, setSearchTerm] = useState("");
  const [typeFilter, setTypeFilter] = useState<"ALL" | SubDealerType>("ALL");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [editingDealer, setEditingDealer] = useState<SubDealerRecord | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, typeFilter, selectedBranch]);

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

  const showLoader = isActive && isLoading;

  return (
    <div ref={rootRef} className="relative space-y-4" aria-busy={showLoader}>
      <div
        className={
          showLoader
            ? "workspace-loading-content space-y-4 pointer-events-none select-none"
            : "space-y-4"
        }
      >
      <div className="dashboard-page-header mobile-single-row-header bg-white px-3 py-2.5 sm:px-5 sm:py-3.5 rounded-xl border border-slate-200 shadow-xs flex flex-col xl:flex-row xl:items-center justify-between gap-2 sm:gap-3">
        <PageHeading
          icon={DASHBOARD_PAGE_ICONS["ybc-ledger"]}
          className="w-full xl:w-auto"
          headingClassName="text-[13.5px] sm:text-xl lg:text-2xl font-bold leading-snug text-slate-900 tracking-tight truncate"
        >
          <span className="sm:hidden">YBC Registry</span>
          <span className="hidden sm:inline">YBC &amp; Sub-Dealer Master Registry</span>
        </PageHeading>

        <div data-dashboard-actions className="flex flex-nowrap sm:flex-wrap items-center justify-start xl:justify-end gap-1.5 sm:gap-2 shrink-0">
          <ExportDropdown
            disabled={filtered.length === 0}
            onExportExcel={() => {
              exportYbcRegistryExcel(filtered);
              toast.success("Downloaded YBC Master Registry Excel (.xlsx)");
            }}
            onExportPdf={() =>
              void exportYbcRegistryPdf(filtered).then(() =>
                toast.success("Downloaded YBC Master Registry PDF")
              )
            }
            excelLabel="Export Excel (.xlsx)"
            pdfLabel="Export PDF (.pdf)"
          />
          <button
            type="button"
            onClick={() => {
              setEditingDealer(null);
              setIsModalOpen(true);
            }}
            aria-label="Add Sub-Dealer"
            className={`flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-2 text-xs sm:text-sm font-medium rounded-xl whitespace-nowrap cursor-pointer ${BUTTON_VARIANTS.primary}`}
          >
            <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span className="sm:hidden">Add</span>
            <span className="hidden sm:inline">Add Sub-Dealer</span>
          </button>
        </div>
      </div>

      {dbError && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
          Firestore error: {dbError}
        </div>
      )}

      <div className="dashboard-kpi-grid grid grid-cols-2 xl:grid-cols-4 gap-2.5 sm:gap-3">
        <div className="group h-full min-h-[98px] flex flex-col justify-between bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs transition-all duration-200 cursor-default touch-manipulation hover:border-slate-400 hover:bg-slate-50 hover:shadow-md active:border-slate-500 active:bg-slate-100 active:shadow-md">
          <div className="flex items-start justify-between gap-2">
            <div className="text-xs font-semibold text-slate-500 leading-snug">Mapped Sub-Dealers</div>
            <span className="p-2 rounded-lg shrink-0 bg-slate-100 text-slate-500 transition-colors duration-200 group-hover:bg-slate-700 group-hover:text-white">
              <Building2 className="w-4 h-4" />
            </span>
          </div>
          <div className="text-xl sm:text-2xl font-bold text-slate-900 mt-2 tabular-nums">{dealers.length}</div>
        </div>
        <div className="group h-full min-h-[98px] flex flex-col justify-between bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs transition-all duration-200 cursor-default touch-manipulation hover:border-blue-500 hover:bg-blue-50 hover:shadow-md active:border-blue-600 active:bg-blue-100 active:shadow-md">
          <div className="flex items-start justify-between gap-2">
            <div className="text-xs font-semibold text-slate-500 leading-snug">YBC Ledger Enabled</div>
            <span className="p-2 rounded-lg shrink-0 bg-blue-50 text-blue-600 transition-colors duration-200 group-hover:bg-blue-600 group-hover:text-white">
              <BookOpen className="w-4 h-4" />
            </span>
          </div>
          <div className="text-xl sm:text-2xl font-bold text-blue-700 mt-2 tabular-nums">{stats.ledgerEnabled}</div>
        </div>
        <div className="group h-full min-h-[98px] flex flex-col justify-between bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs transition-all duration-200 cursor-default touch-manipulation hover:border-indigo-500 hover:bg-indigo-50 hover:shadow-md active:border-indigo-600 active:bg-indigo-100 active:shadow-md">
          <div className="flex items-start justify-between gap-2">
            <div className="text-xs font-semibold text-slate-500 leading-snug">Dealer Folder Stock</div>
            <span className="p-2 rounded-lg shrink-0 bg-indigo-50 text-indigo-600 transition-colors duration-200 group-hover:bg-indigo-600 group-hover:text-white">
              <Boxes className="w-4 h-4" />
            </span>
          </div>
          <div className="text-xl sm:text-2xl font-bold text-slate-900 mt-2 tabular-nums">
            {stats.totalFolderStock} units
          </div>
        </div>
        <div className={`group h-full min-h-[98px] flex flex-col justify-between bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs transition-all duration-200 cursor-default touch-manipulation hover:shadow-md active:shadow-md ${
          stats.netBalance < 0
            ? "hover:border-amber-500 hover:bg-amber-50 active:border-amber-600 active:bg-amber-100"
            : "hover:border-emerald-500 hover:bg-emerald-50 active:border-emerald-600 active:bg-emerald-100"
        }`}>
          <div className="flex items-start justify-between gap-2">
            <div className="text-xs font-semibold text-slate-500 leading-snug">Net YBC Balance</div>
            <span
              className={`p-2 rounded-lg shrink-0 transition-colors duration-200 ${
                stats.netBalance < 0
                  ? "bg-amber-50 text-amber-600 group-hover:bg-amber-600 group-hover:text-white"
                  : "bg-emerald-50 text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white"
              }`}
            >
              <IndianRupee className="w-4 h-4" />
            </span>
          </div>
          <div
            className={`text-xl sm:text-2xl font-bold tabular-nums mt-2 ${
              stats.netBalance < 0 ? "text-amber-700" : "text-emerald-700"
            }`}
          >
            {stats.netBalance < 0 ? "-" : "+"}₹{formatInr(Math.abs(stats.netBalance))}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-2.5 sm:p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3">
          <div className={FILTER_TAB_GROUP}>
            {[
              { id: "ALL" as const, label: "All Dealers", shortLabel: "All" },
              { id: "YBC_SUB_DEALER" as const, label: "YBC Sub-Dealers", shortLabel: "YBC Dealers" },
              { id: "OTHER_DEALER" as const, label: "Other External Dealers", shortLabel: "External" },
            ].map((tab) => {
              const active = typeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTypeFilter(tab.id)}
                  aria-label={tab.label}
                  aria-pressed={active}
                  className={`${FILTER_TAB_BUTTON.base} ${
                    active ? FILTER_TAB_BUTTON.active : FILTER_TAB_BUTTON.inactive
                  }`}
                >
                  <span className="sm:hidden">{tab.shortLabel}</span>
                  <span className="hidden sm:inline">{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className={SEARCH_BAR_WRAPPER}>
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search code, dealer, city, RTO..."
              className={SEARCH_BAR_INPUT}
            />
          </div>
        </div>

        <div className="reports-table-scroll overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-[13px] whitespace-nowrap">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-3.5 px-4 w-14 text-center whitespace-nowrap">S.No</th>
                <th className="py-3.5 px-5 whitespace-nowrap">Dealer / Code</th>
                <th className="py-3.5 px-5 whitespace-nowrap">Parent Branch &amp; RTO</th>
                <th className="py-3.5 px-5 whitespace-nowrap">Contact</th>
                <th className="py-3.5 px-5 text-center whitespace-nowrap">Folder Stock</th>
                <th className="py-3.5 px-5 text-right whitespace-nowrap">Current Balance</th>
                <th className="py-3.5 px-5 text-center whitespace-nowrap">Rules</th>
                <th className="py-3.5 px-5 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-500">
                    No sub-dealers found. Click <strong>Add Sub-Dealer</strong> to create one.
                  </td>
                </tr>
              ) : (
                filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize).map((d, idx) => (
                  <tr key={d.subDealerId} className="hover:bg-blue-50/35 transition-colors">
                    <td className="py-3.5 sm:py-4 px-4 text-center text-slate-500 tabular-nums whitespace-nowrap">
                      {(currentPage - 1) * pageSize + idx + 1}
                    </td>
                    <td className="py-3.5 sm:py-4 px-5 whitespace-nowrap">
                      <span className="font-semibold text-slate-900">{d.dealerName}</span>
                      <span className="text-slate-300 mx-2">&bull;</span>
                      <span className="font-semibold text-blue-700 text-xs">{d.dealerCode}</span>
                      <span className="text-slate-300 mx-2">&bull;</span>
                      <span className="text-xs text-slate-500">
                        {d.dealerType === "YBC_SUB_DEALER" ? "YBC Sub-Dealer" : "External Dealer"}
                      </span>
                    </td>
                    <td className="py-3.5 sm:py-4 px-5 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 font-medium text-slate-800 align-middle">
                        <Building2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                        <span>{d.parentBranchName}</span>
                      </span>
                      {(d.rtoZone || d.city) && (
                        <>
                          <span className="text-slate-300 mx-2">&bull;</span>
                          <span className="text-xs text-slate-500">{d.rtoZone || d.city}</span>
                        </>
                      )}
                    </td>
                    <td className="py-3.5 sm:py-4 px-5 whitespace-nowrap">
                      <span className="font-medium text-slate-800">{d.contactPerson || "—"}</span>
                      {d.mobile && (
                        <>
                          <span className="text-slate-300 mx-2">&bull;</span>
                          <span className="text-xs text-slate-500 tabular-nums">{d.mobile}</span>
                        </>
                      )}
                    </td>
                    <td className="py-3.5 sm:py-4 px-5 text-center font-semibold text-slate-800 tabular-nums whitespace-nowrap">
                      {d.stockFolderSummary?.closingWithDealer ?? 0}
                    </td>
                    <td className="py-3.5 sm:py-4 px-5 text-right font-semibold tabular-nums whitespace-nowrap">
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
                    <td className="py-3.5 sm:py-4 px-5 text-center whitespace-nowrap">
                      <div className="inline-flex items-center gap-2.5 whitespace-nowrap">
                        {d.enableYbcLedger && (
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200 whitespace-nowrap">
                            Ledger On
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 whitespace-nowrap">
                          <ShieldOff className="w-3 h-3 shrink-0" /> No MMC Push
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 sm:py-4 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingDealer(d);
                            setIsModalOpen(true);
                          }}
                          className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-blue-50 text-slate-600 hover:text-blue-700 cursor-pointer transition-colors"
                          title="Edit Sub-Dealer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void archiveDealer(d)}
                          className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-red-50 text-slate-600 hover:text-red-600 cursor-pointer transition-colors"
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
        <PaginationBar
          currentPage={currentPage}
          totalPages={Math.max(1, Math.ceil(filtered.length / pageSize))}
          totalItems={filtered.length}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setCurrentPage(1);
          }}
          itemLabel="dealers"
        />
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

      {/* OEM / India Yamaha Motors Purchase Ledger loaded directly inside YBC Master Registry */}
      <div className="pt-2">
        <PurchaseLedgerWorkspace
          selectedBranch={selectedBranch}
          isActive={isActive}
          embedded
        />
      </div>
      </div>

      <YbcTabLoader
        containerRef={rootRef}
        isLoading={showLoader}
        label="Loading..."
      />
    </div>
  );
};

