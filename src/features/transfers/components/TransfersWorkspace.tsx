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
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import { getBranchById, getInwardReceivingBranches } from "@/core/config";
import { useStockClassification } from "@/features/branch-stock";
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
import { requiresAdminPanelReceipt } from "../transfers.service";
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
    confirmReceipt,
    confirmMultipleReceipts,
  } = useTransfers(selectedBranch, onRefresh);
  const workspaceRef = useRef<HTMLDivElement>(null);
  const [confirmingTransfer, setConfirmingTransfer] = useState<SprintTransferRecord | null>(null);
  const [selectedConfirmIds, setSelectedConfirmIds] = useState<Set<string>>(() => new Set());
  const [isBulkConfirmOpen, setIsBulkConfirmOpen] = useState(false);
  const { isVehicleFreeAvailable } = useStockClassification(true);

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
  } = useTransferFilters(rawTransfers);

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

  const isConfirmableTransfer = (t: SprintTransferRecord) =>
    t.status === "IN_TRANSIT" && !requiresAdminPanelReceipt(t);

  const eligibleConfirmTransfers = cardFilteredTransfers.filter(isConfirmableTransfer);
  const pageConfirmableTransfers = paginated.filter(isConfirmableTransfer);
  const selectedConfirmTransfers = rawTransfers.filter(
    (t) => isConfirmableTransfer(t) && selectedConfirmIds.has(t.transferId)
  );
  const selectedConfirmUnits = selectedConfirmTransfers.reduce(
    (sum, t) => sum + (t.totalQuantity || 0),
    0
  );
  const allPageConfirmableSelected =
    pageConfirmableTransfers.length > 0 &&
    pageConfirmableTransfers.every((t) => selectedConfirmIds.has(t.transferId));

  const toggleConfirmSelection = (transferId: string) => {
    setSelectedConfirmIds((prev) => {
      const next = new Set(prev);
      if (next.has(transferId)) next.delete(transferId);
      else next.add(transferId);
      return next;
    });
  };

  const togglePageConfirmSelection = () => {
    setSelectedConfirmIds((prev) => {
      const next = new Set(prev);
      if (allPageConfirmableSelected) {
        pageConfirmableTransfers.forEach((t) => next.delete(t.transferId));
      } else {
        pageConfirmableTransfers.forEach((t) => next.add(t.transferId));
      }
      return next;
    });
  };

  const selectAllPendingConfirmable = () => {
    setSelectedConfirmIds(new Set(eligibleConfirmTransfers.map((t) => t.transferId)));
  };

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
  const readyForDispatchUnits = vehicles.filter(
    (v) => v.branchId === sourceBranchId && isVehicleFreeAvailable(v)
  ).length;

  const showDateCol = searchFields.includes("DATE");
  const showChassisCol = searchFields.includes("CHASSIS_NO");
  const showEngineCol = searchFields.includes("ENGINE_NO");
  const showModelCol =
    searchFields.includes("MODEL_CODE") ||
    selectedModels.length > 0 ||
    selectedSeries.length > 0;
  const totalCols =
    9 +
    (showDateCol ? 1 : 0) +
    (showChassisCol ? 1 : 0) +
    (showEngineCol ? 1 : 0) +
    (showModelCol ? 1 : 0);
  const mobileGridColumns = [
    "48px",
    "60px",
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
    "120px",
  ].join(" ");
  const mobileTableMinWidth = [
    48,
    60,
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
    120,
  ].reduce((total, width) => total + width, 0);

  const renderDest = (t: SprintTransferRecord) =>
    t.transferType === "BRANCH_TO_BRANCH"
      ? `${t.toBranchName || "Branch"}${t.isRemoteTarget ? " (Remote DB)" : ""}`
      : t.toSubDealerName || "Dealer";

  if (activeChallan) {
    const fromBranchMeta = getBranchById(activeChallan.fromBranchId);
    const toBranchMeta = activeChallan.toBranchId
      ? getBranchById(activeChallan.toBranchId)
      : null;
    const matchedDealerMeta = subDealers.find(
      (d) =>
        (activeChallan.toSubDealerId && d.subDealerId === activeChallan.toSubDealerId) ||
        (activeChallan.toSubDealerCode && d.dealerCode === activeChallan.toSubDealerCode)
    );
    const activeNeedsAdminConfirm =
      activeChallan.status === "IN_TRANSIT" && requiresAdminPanelReceipt(activeChallan);
    const canConfirmActive =
      activeChallan.status === "IN_TRANSIT" && !activeNeedsAdminConfirm;
    const totalYbcValue = activeChallan.items.reduce(
      (s, it) => s + (typeof it.ybcPrice === "number" ? it.ybcPrice : Number(it.wholesaleRate) || 0),
      0
    );

    return (
      <div className="space-y-4 font-sans">
        <div className="flex flex-wrap items-center justify-between gap-2 bg-white p-2 sm:p-4 rounded-2xl border border-slate-200 shadow-xs">
          <span className="whitespace-nowrap text-[10px] sm:text-sm font-bold font-mono bg-blue-50 text-blue-800 border border-blue-200 px-1.5 sm:px-2.5 py-1 rounded-lg">
            {activeChallan.challanNumber}
          </span>
          <div className="challan-detail-actions ml-auto flex shrink-0 items-center justify-end gap-1.5 sm:gap-2 flex-wrap">
            {activeNeedsAdminConfirm && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-[11px] sm:text-xs font-semibold whitespace-nowrap">
                <Clock3 className="w-3.5 h-3.5" />
                Confirm in Admin Panel
              </span>
            )}
            {canConfirmActive && (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setConfirmingTransfer(activeChallan)}
                className="flex shrink-0 items-center gap-1.5 px-3 py-1.5 sm:py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold rounded-xl whitespace-nowrap cursor-pointer disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Confirm Receipt</span>
              </button>
            )}
            <ExportDropdown
              label="Report"
              excelLabel="Excel (.xlsx)"
              pdfLabel="Download Invoice PDF (Portrait)"
              onExportExcel={() => {
                downloadTransferChallanExcel(activeChallan, subDealers);
                toast.success(`Downloaded ${activeChallan.challanNumber}.xlsx`);
              }}
              onExportPdf={() =>
                void downloadTransferChallanPdf(activeChallan, subDealers).then(() =>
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
          {/* MM & Destination Dealer Details */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-3 space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-blue-700">
                From — Maruthi Motors Details
              </div>
              <div className="font-bold text-slate-900 text-sm">
                MARUTHI MOTORS
              </div>
              <div className="text-slate-600">
                {activeChallan.fromBranchName} ({activeChallan.fromBranchCode}) •{" "}
                1/10, Vaniyambadi Main Road, Don Bosco Nagar, Tirupattur - 635601
              </div>
              <div className="text-slate-600 font-medium">
                Phone: {activeChallan.fromBranchPhone || "8870883336"} &bull; GSTIN: 33AHFPA3257M1ZH
              </div>
            </div>

            <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3 space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                {activeChallan.transferType === "BRANCH_TO_BRANCH"
                  ? "To — Receiving Branch Details"
                  : "To — Dealer / Sub-Dealer Details"}
              </div>
              <div className="font-bold text-slate-900 text-sm">
                {renderDest(activeChallan)}
                {(activeChallan.toBranchCode || activeChallan.toSubDealerCode || matchedDealerMeta?.dealerCode)
                  ? ` (${activeChallan.toBranchCode || activeChallan.toSubDealerCode || matchedDealerMeta?.dealerCode})`
                  : ""}
              </div>
              {activeChallan.transferType === "BRANCH_TO_BRANCH" ? (
                <>
                  <div className="text-slate-600">
                    {activeChallan.toBranchAddress || toBranchMeta?.address || "-"}
                  </div>
                  <div className="text-slate-600 font-medium">
                    Phone: {activeChallan.toBranchPhone || toBranchMeta?.phone || "-"}
                  </div>
                </>
              ) : (
                <>
                  <div className="text-slate-600">
                    {[
                      activeChallan.toSubDealerAddress || matchedDealerMeta?.address,
                      activeChallan.toSubDealerCity || matchedDealerMeta?.city,
                      (activeChallan.toSubDealerRtoZone || matchedDealerMeta?.rtoZone)
                        ? `RTO: ${activeChallan.toSubDealerRtoZone || matchedDealerMeta?.rtoZone}`
                        : "",
                    ]
                      .filter(Boolean)
                      .join(", ") || "-"}
                  </div>
                  <div className="text-slate-600 font-medium">
                    Contact: {activeChallan.toSubDealerContactPerson || matchedDealerMeta?.contactPerson || "-"} &bull; Phone:{" "}
                    {activeChallan.toSubDealerMobile || matchedDealerMeta?.mobile || "-"}
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 text-xs bg-slate-50 p-3 sm:grid-cols-2 xl:grid-cols-4 sm:gap-x-4 sm:gap-y-3 sm:p-4 rounded-xl border border-slate-200">
            <div className="min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2"><span className="text-slate-500 block mb-0.5">Route</span><strong className="block text-slate-900 leading-5">{activeChallan.fromBranchName} &rarr; {renderDest(activeChallan)}</strong></div>
            <div className="min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2"><span className="text-slate-500 block mb-0.5">Dispatch Date</span><strong className="block text-slate-900 leading-5">{activeChallan.dispatchDate}</strong></div>
            <div className="min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2"><span className="text-slate-500 block mb-0.5">Status</span><strong className="block text-blue-700 leading-5">{activeChallan.status}</strong></div>
            <div className="min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2"><span className="text-slate-500 block mb-0.5">Total YBC Value</span><strong className="block font-mono text-slate-900 leading-5">₹{formatInr(totalYbcValue || activeChallan.wholesaleTotalAmount)}</strong></div>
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
                  <th className="ipad-challan-rate-col hidden md:table-cell w-[16%] py-2.5 px-3 text-right">YBC Price</th>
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
                    <td className="ipad-challan-rate-col hidden md:table-cell py-2.5 px-3 text-right font-mono font-bold align-middle">
                      ₹{formatInr(typeof it.ybcPrice === "number" ? it.ybcPrice : it.wholesaleRate)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

      {confirmingTransfer && (() => {
          const isBranchConfirm = confirmingTransfer.transferType === "BRANCH_TO_BRANCH";
          const targetConfirmName = isBranchConfirm
            ? confirmingTransfer.toBranchName
            : confirmingTransfer.toSubDealerName || "Dealer";
          return (
            <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
              <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
                <div className="p-5 flex items-start gap-3">
                  <div className="h-10 w-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="text-base font-bold text-slate-900">
                      {isBranchConfirm ? "Confirm Branch Receipt" : "Confirm Sub-Dealer Receipt"}
                    </h3>
                    <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                      {isBranchConfirm ? (
                        <>
                          Mark challan <strong className="font-mono text-slate-900">{confirmingTransfer.challanNumber}</strong> ({confirmingTransfer.totalQuantity} unit(s) to <strong>{targetConfirmName}</strong>) as received? All vehicles will become <strong>AVAILABLE</strong> at {targetConfirmName}.
                        </>
                      ) : (
                        <>
                          Mark challan <strong className="font-mono text-slate-900">{confirmingTransfer.challanNumber}</strong> ({confirmingTransfer.totalQuantity} unit(s) to <strong>{targetConfirmName}</strong>) as received by the dealer? Inventory will record delivery confirmation while keeping these units under <strong>{targetConfirmName}</strong>.
                        </>
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setConfirmingTransfer(null)}
                    className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => setConfirmingTransfer(null)}
                    className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={async () => {
                      const target = confirmingTransfer;
                      const ok = await confirmReceipt(target);
                      if (ok) {
                        setConfirmingTransfer(null);
                        setActiveChallan({
                          ...target,
                          status: "COMPLETED",
                          receivedAt: new Date().toISOString(),
                          items: target.items.map((it) => ({
                            ...it,
                            itemStatus: isBranchConfirm ? "RECEIVED" : "DELIVERED_TO_DEALER",
                          })),
                        });
                      }
                    }}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {isSubmitting ? "Confirming..." : "Confirm Receipt"}
                  </button>
                </div>
              </div>
            </div>
          );
        })()}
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
        <div className="px-4 py-3.5 sm:px-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2.5 rounded-t-3xl">
          <h3 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
            <ArrowRightLeft className="w-4 h-4 text-blue-600" />
            <span>Transfer Register ({filteredTransfers.length})</span>
          </h3>
          {eligibleConfirmTransfers.length > 0 && selectedConfirmTransfers.length === 0 && (
            <button
              type="button"
              onClick={selectAllPendingConfirmable}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-semibold cursor-pointer transition-colors"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Select All Pending ({eligibleConfirmTransfers.length})</span>
            </button>
          )}
        </div>

        {selectedConfirmTransfers.length > 0 && (
          <div className="px-4 py-2.5 sm:px-5 bg-emerald-50/90 border-b border-emerald-200 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-emerald-950">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-600 text-white font-bold tabular-nums">
                {selectedConfirmTransfers.length} selected
              </span>
              <span>
                {selectedConfirmUnits} unit(s) ready to confirm receipt
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {selectedConfirmTransfers.length < eligibleConfirmTransfers.length && (
                <button
                  type="button"
                  onClick={selectAllPendingConfirmable}
                  className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-semibold cursor-pointer"
                >
                  Select All ({eligibleConfirmTransfers.length})
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedConfirmIds(new Set())}
                className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                Clear
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setIsBulkConfirmOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50 shadow-xs"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Confirm Receipt ({selectedConfirmTransfers.length})</span>
              </button>
            </div>
          </div>
        )}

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
                <th className="py-3 px-3 w-11 text-center">
                  <input
                    type="checkbox"
                    aria-label="Select all confirmable transfers on this page"
                    disabled={pageConfirmableTransfers.length === 0}
                    checked={allPageConfirmableSelected}
                    onChange={togglePageConfirmSelection}
                    className="h-4 w-4 rounded border-slate-300 text-emerald-600 accent-emerald-600 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  />
                </th>
                <th className="py-3 px-3 w-14 text-center whitespace-nowrap">S.No</th>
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
                paginated.map((t, rowIdx) => {
                  const rowSerial = (safePage - 1) * pageSize + rowIdx + 1;
                  const canConfirmRow = isConfirmableTransfer(t);
                  const isRowSelected = canConfirmRow && selectedConfirmIds.has(t.transferId);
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
                    <tr
                      key={t.transferId}
                      className={`hover:bg-blue-50/40 even:bg-slate-50/20 transition-colors ${
                        isRowSelected ? "bg-emerald-50/60 hover:bg-emerald-50/80" : ""
                      }`}
                    >
                      <td className="py-3 px-3 text-center">
                        {canConfirmRow ? (
                          <input
                            type="checkbox"
                            aria-label={`Select ${t.challanNumber} for receipt confirmation`}
                            checked={isRowSelected}
                            onChange={() => toggleConfirmSelection(t.transferId)}
                            className="h-4 w-4 rounded border-slate-300 text-emerald-600 accent-emerald-600 cursor-pointer"
                          />
                        ) : (
                          <span className="text-slate-300 text-xs select-none">—</span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-center text-xs font-semibold text-slate-500 tabular-nums whitespace-nowrap">
                        {rowSerial}
                      </td>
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
                      <div className="inline-flex items-center gap-1.5 whitespace-nowrap">
                        {t.status === "IN_TRANSIT" && requiresAdminPanelReceipt(t) && (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-semibold">
                            <Clock3 className="w-3 h-3" />
                            Confirm in Admin Panel
                          </span>
                        )}
                        {t.status === "IN_TRANSIT" && !requiresAdminPanelReceipt(t) && (
                          <button
                            type="button"
                            disabled={isSubmitting}
                            onClick={() => setConfirmingTransfer(t)}
                            className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg cursor-pointer disabled:opacity-50"
                          >
                            Confirm Receipt
                          </button>
                        )}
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
              <div className="flex h-full items-center justify-center border-r border-slate-200 px-2">
                <input
                  type="checkbox"
                  aria-label="Select all confirmable transfers on this page"
                  disabled={pageConfirmableTransfers.length === 0}
                  checked={allPageConfirmableSelected}
                  onChange={togglePageConfirmSelection}
                  className="h-4 w-4 rounded border-slate-300 text-emerald-600 accent-emerald-600 cursor-pointer disabled:opacity-40"
                />
              </div>
              <div className="flex h-full items-center justify-center border-r border-slate-200 px-2">S.No</div>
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
              paginated.map((transfer, rowIdx) => {
                const rowSerial = (safePage - 1) * pageSize + rowIdx + 1;
                const canConfirmRow = isConfirmableTransfer(transfer);
                const isRowSelected = canConfirmRow && selectedConfirmIds.has(transfer.transferId);
                return (
                <div
                  key={transfer.transferId}
                  className={`grid h-[52px] items-stretch border-b border-slate-100 text-[13px] ${
                    isRowSelected ? "bg-emerald-50/60" : ""
                  }`}
                  style={{ gridTemplateColumns: mobileGridColumns }}
                >
                  <div className="flex h-full items-center justify-center border-r border-slate-100 px-2">
                    {canConfirmRow ? (
                      <input
                        type="checkbox"
                        aria-label={`Select ${transfer.challanNumber} for receipt confirmation`}
                        checked={isRowSelected}
                        onChange={() => toggleConfirmSelection(transfer.transferId)}
                        className="h-4 w-4 rounded border-slate-300 text-emerald-600 accent-emerald-600 cursor-pointer"
                      />
                    ) : (
                      <span className="text-slate-300 text-xs select-none">—</span>
                    )}
                  </div>
                  <div className="flex h-full items-center justify-center border-r border-slate-100 px-2 text-xs font-semibold text-slate-500 tabular-nums">
                    {rowSerial}
                  </div>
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
                  <div className="flex h-full items-center justify-end gap-1.5 px-4">
                    {transfer.status === "IN_TRANSIT" &&
                      requiresAdminPanelReceipt(transfer) && (
                        <span className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 text-[10px] font-bold text-amber-800 whitespace-nowrap">
                          <Clock3 className="h-3 w-3" />
                          Admin Panel
                        </span>
                      )}
                    {transfer.status === "IN_TRANSIT" &&
                      !requiresAdminPanelReceipt(transfer) && (
                        <button
                          type="button"
                          disabled={isSubmitting}
                          onClick={() => setConfirmingTransfer(transfer)}
                          className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white whitespace-nowrap"
                        >
                          Confirm
                        </button>
                      )}
                    <button
                      type="button"
                      onClick={() => setActiveChallan(transfer)}
                      className="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-700 whitespace-nowrap"
                    >
                      Challan
                    </button>
                  </div>
                </div>
                );
              })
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

      {isBulkConfirmOpen && selectedConfirmTransfers.length > 0 && (
        <div className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
            <div className="p-5 flex items-start gap-3 border-b border-slate-100 shrink-0">
              <div className="h-10 w-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-base font-bold text-slate-900">
                  Confirm Multiple Receipts ({selectedConfirmTransfers.length})
                </h3>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  Confirm delivery receipt for <strong>{selectedConfirmTransfers.length}</strong> selected challan(s) totaling{" "}
                  <strong>{selectedConfirmUnits} unit(s)</strong>? Sub-dealer units stay under each dealer folder and log <strong>DEALER_RECEIVE</strong>; non-TPT/TVM branch units become <strong>AVAILABLE</strong> at the destination branch.
                </p>
              </div>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setIsBulkConfirmOpen(false)}
                className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer disabled:opacity-40"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto px-5 py-3 space-y-2 flex-1 min-h-0">
              {selectedConfirmTransfers.map((t, idx) => (
                <div
                  key={t.transferId}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-6 text-center font-bold text-slate-500 tabular-nums shrink-0">
                      {idx + 1}.
                    </span>
                    <div className="min-w-0">
                      <div className="font-mono font-bold text-blue-700 truncate">
                        {t.challanNumber}
                      </div>
                      <div className="text-[11px] text-slate-600 truncate">
                        {renderDest(t)}
                      </div>
                    </div>
                  </div>
                  <span className="shrink-0 px-2 py-0.5 rounded-full bg-white border border-slate-200 font-bold text-slate-700 tabular-nums">
                    {t.totalQuantity} unit(s)
                  </span>
                </div>
              ))}
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setIsBulkConfirmOpen(false)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={async () => {
                  const res = await confirmMultipleReceipts(selectedConfirmTransfers);
                  if (res.succeededIds.length > 0) {
                    setSelectedConfirmIds((prev) => {
                      const next = new Set(prev);
                      res.succeededIds.forEach((id) => next.delete(id));
                      return next;
                    });
                  }
                  setIsBulkConfirmOpen(false);
                }}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {isSubmitting
                  ? "Confirming..."
                  : `Confirm All (${selectedConfirmTransfers.length})`}
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmingTransfer && (() => {
        const isBranchConfirm = confirmingTransfer.transferType === "BRANCH_TO_BRANCH";
        const targetConfirmName = isBranchConfirm
          ? confirmingTransfer.toBranchName
          : confirmingTransfer.toSubDealerName || "Dealer";
        return (
          <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
            <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
              <div className="p-5 flex items-start gap-3">
                <div className="h-10 w-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-base font-bold text-slate-900">
                    {isBranchConfirm ? "Confirm Branch Receipt" : "Confirm Sub-Dealer Receipt"}
                  </h3>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                    {isBranchConfirm ? (
                      <>
                        Mark challan <strong className="font-mono text-slate-900">{confirmingTransfer.challanNumber}</strong> ({confirmingTransfer.totalQuantity} unit(s) to <strong>{targetConfirmName}</strong>) as received? All vehicles will become <strong>AVAILABLE</strong> at {targetConfirmName}.
                      </>
                    ) : (
                      <>
                        Mark challan <strong className="font-mono text-slate-900">{confirmingTransfer.challanNumber}</strong> ({confirmingTransfer.totalQuantity} unit(s) to <strong>{targetConfirmName}</strong>) as received by the dealer? Inventory will record delivery confirmation while keeping these units under <strong>{targetConfirmName}</strong>.
                      </>
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setConfirmingTransfer(null)}
                  className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setConfirmingTransfer(null)}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={async () => {
                    const ok = await confirmReceipt(confirmingTransfer);
                    if (ok) setConfirmingTransfer(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? "Confirming..." : "Confirm Receipt"}
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};

