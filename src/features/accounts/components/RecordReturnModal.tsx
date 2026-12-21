"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { RotateCcw, Search, X } from "lucide-react";
import { CustomDatePicker } from "@/components/ui/CustomDatePicker";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import { getLocalDealershipBranches } from "@/core/config";
import { PricingModelRecord } from "@/features/pricing-models";
import { resolveVehicleWholesaleRate } from "@/features/transfers/transfers.service";
import { SubDealerRecord } from "@/features/ybc-registry";
import { BUTTON_VARIANTS } from "@/shared/ui/buttonStyles";
import { formatInr, roundInr } from "@/shared/utils/currency";
import { VehicleRecord } from "@/types/inventory";
import { RecordVehicleReturnInput, ReturnSourceType } from "../accounts.schema";

interface RecordReturnModalProps {
  isOpen: boolean;
  dealers: SubDealerRecord[];
  vehicles: VehicleRecord[];
  pricingModels: PricingModelRecord[];
  lockedSubDealerId?: string | null;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (input: RecordVehicleReturnInput) => Promise<boolean>;
}

const RETURN_REASONS = [
  "Unsold Stock Return",
  "Color / Model Swap",
  "Wrong Dispatch",
  "Customer Cancellation",
  "Other",
];

const INPUT_CLASS =
  "box-border w-full h-[42px] px-3.5 bg-white border border-slate-300 hover:border-slate-400 rounded-[10px] text-[14px] font-medium text-slate-800 placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-[border-color,box-shadow,background-color] duration-150 disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed";

const LABEL_CLASS = "block text-[13px] font-medium text-slate-700 leading-snug mb-1.5";

export const RecordReturnModal: React.FC<RecordReturnModalProps> = ({
  isOpen,
  dealers,
  vehicles,
  pricingModels,
  lockedSubDealerId,
  isSubmitting,
  onClose,
  onSubmit,
}) => {
  const nonHqBranches = getLocalDealershipBranches().filter((b) => b.branchId !== "BR001");
  const [sourceType, setSourceType] = useState<ReturnSourceType>("YBC_SUB_DEALER");
  const [fromSubDealerId, setFromSubDealerId] = useState(
    lockedSubDealerId || dealers[0]?.subDealerId || ""
  );
  const [fromBranchId, setFromBranchId] = useState(nonHqBranches[0]?.branchId || "BR002");
  const [returnDate, setReturnDate] = useState(new Date().toISOString().slice(0, 10));
  const [reason, setReason] = useState(RETURN_REASONS[0]);
  const [remarks, setRemarks] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [workspaceLeftOffset, setWorkspaceLeftOffset] = useState(0);

  useEffect(() => {
    if (!isOpen) return;
    const prevBodyOverflow = document.body.style.overflow;
    const mainEl = document.querySelector("main");
    const prevMainOverflow = mainEl?.style.overflowY ?? "";

    const updateOffset = () => {
      if (window.innerWidth < 768 || !mainEl) {
        setWorkspaceLeftOffset(0);
        return;
      }
      setWorkspaceLeftOffset(Math.max(0, Math.round(mainEl.getBoundingClientRect().left)));
    };

    updateOffset();
    document.body.style.overflow = "hidden";
    if (mainEl) mainEl.style.overflowY = "hidden";

    const resizeObserver =
      typeof ResizeObserver !== "undefined" && mainEl
        ? new ResizeObserver(updateOffset)
        : null;
    if (resizeObserver && mainEl) resizeObserver.observe(mainEl);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", updateOffset);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", updateOffset);
      resizeObserver?.disconnect();
      document.body.style.overflow = prevBodyOverflow;
      if (mainEl) mainEl.style.overflowY = prevMainOverflow;
    };
  }, [isOpen, onClose]);

  const selectedDealer = dealers.find((d) => d.subDealerId === fromSubDealerId);

  const eligibleVehicles = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return vehicles.filter((v) => {
      if (sourceType !== "BRANCH") {
        if (v.status !== "WITH_DEALER" || v.currentSubDealerId !== fromSubDealerId) return false;
      } else {
        if (v.status !== "AVAILABLE" || v.branchId !== fromBranchId) return false;
      }
      if (!q) return true;
      return (
        v.chassisNumber.toLowerCase().includes(q) ||
        v.engineNumber.toLowerCase().includes(q) ||
        v.modelName.toLowerCase().includes(q) ||
        (v.modelCode || "").toLowerCase().includes(q)
      );
    });
  }, [vehicles, sourceType, fromSubDealerId, fromBranchId, searchTerm]);

  const toggleVehicle = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const totalCreditPreview = useMemo(() => {
    if (sourceType === "BRANCH") return 0;
    return roundInr(
      eligibleVehicles
        .filter((v) => selectedIds.has(v.vehicleId))
        .reduce((sum, v) => sum + resolveVehicleWholesaleRate(v, pricingModels), 0)
    );
  }, [eligibleVehicles, selectedIds, sourceType, pricingModels]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await onSubmit({
      sourceType,
      fromSubDealerId: sourceType !== "BRANCH" ? fromSubDealerId : undefined,
      fromBranchId: sourceType === "BRANCH" ? fromBranchId : undefined,
      toBranchId: "BR001",
      returnDate,
      reason,
      remarks: remarks.trim() || undefined,
      vehicleIds: Array.from(selectedIds),
    });
    if (ok) onClose();
  };

  if (!isOpen || typeof document === "undefined") return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="record-return-modal-title"
      style={
        workspaceLeftOffset > 0
          ? { paddingLeft: `${workspaceLeftOffset + 16}px`, paddingRight: "16px" }
          : undefined
      }
      className="ybc-modal-backdrop fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-4 bg-slate-900/45 backdrop-blur-[3px] overscroll-contain"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="ybc-dealer-modal ybc-modal-panel mx-auto w-[94vw] sm:w-full sm:max-w-[820px] max-h-[90dvh] flex flex-col bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
      >
        {/* Pinned Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-slate-200 bg-white shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              aria-hidden="true"
              className="w-9 h-9 rounded-[10px] bg-[#EFF6FF] text-[#2563EB] inline-flex items-center justify-center shrink-0"
            >
              <RotateCcw className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2
                id="record-return-modal-title"
                className="text-[17px] sm:text-[20px] font-semibold text-slate-900 tracking-tight leading-tight truncate"
              >
                Record Vehicle Return
              </h2>
              {sourceType !== "BRANCH" && selectedDealer && (
                <p className="text-[12.5px] font-medium text-slate-500 leading-tight truncate mt-0.5">
                  {selectedDealer.dealerName} ({selectedDealer.dealerCode})
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-5 space-y-4">
          {!lockedSubDealerId && (
            <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl border border-slate-200">
              <button
                type="button"
                onClick={() => {
                  setSourceType("YBC_SUB_DEALER");
                  setSelectedIds(new Set());
                }}
                className={`min-h-[36px] px-2.5 py-1.5 rounded-lg text-[12px] sm:text-[13px] font-semibold cursor-pointer transition-colors ${
                  sourceType !== "BRANCH"
                    ? "bg-white text-blue-700 shadow-2xs"
                    : "text-slate-600 hover:text-slate-800"
                }`}
              >
                Sub-Dealer / YBC Return
              </button>
              <button
                type="button"
                onClick={() => {
                  setSourceType("BRANCH");
                  setSelectedIds(new Set());
                }}
                className={`min-h-[36px] px-2.5 py-1.5 rounded-lg text-[12px] sm:text-[13px] font-semibold cursor-pointer transition-colors ${
                  sourceType === "BRANCH"
                    ? "bg-white text-blue-700 shadow-2xs"
                    : "text-slate-600 hover:text-slate-800"
                }`}
              >
                Own Branch Return
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
            {sourceType !== "BRANCH" ? (
              <div className="min-w-0">
                <label className={LABEL_CLASS}>
                  Returning Sub-Dealer <span className="text-rose-500">*</span>
                </label>
                <CustomDropdown
                  value={fromSubDealerId}
                  onChange={(v) => {
                    setFromSubDealerId(v);
                    setSelectedIds(new Set());
                  }}
                  options={dealers.map((d) => ({
                    value: d.subDealerId,
                    label: `${d.dealerName} (${d.dealerCode})`,
                  }))}
                  placeholder="Select Dealer"
                />
              </div>
            ) : (
              <div className="min-w-0">
                <label className={LABEL_CLASS}>
                  Returning Branch <span className="text-rose-500">*</span>
                </label>
                <CustomDropdown
                  value={fromBranchId}
                  onChange={(v) => {
                    setFromBranchId(v);
                    setSelectedIds(new Set());
                  }}
                  options={nonHqBranches.map((b) => ({
                    value: b.branchId,
                    label: `${b.branchName} (${b.branchCode})`,
                  }))}
                />
              </div>
            )}

            <div className="min-w-0">
              <label className={LABEL_CLASS}>
                Return Date <span className="text-rose-500">*</span>
              </label>
              <CustomDatePicker value={returnDate} onChange={setReturnDate} />
            </div>

            <div className="min-w-0">
              <label className={LABEL_CLASS}>
                Reason <span className="text-rose-500">*</span>
              </label>
              <CustomDropdown
                value={reason}
                onChange={setReason}
                options={RETURN_REASONS.map((r) => ({ value: r, label: r }))}
              />
            </div>

            <div className="min-w-0">
              <label className={LABEL_CLASS}>Note (Optional)</label>
              <input
                type="text"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Optional return remark..."
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <label className="text-[13px] font-medium text-slate-700 leading-snug">
                Select Vehicle(s) to Return{" "}
                <span className="text-slate-500 font-normal">
                  ({selectedIds.size} selected / {eligibleVehicles.length} available)
                </span>
              </label>
              <div className="relative w-full sm:w-56 shrink-0">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search VIN / model..."
                  className="box-border w-full h-9 pl-9 pr-3 rounded-[10px] border border-slate-300 text-[13px] text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>
            </div>

            <div className="max-h-56 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100">
              {eligibleVehicles.length === 0 ? (
                <div className="p-6 text-center text-[13px] text-slate-500">
                  No vehicles currently held by this{" "}
                  {sourceType === "BRANCH" ? "branch" : "sub-dealer"}.
                </div>
              ) : (
                eligibleVehicles.map((v) => {
                  const checked = selectedIds.has(v.vehicleId);
                  return (
                    <label
                      key={v.vehicleId}
                      className={`flex items-center justify-between gap-3 px-3.5 py-2.5 text-[13px] cursor-pointer hover:bg-blue-50/40 transition-colors ${
                        checked ? "bg-blue-50/60" : ""
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleVehicle(v.vehicleId)}
                          className="w-4 h-4 rounded border-slate-300 accent-blue-600 cursor-pointer shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 tabular-nums truncate">
                            {v.chassisNumber}
                          </div>
                          <div className="text-[12px] text-slate-500 truncate">
                            {v.modelName} ({v.modelCode}) &bull; {v.colorName}
                          </div>
                        </div>
                      </div>
                      {sourceType !== "BRANCH" && (
                        <div className="text-[12.5px] font-semibold text-emerald-700 whitespace-nowrap tabular-nums shrink-0">
                          CR ₹{formatInr(resolveVehicleWholesaleRate(v, pricingModels))}
                        </div>
                      )}
                    </label>
                  );
                })
              )}
            </div>
          </div>

          <div className="rounded-xl border border-blue-200 bg-blue-50/60 px-4 py-3 text-[12.5px] text-blue-900 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5">
            <span>
              Returns selected vehicle(s) to <strong>Tirupattur Inventory (AVAILABLE)</strong> and
              removes them from the dealer&apos;s vehicle list.
            </span>
            {sourceType !== "BRANCH" && totalCreditPreview > 0 && (
              <span className="font-semibold text-emerald-700 whitespace-nowrap tabular-nums">
                Auto Ledger Credit: ₹{formatInr(totalCreditPreview)}
              </span>
            )}
          </div>
        </div>

        {/* Pinned Footer */}
        <div className="shrink-0 flex items-center justify-end gap-2.5 px-4 sm:px-6 py-3.5 border-t border-slate-200 bg-slate-50/70">
          <button
            type="button"
            onClick={onClose}
            className={`flex-1 sm:flex-initial h-[40px] px-4 rounded-[10px] text-[13px] font-semibold inline-flex items-center justify-center cursor-pointer ${BUTTON_VARIANTS.secondary}`}
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting || selectedIds.size === 0}
            className={`flex-1 sm:flex-initial h-[40px] px-4 rounded-[10px] text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${BUTTON_VARIANTS.primary}`}
          >
            <RotateCcw className="w-4 h-4 shrink-0" />
            <span>{isSubmitting ? "Recording..." : `Confirm Return (${selectedIds.size})`}</span>
          </button>
        </div>
      </form>
    </div>,
    document.body
  );
};

