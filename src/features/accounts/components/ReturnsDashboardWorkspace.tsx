"use client";

import React, { useMemo, useState } from "react";
import { RotateCcw, Search } from "lucide-react";
import toast from "react-hot-toast";
import { CircleSegmentLoader } from "@/shared/ui/CircleSegmentLoader";
import { ExportDropdown } from "@/shared/ui/ExportDropdown";
import { PaginationBar } from "@/shared/ui/PaginationBar";
import { BUTTON_VARIANTS } from "@/shared/ui/buttonStyles";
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
  const [sourceFilter, setSourceFilter] = useState<"ALL" | "DEALER" | "BRANCH">("ALL");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return returns.filter((r) => {
      if (sourceFilter === "DEALER" && r.sourceType === "BRANCH") return false;
      if (sourceFilter === "BRANCH" && r.sourceType !== "BRANCH") return false;
      if (!q) return true;
      return (
        r.returnNoteNo.toLowerCase().includes(q) ||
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

  return (
    <div className="relative space-y-4">
      <div className="bg-white px-4 py-3.5 sm:px-5 sm:py-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl lg:text-2xl font-bold text-slate-900 tracking-tight">
            Vehicle Returns Register
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Returned vehicles move back to Tirupattur Inventory (AVAILABLE) and are removed from dealer stock.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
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
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer ${BUTTON_VARIANTS.primary}`}
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" />
            <span>Record Return</span>
          </button>
        </div>
      </div>

      {dbError && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
          Firestore error: {dbError}
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="text-xs font-semibold text-slate-500">Total Returned Units</div>
          <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
            {totalUnitsReturned}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">{returns.length} Return Notes</div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-blue-200 shadow-2xs">
          <div className="text-xs font-semibold text-blue-700">From YBC / Sub-Dealers</div>
          <div className="text-2xl font-bold text-blue-700 mt-1 tabular-nums">
            {dealerUnitsReturned}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Removed from dealer folder</div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-amber-200 shadow-2xs">
          <div className="text-xs font-semibold text-amber-700">Currently With Dealers</div>
          <div className="text-2xl font-bold text-amber-700 mt-1 tabular-nums">
            {currentlyWithDealers}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Eligible for dealer return</div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-emerald-200 shadow-2xs">
          <div className="text-xs font-semibold text-emerald-700">YBC Credit Reversed</div>
          <div className="text-xl font-bold text-emerald-700 mt-1 tabular-nums">
            ₹{formatInr(totalCreditValue)}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Auto-credited to YBC Ledger</div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-3.5 sm:p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200/80">
            {(
              [
                { id: "ALL", label: "All Returns" },
                { id: "DEALER", label: "Sub-Dealer / YBC" },
                { id: "BRANCH", label: "Own Branch" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setSourceFilter(tab.id);
                  setCurrentPage(1);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  sourceFilter === tab.id
                    ? "bg-white text-blue-700 shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search Return Note, dealer, VIN, model..."
              className="w-full h-10 pl-9 pr-3 bg-white border border-slate-300 rounded-xl text-sm"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-[13px]">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-600 border-b border-slate-200">
              <tr>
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
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    No vehicle returns registered yet. Click <strong>Record Return</strong> when a
                    sub-dealer or branch returns a vehicle.
                  </td>
                </tr>
              ) : (
                paginated.map((r) => (
                  <tr key={r.returnId} className="hover:bg-blue-50/30 transition-colors">
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-mono font-bold text-blue-700">{r.returnNoteNo}</div>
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

      {isLoading && (
        <div className="absolute inset-0 z-50 bg-white/40">
          <CircleSegmentLoader fillContainer label="Loading returns..." />
        </div>
      )}
    </div>
  );
};

