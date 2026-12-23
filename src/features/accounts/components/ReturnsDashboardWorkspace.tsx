"use client";

import React, { useMemo, useRef, useState } from "react";
import { Building2, IndianRupee, Layers3, RotateCcw, Search, Warehouse } from "lucide-react";
import toast from "react-hot-toast";
import { ScopedContentLoader } from "@/shared/ui/ScopedContentLoader";
import { ExportDropdown } from "@/shared/ui/ExportDropdown";
import { DASHBOARD_PAGE_ICONS, PageHeading } from "@/shared/ui/PageHeading";
import { PaginationBar } from "@/shared/ui/PaginationBar";
import {
  BUTTON_VARIANTS,
  FILTER_TAB_BUTTON,
  FILTER_TAB_GROUP,
  SEARCH_BAR_INPUT,
  SEARCH_BAR_WRAPPER,
} from "@/shared/ui/buttonStyles";
import { formatInr, roundInr } from "@/shared/utils/currency";
import { VehicleRecord } from "@/types/inventory";
import {
  downloadReturnsRegisterExcel,
  downloadReturnsRegisterPdf,
} from "../accounts.export";
import { useAccounts } from "../useAccounts";
import { RecordReturnModal } from "./RecordReturnModal";

interface ReturnsDashboardWorkspaceProps {
  vehicles: VehicleRecord[];
  onRefresh: () => void;
}

export const ReturnsDashboardWorkspace: React.FC<ReturnsDashboardWorkspaceProps> = ({
  vehicles,
  onRefresh,
}) => {
  const {
    subDealers,
    pricingModels,
    returns,
    isLoading,
    isSubmitting,
    dbError,
    recordReturn,
  } = useAccounts(vehicles, onRefresh);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [sourceFilter, setSourceFilter] = useState<"ALL" | "DEALER">("ALL");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return returns.filter((r) => {
      if (sourceFilter === "DEALER" && r.sourceType === "BRANCH") return false;
      if (!q) return true;
      return (
        r.returnNoteNo.toLowerCase().includes(q) ||
        (r.dcNumber || "").toLowerCase().includes(q) ||
        (r.vehicleDetails || "").toLowerCase().includes(q) ||
        (r.fromSubDealerName || "").toLowerCase().includes(q) ||
        (r.fromBranchName || "").toLowerCase().includes(q) ||
        r.reason.toLowerCase().includes(q) ||
        r.items.some(
          (it) =>
            it.chassisNumber.toLowerCase().includes(q) ||
            it.modelName.toLowerCase().includes(q)
        )
      );
    });
  }, [returns, searchTerm, sourceFilter]);

  const totalUnitsReturned = useMemo(
    () => returns.reduce((s, r) => s + r.totalQuantity, 0),
    [returns]
  );
  const dealerUnitsReturned = useMemo(
    () =>
      returns
        .filter((r) => r.sourceType !== "BRANCH")
        .reduce((s, r) => s + r.totalQuantity, 0),
    [returns]
  );
  const totalCreditValue = useMemo(
    () => roundInr(returns.reduce((s, r) => s + r.totalCreditAmount, 0)),
    [returns]
  );
  const currentlyWithDealers = useMemo(
    () => vehicles.filter((v) => v.status === "WITH_DEALER").length,
    [vehicles]
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginated = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const workspaceRef = useRef<HTMLDivElement>(null);

  return (
    <div ref={workspaceRef} className="relative space-y-4" aria-busy={isLoading}>
      <div
        className={
          isLoading
            ? "workspace-loading-content space-y-4 pointer-events-none select-none"
            : "space-y-4"
        }
      >
      <div className="dashboard-page-header mobile-single-row-header bg-white min-h-0 sm:min-h-[72px] px-3 py-2.5 sm:px-5 sm:py-3.5 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3">
        <PageHeading
          icon={DASHBOARD_PAGE_ICONS["vehicle-returns"]}
          headingClassName="text-[13.5px] sm:text-xl lg:text-2xl font-bold text-slate-900 tracking-tight leading-tight truncate"
        >
          <span className="sm:hidden">Returns</span>
          <span className="hidden sm:inline">Vehicle Returns Register</span>
        </PageHeading>

        <div data-dashboard-actions className="flex flex-nowrap sm:flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
          <ExportDropdown
            disabled={filtered.length === 0}
            excelLabel="Export Excel (.xlsx)"
            pdfLabel="Export PDF (.pdf)"
            onExportExcel={() => {
              downloadReturnsRegisterExcel(filtered);
              toast.success("Downloaded Vehicle Returns Excel (.xlsx)");
            }}
            onExportPdf={() =>
              void downloadReturnsRegisterPdf(filtered).then(() =>
                toast.success("Downloaded Vehicle Returns PDF")
              )
            }
          />
          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            aria-label="Record Return"
            className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer ${BUTTON_VARIANTS.primary}`}
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" />
            <span className="sm:hidden">Return</span>
            <span className="hidden sm:inline">Record Return</span>
          </button>
        </div>
      </div>

      {dbError && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
          Firestore error: {dbError}
        </div>
      )}

      <div className="dashboard-kpi-grid grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        <button
          type="button"
          onClick={() => {
            setSourceFilter("ALL");
            setCurrentPage(1);
          }}
          aria-pressed={sourceFilter === "ALL"}
          className={`group flex flex-col justify-between h-full min-h-[98px] text-left bg-white p-4 rounded-2xl border cursor-pointer shadow-xs transition-all duration-200 hover:border-slate-400 hover:bg-slate-50 hover:shadow-md active:border-slate-500 active:bg-slate-100 active:shadow-md touch-manipulation select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-500 focus-visible:ring-offset-2 ${
            sourceFilter === "ALL"
              ? "border-slate-500 ring-2 ring-slate-500/10 bg-slate-50/70"
              : "border-slate-200"
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="text-xs font-semibold text-slate-500 uppercase">Total Returned Units</div>
            <span className={`p-2 rounded-lg shrink-0 transition-colors ${
              sourceFilter === "ALL"
                ? "bg-slate-700 text-white"
                : "bg-slate-100 text-slate-500 group-hover:bg-slate-700 group-hover:text-white group-active:bg-slate-700 group-active:text-white"
            }`}>
              <Layers3 className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2 text-xl sm:text-2xl font-bold text-slate-900 tabular-nums">
            {totalUnitsReturned}
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setSourceFilter("DEALER");
            setCurrentPage(1);
          }}
          aria-pressed={sourceFilter === "DEALER"}
          className={`group flex flex-col justify-between h-full min-h-[98px] text-left bg-white p-4 rounded-2xl border cursor-pointer shadow-xs transition-all duration-200 hover:border-blue-500 hover:bg-blue-50 hover:shadow-md active:border-blue-600 active:bg-blue-100 active:shadow-md touch-manipulation select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 ${
            sourceFilter === "DEALER"
              ? "border-blue-500 ring-2 ring-blue-500/15 bg-blue-50/60"
              : "border-blue-200"
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="text-xs font-semibold text-blue-700 uppercase">From YBC / Sub-Dealers</div>
            <span className={`p-2 rounded-lg shrink-0 transition-colors ${
              sourceFilter === "DEALER"
                ? "bg-blue-600 text-white"
                : "bg-blue-50 text-blue-600 group-hover:bg-blue-600 group-hover:text-white group-active:bg-blue-600 group-active:text-white"
            }`}>
              <Building2 className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2 text-xl sm:text-2xl font-bold text-blue-700 tabular-nums">
            {dealerUnitsReturned}
          </div>
        </button>

        <div className="group flex flex-col justify-between h-full min-h-[98px] text-left bg-white p-4 rounded-2xl border border-amber-200 shadow-xs cursor-default select-none transition-all duration-200 hover:border-amber-500 hover:bg-amber-50 hover:shadow-md active:border-amber-600 active:bg-amber-100 active:shadow-md touch-manipulation">
          <div className="flex items-start justify-between gap-2">
            <div className="text-xs font-semibold text-amber-700 uppercase">Currently With Dealers</div>
            <span className="p-2 rounded-lg shrink-0 bg-amber-50 text-amber-600 transition-colors group-hover:bg-amber-500 group-hover:text-white group-active:bg-amber-500 group-active:text-white">
              <Warehouse className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2 text-xl sm:text-2xl font-bold text-amber-700 tabular-nums">
            {currentlyWithDealers}
          </div>
        </div>

        <div
          className="group flex flex-col justify-between h-full min-h-[98px] text-left bg-white p-4 rounded-2xl border border-emerald-200 shadow-xs cursor-default select-none transition-all duration-200 hover:border-emerald-500 hover:bg-emerald-50 hover:shadow-md active:border-emerald-600 active:bg-emerald-100 active:shadow-md touch-manipulation"
          title={`YBC Credit Reversed: ₹${formatInr(totalCreditValue)}`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="text-xs font-semibold text-emerald-700 uppercase">YBC Credit Reversed</div>
            <span className="p-2 rounded-lg shrink-0 bg-emerald-50 text-emerald-600 transition-colors group-hover:bg-emerald-600 group-hover:text-white group-active:bg-emerald-600 group-active:text-white">
              <IndianRupee className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2 text-lg sm:text-xl font-bold text-emerald-700 tabular-nums truncate">
            ₹{formatInr(totalCreditValue)}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-2.5 sm:p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3">
          <div className={FILTER_TAB_GROUP}>
            {(
              [
                { id: "ALL", label: "All Returns" },
                { id: "DEALER", label: "Sub-Dealer / YBC" },
              ] as const
            ).map((tab) => {
              const active = sourceFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setSourceFilter(tab.id);
                    setCurrentPage(1);
                  }}
                  aria-pressed={active}
                  className={`${FILTER_TAB_BUTTON.base} ${
                    active ? FILTER_TAB_BUTTON.active : FILTER_TAB_BUTTON.inactive
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className={SEARCH_BAR_WRAPPER}>
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search Return Note, dealer, VIN, model..."
              className={SEARCH_BAR_INPUT}
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-[13px]">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-3 px-3 text-center w-14 min-w-[52px] whitespace-nowrap">S.No</th>
                <th className="py-3 px-4">Return Note / Date</th>
                <th className="py-3 px-3">Returned From</th>
                <th className="py-3 px-3">Vehicles Returned</th>
                <th className="py-3 px-3 text-center">Units</th>
                <th className="py-3 px-3 text-right">Ledger Credit</th>
                <th className="py-3 px-4">Reason &amp; Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    No vehicle returns registered yet. Click <strong>Record Return</strong> when a
                    sub-dealer returns a vehicle.
                  </td>
                </tr>
              ) : (
                paginated.map((r, idx) => (
                  <tr key={r.returnId} className="hover:bg-blue-50/30 transition-colors">
                    <td className="py-3 px-3 text-center text-slate-500 font-medium tabular-nums whitespace-nowrap">
                      {(safePage - 1) * pageSize + idx + 1}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-mono font-bold text-blue-700">{r.returnNoteNo}</div>
                      {r.dcNumber && (
                        <div className="text-[11px] font-mono font-semibold text-slate-700 mt-0.5">
                          DC: {r.dcNumber}
                        </div>
                      )}
                      <div className="text-[11px] text-slate-500">{r.returnDate}</div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-semibold text-slate-900">
                        {r.fromSubDealerName || r.fromBranchName}
                      </div>
                      <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600 mt-0.5">
                        {r.sourceType === "BRANCH" ? "Own Branch" : "Sub-Dealer / YBC"}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      {r.items.slice(0, 2).map((it) => (
                        <div key={it.vehicleId} className="text-xs">
                          <span className="font-mono font-semibold text-slate-800">
                            {it.chassisNumber}
                          </span>{" "}
                          <span className="text-slate-500">({it.modelName})</span>
                        </div>
                      ))}
                      {r.items.length > 2 && (
                        <div className="text-[11px] font-semibold text-blue-600">
                          +{r.items.length - 2} more unit(s)
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3 text-center font-bold text-slate-900">
                      {r.totalQuantity}
                    </td>
                    <td className="py-3 px-3 text-right font-semibold text-emerald-700 whitespace-nowrap">
                      {r.totalCreditAmount > 0 ? `CR ₹${formatInr(r.totalCreditAmount)}` : "—"}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-800">{r.reason}</div>
                      {r.vehicleDetails && (
                        <div className="text-[11px] text-slate-600 mt-0.5 truncate max-w-[220px]" title={r.vehicleDetails}>
                          {r.vehicleDetails}
                        </div>
                      )}
                      <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 mt-0.5">
                        Back in Inventory ({r.toBranchName})
                      </span>
                    </td>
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
          totalItems={filtered.length}
          itemLabel="returns"
          onPageChange={setCurrentPage}
          onPageSizeChange={(n) => {
            setPageSize(n);
            setCurrentPage(1);
          }}
        />
      </div>

      {isModalOpen && (
        <RecordReturnModal
          isOpen={isModalOpen}
          dealers={subDealers}
          vehicles={vehicles}
          pricingModels={pricingModels}
          isSubmitting={isSubmitting}
          onClose={() => setIsModalOpen(false)}
          onSubmit={recordReturn}
        />
      )}

      </div>

      <ScopedContentLoader
        containerRef={workspaceRef}
        isLoading={isLoading}
        label="Loading returns..."
      />
    </div>
  );
};

