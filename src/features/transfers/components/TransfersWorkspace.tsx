"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRightLeft,
  CheckCircle2,
  Clock3,
  IndianRupee,
  Layers3,
  Plus,
  Send,
  Truck,
} from "lucide-react";
import toast from "react-hot-toast";
import { getInwardReceivingBranches } from "@/core/config";
import { BUTTON_VARIANTS } from "@/shared/ui/buttonStyles";
import { ExportDropdown } from "@/shared/ui/ExportDropdown";
import { DASHBOARD_PAGE_ICONS, PageHeading } from "@/shared/ui/PageHeading";
import { PaginationBar } from "@/shared/ui/PaginationBar";
import { ScopedContentLoader } from "@/shared/ui/ScopedContentLoader";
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
import { filterTransferReadyVehicles } from "../transfers.service";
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
  const workspaceRef = useRef<HTMLDivElement>(null);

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
    statusFilter,
    setStatusFilter,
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
    modelOptions,
    selectedModels,
    setSelectedModels,
    seriesOptions,
    selectedSeries,
    setSelectedSeries,
  } = useTransferFilters(rawTransfers, pricingModels);

  const [isCreating, setIsCreating] = useState(Boolean(preSelectedVehicle));
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const [activeCard, setActiveCard] = useState<
    "ALL" | "READY" | "IN_TRANSIT" | "COMPLETED"
  >("ALL");

  useEffect(() => {
    setCurrentPage(1);
  }, [
    searchQuery,
    searchFields,
    selectedModels,
    selectedSeries,
    typeFilter,
    destinationFilter,
    dateFilter,
    dateFrom,
    dateTo,
    selectedBranch,
    statusFilter,
  ]);

  const cardFilteredTransfers = filteredTransfers;
  const cardTotalPages = Math.max(1, Math.ceil(cardFilteredTransfers.length / pageSize));
  const totalItems = cardFilteredTransfers.length;
  const totalPages = cardTotalPages;
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const paginated = cardFilteredTransfers.slice((safePage - 1) * pageSize, safePage * pageSize);

  const applyCardFilter = (
    card: "ALL" | "READY" | "IN_TRANSIT" | "COMPLETED"
  ) => {
    setSearchQuery("");
    setSearchFields([]);
    setSelectedModels([]);
    setSelectedSeries([]);
    setDestinationFilter("ALL");
    setDateFilter("ALL");
    setDateFrom("");
    setDateTo("");
    setTypeFilter("ALL");
    setCurrentPage(1);
    setActiveCard(card);

    if (card === "IN_TRANSIT" || card === "COMPLETED") {
      setStatusFilter(card);
    } else if (card === "READY") {
      setStatusFilter("COMPLETED");
    } else {
      setStatusFilter("ALL");
    }
  };

  const defaultSourceBranchId = getInwardReceivingBranches()[0]?.branchId || "BR001";
  const sourceBranchId =
    selectedBranch && selectedBranch !== "ALL" ? selectedBranch : defaultSourceBranchId;
  const totalAvailableAtSource = vehicles.filter(
    (v) => v.branchId === sourceBranchId && v.status === "AVAILABLE"
  ).length;
  const readyForDispatchUnits = filterTransferReadyVehicles(
    vehicles,
    sourceBranchId,
    pricingModels
  ).length;
  const pricePendingUnits = Math.max(0, totalAvailableAtSource - readyForDispatchUnits);

  const showDateCol = searchFields.includes("DATE");
  const showChassisCol = searchFields.includes("CHASSIS_NO");
  const showEngineCol = searchFields.includes("ENGINE_NO");
  const showModelCol =
    searchFields.includes("MODEL_CODE") ||
    selectedModels.length > 0 ||
    selectedSeries.length > 0;
  const totalCols =
    7 +
    (showDateCol ? 1 : 0) +
    (showChassisCol ? 1 : 0) +
    (showEngineCol ? 1 : 0) +
    (showModelCol ? 1 : 0);
  const mobileGridColumns = [
    "170px",
    ...(showDateCol ? ["120px"] : []),
    ...(showChassisCol ? ["180px"] : []),
    ...(showEngineCol ? ["180px"] : []),
    ...(showModelCol ? ["300px"] : []),
    "180px",
    "260px",
    "90px",
    "130px",
    "120px",
    "100px",
  ].join(" ");
  const mobileTableMinWidth = [
    170,
    ...(showDateCol ? [120] : []),
    ...(showChassisCol ? [180] : []),
    ...(showEngineCol ? [180] : []),
    ...(showModelCol ? [300] : []),
    180,
    260,
    90,
    130,
    120,
    100,
  ].reduce((total, width) => total + width, 0);

  const renderDest = (t: SprintTransferRecord) =>
    t.transferType === "BRANCH_TO_BRANCH"
      ? `${t.toBranchName || "Branch"}${t.isRemoteTarget ? " (Remote DB)" : ""}`
      : t.toSubDealerName || "Dealer";

  if (activeChallan) {
    return (
      <div className="space-y-4 font-sans">
        <div className="flex flex-nowrap items-center justify-between gap-2 bg-white p-2 sm:p-4 rounded-2xl border border-slate-200 shadow-xs">
          <span className="whitespace-nowrap text-[10px] sm:text-sm font-bold font-mono bg-blue-50 text-blue-800 border border-blue-200 px-1.5 sm:px-2.5 py-1 rounded-lg">
            {activeChallan.challanNumber}
          </span>
          <div className="challan-detail-actions ml-auto flex shrink-0 items-center justify-end gap-1 sm:gap-2">
            <ExportDropdown
              label="Report"
              excelLabel="Excel (.xlsx)"
              pdfLabel="Download Challan PDF"
              onExportExcel={() => {
                downloadTransferChallanExcel(activeChallan);
                toast.success(`Downloaded ${activeChallan.challanNumber}.xlsx`);
              }}
              onExportPdf={() =>
                void downloadTransferChallanPdf(activeChallan).then(() =>
                  toast.success(`Downloaded ${activeChallan.challanNumber}.pdf`)
                )
              }
            />
            <button
              type="button"
              onClick={() => setActiveChallan(null)}
              aria-label="Back to Transfers"
              className={`flex shrink-0 items-center gap-1 px-2 py-1.5 text-xs font-medium rounded-xl whitespace-nowrap sm:gap-1.5 sm:px-3.5 sm:py-2 sm:text-sm ${BUTTON_VARIANTS.primary}`}
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="sm:hidden">Back</span>
              <span className="hidden sm:inline">Back to Transfers</span>
            </button>
          </div>
        </div>

        <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200 space-y-3.5 sm:space-y-4">
          <div className="grid grid-cols-1 gap-2 text-xs bg-slate-50 p-3 sm:grid-cols-2 xl:grid-cols-4 sm:gap-x-4 sm:gap-y-3 sm:p-4 rounded-xl border border-slate-200">
            <div className="min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2"><span className="text-slate-500 block mb-0.5">Route</span><strong className="block text-slate-900 leading-5">{activeChallan.fromBranchName} &rarr; {renderDest(activeChallan)}</strong></div>
            <div className="min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2"><span className="text-slate-500 block mb-0.5">Dispatch Date</span><strong className="block text-slate-900 leading-5">{activeChallan.dispatchDate}</strong></div>
            <div className="min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2"><span className="text-slate-500 block mb-0.5">Status</span><strong className="block text-blue-700 leading-5">{activeChallan.status}</strong></div>
            <div className="min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2"><span className="text-slate-500 block mb-0.5">Total Wholesale</span><strong className="block font-mono text-slate-900 leading-5">₹{formatInr(activeChallan.wholesaleTotalAmount)}</strong></div>
          </div>

          <div className="ipad-horizontal-table overflow-x-auto no-scrollbar border border-slate-200 rounded-xl">
            <table className="ipad-challan-detail-table w-full table-fixed text-left text-xs min-w-[650px]">
              <thead className="bg-slate-50 text-[9.5px] md:text-[10px] font-bold uppercase text-slate-500">
                <tr>
                  <th className="ipad-challan-index-col w-14 py-2.5 px-3 text-center whitespace-nowrap">S.No</th>
                  <th className="ipad-challan-vin-col w-[24%] py-2.5 px-3 whitespace-nowrap">Chassis No (VIN)</th>
                  <th className="ipad-challan-engine-col w-[18%] py-2.5 px-3 whitespace-nowrap">Engine No</th>
                  <th className="ipad-challan-model-col w-[30%] py-2.5 px-3">Model</th>
                  <th className="ipad-challan-color-col hidden md:table-cell w-[12%] py-2.5 px-3 whitespace-nowrap">Color</th>
                  <th className="ipad-challan-rate-col hidden md:table-cell w-[16%] py-2.5 px-3 text-right">Wholesale Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeChallan.items.map((it, idx) => (
                  <tr key={it.itemId}>
                    <td className="ipad-challan-index-col py-2.5 px-3 text-center text-slate-400">{idx + 1}</td>
                    <td className="ipad-challan-vin-col py-2.5 px-3 font-mono text-[11px] md:text-xs font-bold text-blue-900 whitespace-nowrap align-middle">{it.chassisNumber}</td>
                    <td className="ipad-challan-engine-col py-2.5 px-3 font-mono text-[11px] md:text-xs whitespace-nowrap align-middle">{it.engineNumber}</td>
                    <td className="ipad-challan-model-col py-2.5 px-3 text-[11px] md:text-xs font-semibold leading-4 align-middle whitespace-nowrap">{it.modelName} ({it.modelCode})</td>
                    <td className="ipad-challan-color-col hidden md:table-cell py-2.5 px-3 align-middle">{it.colorName}</td>
                    <td className="ipad-challan-rate-col hidden md:table-cell py-2.5 px-3 text-right font-mono font-bold align-middle">₹{formatInr(it.wholesaleRate)}</td>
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
    <div ref={workspaceRef} className="relative space-y-4 font-sans" aria-busy={isLoading}>
      <div
        className={
          isLoading
            ? "transfer-loading-content space-y-4 pointer-events-none select-none"
            : "space-y-4"
        }
      >
      <div className="ipad-transfer-header dashboard-page-header flex min-h-[72px] flex-col items-start gap-3 bg-white px-4 py-3 sm:px-5 sm:py-3.5 rounded-2xl border border-slate-200 shadow-xs lg:flex-row lg:items-center lg:justify-between">
        <PageHeading
          icon={DASHBOARD_PAGE_ICONS.transfers}
          className="shrink-0"
          headingClassName="whitespace-nowrap text-base sm:text-xl lg:text-2xl font-bold text-slate-900 tracking-tight leading-tight"
        >
          Stock Transfers &amp; Batch Dispatch
        </PageHeading>

        <div data-dashboard-actions className="flex w-full shrink-0 flex-wrap items-center justify-start lg:justify-end gap-2 lg:w-auto">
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
            className={`flex shrink-0 whitespace-nowrap items-center gap-1.5 px-2.5 sm:px-4 py-2 text-xs sm:text-sm font-medium rounded-xl cursor-pointer ${BUTTON_VARIANTS.primary}`}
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

      {!isCreating && (
      <div className="dashboard-kpi-grid ipad-transfer-kpi-grid grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
        <button type="button" onClick={() => applyCardFilter("ALL")} aria-pressed={activeCard === "ALL"} className={`group min-h-[98px] flex flex-col justify-between text-left bg-white p-4 rounded-2xl border cursor-pointer transition-all duration-200 hover:border-slate-400 hover:bg-slate-50 hover:shadow-md active:border-slate-500 active:bg-slate-100 active:shadow-md touch-manipulation ${activeCard === "ALL" ? "border-slate-500 ring-2 ring-slate-500/10" : "border-slate-200"}`}>
          <div className="flex items-start justify-between gap-2">
            <div className="text-xs font-semibold text-slate-500 uppercase">Total Challans</div>
            <span className="p-2 rounded-lg bg-slate-100 text-slate-500 transition-colors group-hover:bg-slate-700 group-hover:text-white group-active:bg-slate-700 group-active:text-white">
              <Layers3 className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2 tabular-nums">{stats.totalChallans}</div>
        </button>
        <button type="button" onClick={() => applyCardFilter("READY")} aria-pressed={activeCard === "READY"} className={`group min-h-[98px] flex flex-col justify-between text-left bg-white p-4 rounded-2xl border cursor-pointer transition-all duration-200 hover:border-indigo-500 hover:bg-indigo-50 hover:shadow-md active:border-indigo-600 active:bg-indigo-100 active:shadow-md touch-manipulation ${activeCard === "READY" ? "border-indigo-500 ring-2 ring-indigo-500/15" : "border-indigo-200"}`}>
          <div className="flex items-start justify-between gap-2">
            <div className="text-xs font-semibold text-indigo-700 uppercase">Ready for Dispatch</div>
            <span className="p-2 rounded-lg bg-indigo-50 text-indigo-600 transition-colors group-hover:bg-indigo-600 group-hover:text-white group-active:bg-indigo-600 group-active:text-white">
              <Send className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-bold text-indigo-700 mt-2 tabular-nums">
            {readyForDispatchUnits} units
          </div>
          {pricePendingUnits > 0 && (
            <div className="text-[11px] font-medium text-amber-600 mt-0.5 tabular-nums">
              {pricePendingUnits} awaiting pricing
            </div>
          )}
        </button>
        <button type="button" onClick={() => applyCardFilter("IN_TRANSIT")} aria-pressed={activeCard === "IN_TRANSIT"} className={`group min-h-[98px] flex flex-col justify-between text-left bg-white p-4 rounded-2xl border cursor-pointer transition-all duration-200 hover:border-amber-500 hover:bg-amber-50 hover:shadow-md active:border-amber-600 active:bg-amber-100 active:shadow-md touch-manipulation ${activeCard === "IN_TRANSIT" ? "border-amber-500 ring-2 ring-amber-500/15" : "border-amber-200"}`}>
          <div className="flex items-start justify-between gap-2">
            <div className="text-xs font-semibold text-amber-700 uppercase">In Transit</div>
            <span className="p-2 rounded-lg bg-amber-50 text-amber-600 transition-colors group-hover:bg-amber-500 group-hover:text-white group-active:bg-amber-500 group-active:text-white">
              <Clock3 className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-bold text-amber-700 mt-2 tabular-nums">
            {stats.lockedUnits} units
          </div>
        </button>
        <button type="button" onClick={() => applyCardFilter("COMPLETED")} aria-pressed={activeCard === "COMPLETED"} className={`group min-h-[98px] flex flex-col justify-between text-left bg-white p-4 rounded-2xl border cursor-pointer transition-all duration-200 hover:border-emerald-500 hover:bg-emerald-50 hover:shadow-md active:border-emerald-600 active:bg-emerald-100 active:shadow-md touch-manipulation ${activeCard === "COMPLETED" ? "border-emerald-500 ring-2 ring-emerald-500/15" : "border-emerald-200"}`}>
          <div className="flex items-start justify-between gap-2">
            <div className="text-xs font-semibold text-emerald-700 uppercase">Completed</div>
            <span className="p-2 rounded-lg bg-emerald-50 text-emerald-600 transition-colors group-hover:bg-emerald-600 group-hover:text-white group-active:bg-emerald-600 group-active:text-white">
              <CheckCircle2 className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-bold text-emerald-700 mt-2 tabular-nums">{stats.completedCount}</div>
        </button>
        <div
          className="ipad-transfer-amount-card group min-h-[98px] flex flex-col justify-between text-left bg-white p-4 rounded-2xl border border-blue-200 cursor-default select-none transition-all duration-200 hover:border-blue-500 hover:bg-blue-50 hover:shadow-md"
          title={`Total Transfer Amount: ₹${formatInr(stats.totalTransferValue)}`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="text-xs font-semibold text-blue-700 uppercase">Transfer Amount</div>
            <span className="ipad-transfer-amount-icon p-2 rounded-lg bg-blue-50 text-blue-600 transition-colors group-hover:bg-blue-600 group-hover:text-white">
              <IndianRupee className="w-4 h-4" />
            </span>
          </div>
          <div className="text-lg sm:text-xl font-bold text-blue-700 mt-2 tabular-nums truncate">
            ₹{formatInr(stats.totalTransferValue)}
          </div>
        </div>
      </div>
      )}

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
        <div className="px-4 py-3.5 sm:px-5 border-b border-slate-100 flex items-center justify-between gap-3 rounded-t-3xl">
          <h3 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
            <ArrowRightLeft className="w-4 h-4 text-blue-600" />
            <span>Transfer Register ({filteredTransfers.length})</span>
          </h3>
        </div>

        <TransferFilterBar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          searchFields={searchFields}
          onSearchFieldsChange={setSearchFields}
          modelOptions={modelOptions}
          selectedModels={selectedModels}
          onModelsChange={setSelectedModels}
          seriesOptions={seriesOptions}
          selectedSeries={selectedSeries}
          onSeriesChange={setSelectedSeries}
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

        <div className="hidden md:block ipad-horizontal-table overflow-x-auto">
          <table
            className={`ipad-transfer-register-table w-full text-left text-sm ${
              totalCols > 8 ? "min-w-[1120px]" : "min-w-[820px]"
            }`}
          >
            <thead className="bg-slate-50/90 text-xs font-semibold text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Challan No</th>
                {showDateCol && <th className="py-3 px-3 whitespace-nowrap">Date</th>}
                <th className="ipad-transfer-type-column py-3 px-3">Type</th>
                <th className="py-3 px-4">Route (From &rarr; To)</th>
                {showChassisCol && (
                  <th className="py-3 px-3 whitespace-nowrap">Chassis No (VIN)</th>
                )}
                {showEngineCol && (
                  <th className="py-3 px-3 whitespace-nowrap">Engine No</th>
                )}
                {showModelCol && (
                  <th className="ipad-transfer-model-column py-3 px-3 whitespace-nowrap">Model / Code</th>
                )}
                <th className="py-3 px-3 text-center">Units</th>
                <th className="py-3 px-3 text-right">Value</th>
                <th className="py-3 px-3 text-center">Status</th>
                <th className="sticky right-0 z-10 bg-slate-50/90 py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginated.length === 0 ? (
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
                    <tr key={t.transferId} className="hover:bg-blue-50/40 even:bg-slate-50/20 transition-colors">
                      <td className="py-3 px-4 font-mono font-bold text-blue-700 whitespace-nowrap">
                        {t.challanNumber}
                      </td>
                      {showDateCol && (
                        <td className="py-3 px-3 text-xs font-mono text-slate-600 whitespace-nowrap tabular-nums">
                          {t.dispatchDate}
                        </td>
                      )}
                      <td className="ipad-transfer-type-column py-3 px-3 whitespace-nowrap">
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
                          className="ipad-transfer-model-column py-3 px-3 text-xs whitespace-nowrap"
                          title={uniqueModels.map((m) => `${m.name} (${m.code})`).join(", ")}
                        >
                          {primaryModel ? (
                            <div className="flex items-baseline gap-1.5 whitespace-nowrap">
                              <span className="font-semibold text-slate-900">
                                {primaryModel.name}
                              </span>
                              <span className="text-[11px] font-mono text-slate-500">
                                ({primaryModel.code})
                              </span>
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
                    <td className="sticky right-0 z-10 bg-white py-3 px-4 text-right">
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

        <div className="md:hidden overflow-x-auto no-scrollbar bg-white">
          <div style={{ minWidth: `${mobileTableMinWidth}px` }}>
            <div
              className="grid h-[44px] items-stretch border-b border-slate-200 bg-slate-50/90 text-[12px] font-semibold text-slate-600"
              style={{ gridTemplateColumns: mobileGridColumns }}
            >
              <div className="flex h-full items-center border-r border-slate-200 px-4">Challan No</div>
              {showDateCol && (
                <div className="flex h-full items-center border-r border-slate-200 px-4">Date</div>
              )}
              {showChassisCol && (
                <div className="flex h-full items-center border-r border-slate-200 px-4 whitespace-nowrap">Chassis No (VIN)</div>
              )}
              {showEngineCol && (
                <div className="flex h-full items-center border-r border-slate-200 px-4 whitespace-nowrap">Engine No</div>
              )}
              {showModelCol && (
                <div className="flex h-full items-center border-r border-slate-200 px-4 whitespace-nowrap">Model / Code</div>
              )}
              <div className="flex h-full items-center border-r border-slate-200 px-4">Type</div>
              <div className="flex h-full items-center border-r border-slate-200 px-4 whitespace-nowrap">Route (From → To)</div>
              <div className="flex h-full items-center justify-center border-r border-slate-200 px-4">Units</div>
              <div className="flex h-full items-center justify-end border-r border-slate-200 px-4">Value</div>
              <div className="flex h-full items-center justify-center border-r border-slate-200 px-4">Status</div>
              <div className="flex h-full items-center justify-end px-4">Action</div>
            </div>

            {paginated.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-slate-500">
                {allTransfersCount === 0
                  ? "No transfers recorded yet."
                  : "No transfers match the active filters."}
              </div>
            ) : (
              paginated.map((transfer) => (
                <div
                  key={transfer.transferId}
                  className="grid h-[52px] items-stretch border-b border-slate-100 text-[13px]"
                  style={{ gridTemplateColumns: mobileGridColumns }}
                >
                  <div className="flex h-full items-center border-r border-slate-100 px-4 font-mono text-sm font-bold text-blue-700 whitespace-nowrap">
                    {transfer.challanNumber}
                  </div>
                  {showDateCol && (
                    <div className="flex h-full items-center border-r border-slate-100 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {transfer.dispatchDate || "—"}
                    </div>
                  )}
                  {showChassisCol && (
                    <div
                      className="flex h-full items-center border-r border-slate-100 px-4 font-mono text-xs font-bold text-blue-900 whitespace-nowrap"
                      title={transfer.items.map((item) => item.chassisNumber).filter(Boolean).join(", ")}
                    >
                      {transfer.items[0]?.chassisNumber || "—"}
                    </div>
                  )}
                  {showEngineCol && (
                    <div
                      className="flex h-full items-center border-r border-slate-100 px-4 font-mono text-xs text-slate-800 whitespace-nowrap"
                      title={transfer.items.map((item) => item.engineNumber).filter(Boolean).join(", ")}
                    >
                      {transfer.items[0]?.engineNumber || "—"}
                    </div>
                  )}
                  {showModelCol && (
                    <div
                      className="flex h-full min-w-0 items-center border-r border-slate-100 px-4 text-xs"
                      title={transfer.items.map((item) => `${item.modelName} (${item.modelCode})`).join(", ")}
                    >
                      <span className="min-w-0 truncate whitespace-nowrap">
                        {transfer.items[0]
                          ? `${formatShortModelLabel(transfer.items[0].modelName)} (${transfer.items[0].modelCode})`
                          : "—"}
                      </span>
                    </div>
                  )}
                  <div
                    className="flex h-full min-w-0 items-center border-r border-slate-100 px-4 font-semibold text-slate-700"
                    title={getTransferTypeLabel(transfer)}
                  >
                    <span className="min-w-0 truncate whitespace-nowrap">
                      {getTransferTypeLabel(transfer)}
                    </span>
                  </div>
                  <div className="flex h-full items-center border-r border-slate-100 px-4 font-semibold text-slate-800 whitespace-nowrap">
                    {transfer.fromBranchName} <span className="text-blue-500">→</span>{" "}
                    {renderDest(transfer)}
                  </div>
                  <div className="flex h-full items-center justify-center border-r border-slate-100 px-4 font-bold tabular-nums text-slate-900">
                    {transfer.totalQuantity}
                  </div>
                  <div className="flex h-full items-center justify-end border-r border-slate-100 px-4 font-mono font-bold tabular-nums text-slate-900 whitespace-nowrap">
                    ₹{formatInr(transfer.wholesaleTotalAmount)}
                  </div>
                  <div className="flex h-full items-center justify-center border-r border-slate-100 px-4">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold whitespace-nowrap ${
                        transfer.status === "IN_TRANSIT"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-emerald-100 text-emerald-800"
                      }`}
                    >
                      {transfer.status === "IN_TRANSIT" ? (
                        <Truck className="h-3 w-3" />
                      ) : (
                        <CheckCircle2 className="h-3 w-3" />
                      )}
                      {transfer.status}
                    </span>
                  </div>
                  <div className="flex h-full items-center justify-end px-4">
                    <button
                      type="button"
                      onClick={() => setActiveChallan(transfer)}
                      className="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-700 whitespace-nowrap"
                    >
                      Challan
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <PaginationBar
          currentPage={safePage}
          totalPages={totalPages}
          pageSize={pageSize}
          totalItems={filteredTransfers.length}
          itemLabel="challans"
          onPageChange={setCurrentPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setCurrentPage(1);
          }}
        />
      </div>
      </div>

      <ScopedContentLoader
        containerRef={workspaceRef}
        isLoading={isLoading}
        label="Loading..."
      />
    </div>
  );
};

