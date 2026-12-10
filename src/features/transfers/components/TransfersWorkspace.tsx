"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRightLeft,
  CircleDollarSign,
  CheckCircle2,
  Clock3,
  FileSpreadsheet,
  FileText,
  Layers3,
  Plus,
  Send,
  Truck,
} from "lucide-react";
import toast from "react-hot-toast";
import { getInwardReceivingBranches } from "@/core/config";
import { BUTTON_VARIANTS } from "@/shared/ui/buttonStyles";
import { ExportDropdown } from "@/shared/ui/ExportDropdown";
import { PaginationBar } from "@/shared/ui/PaginationBar";
import { formatInr } from "@/shared/utils/currency";
import { VehicleRecord } from "@/types/inventory";
import {
  downloadTransferChallanExcel,
  downloadTransferChallanPdf,
  downloadTransfersRegisterExcel,
  downloadTransfersRegisterPdf,
} from "../transfers.export";
import { SprintTransferRecord } from "../transfers.schema";
import { getTransferTypeLabel, useTransferFilters } from "../useTransferFilters";
import { useTransfers } from "../useTransfers";
import { BulkTransferForm } from "./BulkTransferForm";
import { TransferFilterBar } from "./TransferFilterBar";

interface TransfersWorkspaceProps {
  selectedBranch: string;
  vehicles: VehicleRecord[];
  onRefresh: () => void;
  preSelectedVehicle?: VehicleRecord | null;
  onClearPreSelected?: () => void;
}

function formatShortModelLabel(name: string): string {
  return name.replace(/^YAMAHA(?:\s*[-–—]\s*|\s+)/i, "").trim() || name;
}

export const TransfersWorkspace: React.FC<TransfersWorkspaceProps> = ({
  selectedBranch,
  vehicles,
  onRefresh,
  preSelectedVehicle,
  onClearPreSelected,
}) => {
  const {
    rawTransfers,
    allTransfersCount,
    pricingModels,
    subDealers,
    isSavingDealer,
    stats,
    isLoading,
    isSubmitting,
    dbError,
    activeChallan,
    setActiveChallan,
    createDealer,
    dispatchBatch,
  } = useTransfers(selectedBranch, onRefresh);

  const {
    filteredTransfers,
    destinationOptions,
    counts,
    searchQuery,
    setSearchQuery,
    searchFields,
    setSearchFields,
    typeFilter,
    setTypeFilter,
    destinationFilter,
    setDestinationFilter,
    dateFilter,
    setDateFilter,
    dateFrom,
    setDateFrom,
    dateTo,
    setDateTo,
    isFiltered,
    resetFilters,
  } = useTransferFilters(rawTransfers);

  const [isCreating, setIsCreating] = useState(Boolean(preSelectedVehicle));
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  useEffect(() => {
    setCurrentPage(1);
  }, [
    searchQuery,
    searchFields,
    typeFilter,
    destinationFilter,
    dateFilter,
    dateFrom,
    dateTo,
    selectedBranch,
  ]);

  const totalItems = filteredTransfers.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const paginated = filteredTransfers.slice((safePage - 1) * pageSize, safePage * pageSize);

  const defaultSourceBranchId = getInwardReceivingBranches()[0]?.branchId || "BR001";
  const sourceBranchId =
    selectedBranch && selectedBranch !== "ALL" ? selectedBranch : defaultSourceBranchId;
  const readyForDispatchUnits = vehicles.filter(
    (v) => v.branchId === sourceBranchId && v.status === "AVAILABLE"
  ).length;

  const showDateCol = searchFields.includes("DATE");
  const showChassisCol = searchFields.includes("CHASSIS_NO");
  const showEngineCol = searchFields.includes("ENGINE_NO");
  const showModelCol = searchFields.includes("MODEL_CODE");
  const totalCols =
    7 +
    (showDateCol ? 1 : 0) +
    (showChassisCol ? 1 : 0) +
    (showEngineCol ? 1 : 0) +
    (showModelCol ? 1 : 0);

  const renderDest = (t: SprintTransferRecord) =>
    t.transferType === "BRANCH_TO_BRANCH"
      ? `${t.toBranchName || "Branch"}${t.isRemoteTarget ? " (Remote DB)" : ""}`
      : t.toSubDealerName || "Dealer";

  if (activeChallan) {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setActiveChallan(null)}
              className={`flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-xl ${BUTTON_VARIANTS.secondary}`}
            >
              <ArrowLeft className="w-4 h-4 text-blue-600" />
              <span>Back to Transfers</span>
            </button>
            <span className="text-sm font-bold font-mono bg-blue-50 text-blue-800 border border-blue-200 px-2.5 py-1 rounded-lg">
              {activeChallan.challanNumber}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                downloadTransferChallanExcel(activeChallan);
                toast.success(`Downloaded ${activeChallan.challanNumber}.xlsx`);
              }}
              className={`flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-xl ${BUTTON_VARIANTS.secondary}`}
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
              <span>Export Excel (.xlsx)</span>
            </button>
            <button
              type="button"
              onClick={() =>
                void downloadTransferChallanPdf(activeChallan).then(() =>
                  toast.success(`Downloaded ${activeChallan.challanNumber}.pdf`)
                )
              }
              className={`flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-xl ${BUTTON_VARIANTS.primary}`}
            >
              <FileText className="w-4 h-4" />
              <span>Download Challan PDF</span>
            </button>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs bg-slate-50 p-4 rounded-xl border border-slate-200">
            <div><span className="text-slate-500 block">Route</span><strong className="text-slate-900">{activeChallan.fromBranchName} &rarr; {renderDest(activeChallan)}</strong></div>
            <div><span className="text-slate-500 block">Dispatch Date</span><strong className="text-slate-900">{activeChallan.dispatchDate}</strong></div>
            <div><span className="text-slate-500 block">Status</span><strong className="text-blue-700">{activeChallan.status}</strong></div>
            <div><span className="text-slate-500 block">Total Wholesale</span><strong className="font-mono text-slate-900">₹{formatInr(activeChallan.wholesaleTotalAmount)}</strong></div>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs min-w-[650px]">
              <thead className="bg-slate-50 text-[10px] font-bold uppercase text-slate-500">
                <tr>
                  <th className="py-2.5 px-3">#</th>
                  <th className="py-2.5 px-3">Chassis No (VIN)</th>
                  <th className="py-2.5 px-3">Engine No</th>
                  <th className="py-2.5 px-3">Model</th>
                  <th className="py-2.5 px-3">Color</th>
                  <th className="py-2.5 px-3 text-right">Wholesale Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeChallan.items.map((it, idx) => (
                  <tr key={it.itemId}>
                    <td className="py-2 px-3 text-slate-400">{idx + 1}</td>
                    <td className="py-2 px-3 font-mono font-bold text-blue-900">{it.chassisNumber}</td>
                    <td className="py-2 px-3 font-mono">{it.engineNumber}</td>
                    <td className="py-2 px-3 font-semibold">{it.modelName} ({it.modelCode})</td>
                    <td className="py-2 px-3">{it.colorName}</td>
                    <td className="py-2 px-3 text-right font-mono font-bold">₹{formatInr(it.wholesaleRate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3 bg-white px-4 py-3 sm:px-5 sm:py-3.5 rounded-2xl border border-slate-200 shadow-xs">
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
          Stock Transfers &amp; Batch Dispatch
        </h1>

        <div className="flex flex-wrap items-center gap-2">
          <ExportDropdown
            disabled={filteredTransfers.length === 0}
            onExportExcel={() => {
              downloadTransfersRegisterExcel(filteredTransfers);
              toast.success("Downloaded Stock Transfers Excel (.xlsx)");
            }}
            onExportPdf={() =>
              downloadTransfersRegisterPdf(filteredTransfers, selectedBranch).then(() =>
                toast.success("Downloaded Stock Transfers PDF")
              )
            }
          />
          <button
            type="button"
            onClick={() => setIsCreating((p) => !p)}
            className={`flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-medium rounded-xl cursor-pointer ${BUTTON_VARIANTS.primary}`}
          >
            {isCreating ? (
              <ArrowLeft className="w-4 h-4" />
            ) : (
              <Plus className="w-4 h-4" />
            )}
            <span>{isCreating ? "View Register" : "New Batch Transfer"}</span>
          </button>
        </div>
      </div>

      {dbError && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
          Firestore error: {dbError}
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="group bg-white p-4 rounded-2xl border border-slate-200 cursor-pointer transition-all duration-200 hover:border-slate-400 hover:bg-slate-50 hover:shadow-md">
          <div className="flex items-start justify-between gap-2">
            <div className="text-[11px] font-semibold text-slate-500 uppercase">Total Challans</div>
            <span className="p-2 rounded-lg bg-slate-100 text-slate-500 transition-colors group-hover:bg-slate-700 group-hover:text-white">
              <Layers3 className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{stats.totalChallans}</div>
        </div>
        <div className="group bg-white p-4 rounded-2xl border border-indigo-200 cursor-pointer transition-all duration-200 hover:border-indigo-500 hover:bg-indigo-50 hover:shadow-md">
          <div className="flex items-start justify-between gap-2">
            <div className="text-[11px] font-semibold text-indigo-700 uppercase">Ready for Dispatch</div>
            <span className="p-2 rounded-lg bg-indigo-50 text-indigo-600 transition-colors group-hover:bg-indigo-600 group-hover:text-white">
              <Send className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-bold text-indigo-700 mt-1 tabular-nums">
            {readyForDispatchUnits} units
          </div>
        </div>
        <div className="group bg-white p-4 rounded-2xl border border-amber-200 cursor-pointer transition-all duration-200 hover:border-amber-500 hover:bg-amber-50 hover:shadow-md">
          <div className="flex items-start justify-between gap-2">
            <div className="text-[11px] font-semibold text-amber-700 uppercase">In Transit</div>
            <span className="p-2 rounded-lg bg-amber-50 text-amber-600 transition-colors group-hover:bg-amber-500 group-hover:text-white">
              <Clock3 className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-bold text-amber-700 mt-1 tabular-nums">
            {stats.lockedUnits} units
          </div>
        </div>
        <div className="group bg-white p-4 rounded-2xl border border-emerald-200 cursor-pointer transition-all duration-200 hover:border-emerald-500 hover:bg-emerald-50 hover:shadow-md">
          <div className="flex items-start justify-between gap-2">
            <div className="text-[11px] font-semibold text-emerald-700 uppercase">Completed</div>
            <span className="p-2 rounded-lg bg-emerald-50 text-emerald-600 transition-colors group-hover:bg-emerald-600 group-hover:text-white">
              <CheckCircle2 className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-bold text-emerald-700 mt-1 tabular-nums">{stats.completedCount}</div>
        </div>
        <div
          className="group bg-white p-4 rounded-2xl border border-blue-200 cursor-pointer transition-all duration-200 hover:border-blue-500 hover:bg-blue-50 hover:shadow-md"
          title={`Total Transfer Amount: ₹${formatInr(stats.totalTransferValue)}`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="text-[11px] font-semibold text-blue-700 uppercase">Transfer Amount</div>
            <span className="p-2 rounded-lg bg-blue-50 text-blue-600 transition-colors group-hover:bg-blue-600 group-hover:text-white">
              <CircleDollarSign className="w-4 h-4" />
            </span>
          </div>
          <div className="text-lg sm:text-xl font-bold text-blue-700 mt-1 tabular-nums truncate">
            ₹{formatInr(stats.totalTransferValue)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 font-mono truncate">
            In-Transit: ₹{formatInr(stats.inTransitValue)}
          </div>
        </div>
      </div>

      {isCreating && (
        <BulkTransferForm
          selectedBranch={selectedBranch}
          vehicles={vehicles}
          pricingModels={pricingModels}
          subDealers={subDealers}
          isSavingDealer={isSavingDealer}
          preSelectedVehicle={preSelectedVehicle}
          isSubmitting={isSubmitting}
          onCreateDealer={createDealer}
          onCancel={() => {
            setIsCreating(false);
            onClearPreSelected?.();
          }}
          onDispatch={async (input) => {
            const created = await dispatchBatch(input);
            if (created) {
              setActiveChallan(created);
              return true;
            }
            return false;
          }}
        />
      )}

      <div className="bg-white rounded-3xl border border-slate-200 shadow-xs">
        <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between gap-3 rounded-t-3xl">
          <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <ArrowRightLeft className="w-4 h-4 text-blue-600" />
            <span>Transfer Register ({filteredTransfers.length})</span>
          </h3>
        </div>

        <TransferFilterBar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          searchFields={searchFields}
          onSearchFieldsChange={setSearchFields}
          typeFilter={typeFilter}
          onTypeChange={setTypeFilter}
          destinationFilter={destinationFilter}
          onDestinationChange={setDestinationFilter}
          destinationOptions={destinationOptions}
          dateFilter={dateFilter}
          onDateFilterChange={setDateFilter}
          dateFrom={dateFrom}
          onDateFromChange={setDateFrom}
          dateTo={dateTo}
          onDateToChange={setDateTo}
          counts={counts}
          matchingCount={filteredTransfers.length}
          isFiltered={isFiltered}
          onReset={resetFilters}
        />

        <div className="overflow-x-auto">
          <table
            className={`w-full text-left text-sm ${
              totalCols > 8 ? "min-w-[1120px]" : "min-w-[820px]"
            }`}
          >
            <thead className="bg-slate-50 text-xs font-semibold text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Challan No</th>
                {showDateCol && <th className="py-3 px-3 whitespace-nowrap">Date</th>}
                <th className="py-3 px-3">Type</th>
                <th className="py-3 px-4">Route (From &rarr; To)</th>
                {showChassisCol && (
                  <th className="py-3 px-3 whitespace-nowrap">Chassis No (VIN)</th>
                )}
                {showEngineCol && (
                  <th className="py-3 px-3 whitespace-nowrap">Engine No</th>
                )}
                {showModelCol && (
                  <th className="py-3 px-3 whitespace-nowrap">Model / Code</th>
                )}
                <th className="py-3 px-3 text-center">Units</th>
                <th className="py-3 px-3 text-right">Value</th>
                <th className="py-3 px-3 text-center">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={totalCols} className="py-8 text-center text-slate-400">
                    Loading live transfers from Firestore...
                  </td>
                </tr>
              ) : paginated.length === 0 ? (
                <tr>
                  <td colSpan={totalCols} className="py-8 text-center text-slate-400 space-y-2">
                    <div>
                      {allTransfersCount === 0 ? (
                        <>
                          No transfers recorded yet. Click <strong>New Batch Transfer</strong> to dispatch stock.
                        </>
                      ) : (
                        "No transfers match the active filters."
                      )}
                    </div>
                    {isFiltered && (
                      <button
                        type="button"
                        onClick={resetFilters}
                        className="text-xs font-semibold text-blue-600 hover:text-blue-800 cursor-pointer"
                      >
                        Reset Filters
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                paginated.map((t) => {
                  const firstItem = t.items[0];
                  const uniqueChassis = Array.from(
                    new Set(t.items.map((it) => it.chassisNumber).filter(Boolean))
                  );
                  const uniqueEngines = Array.from(
                    new Set(t.items.map((it) => it.engineNumber).filter(Boolean))
                  );
                  const uniqueModels = Array.from(
                    new Map(
                      t.items.map((it) => [
                        `${it.modelCode}|${it.modelName}`,
                        { name: formatShortModelLabel(it.modelName), code: it.modelCode },
                      ])
                    ).values()
                  );
                  const primaryModel = uniqueModels[0];

                  return (
                    <tr key={t.transferId} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono font-bold text-blue-700 whitespace-nowrap">
                        {t.challanNumber}
                      </td>
                      {showDateCol && (
                        <td className="py-3 px-3 text-xs font-mono text-slate-600 whitespace-nowrap tabular-nums">
                          {t.dispatchDate}
                        </td>
                      )}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                            t.isRemoteTarget
                              ? "bg-purple-50 text-purple-700 border border-purple-200"
                              : t.transferType === "BRANCH_TO_BRANCH"
                              ? "bg-blue-50 text-blue-700 border border-blue-200"
                              : "bg-slate-100 text-slate-700 border border-slate-200"
                          }`}
                        >
                          {getTransferTypeLabel(t)}
                        </span>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-semibold text-slate-900">
                          {t.fromBranchName} &rarr; {renderDest(t)}
                        </div>
                      </td>
                      {showChassisCol && (
                        <td
                          className="py-3 px-3 font-mono text-xs font-bold text-blue-900 whitespace-nowrap"
                          title={uniqueChassis.join(", ")}
                        >
                          {firstItem?.chassisNumber || "—"}
                        </td>
                      )}
                      {showEngineCol && (
                        <td
                          className="py-3 px-3 font-mono text-xs font-medium text-slate-800 whitespace-nowrap"
                          title={uniqueEngines.join(", ")}
                        >
                          {firstItem?.engineNumber || "—"}
                        </td>
                      )}
                      {showModelCol && (
                        <td
                          className="py-3 px-3 text-xs"
                          title={uniqueModels.map((m) => `${m.name} (${m.code})`).join(", ")}
                        >
                          {primaryModel ? (
                            <div>
                              <div className="font-semibold text-slate-900">{primaryModel.name}</div>
                              <div className="text-[11px] font-mono text-slate-500">
                                {primaryModel.code}
                              </div>
                            </div>
                          ) : (
                            "—"
                          )}
                        </td>
                      )}
                    <td className="py-3 px-3 text-center font-bold tabular-nums">{t.totalQuantity}</td>
                    <td className="py-3 px-3 text-right font-mono font-semibold">
                      ₹{formatInr(t.wholesaleTotalAmount)}
                    </td>
                    <td className="py-3 px-3 text-center">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          t.status === "IN_TRANSIT"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-emerald-100 text-emerald-800"
                        }`}
                      >
                        {t.status === "IN_TRANSIT" ? (
                          <Truck className="w-3 h-3" />
                        ) : (
                          <CheckCircle2 className="w-3 h-3" />
                        )}
                        {t.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setActiveChallan(t)}
                          className="px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold rounded-lg cursor-pointer"
                        >
                          Challan
                        </button>
                      </div>
                    </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <PaginationBar
          currentPage={safePage}
          totalPages={totalPages}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setCurrentPage(1);
          }}
        />
      </div>
    </div>
  );
};

