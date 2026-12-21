"use client";

import React, { useMemo, useState } from "react";
import { RotateCcw, Search } from "lucide-react";
import { CustomDatePicker } from "@/components/ui/CustomDatePicker";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import { getLocalDealershipBranches } from "@/core/config";
import { PricingModelRecord } from "@/features/pricing-models";
import { resolveVehicleWholesaleRate } from "@/features/transfers/transfers.service";
import { SubDealerRecord } from "@/features/ybc-registry";
import { BUTTON_VARIANTS } from "@/shared/ui/buttonStyles";
import { Modal } from "@/shared/ui/Modal";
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

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Record Vehicle Return to Inventory">
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        {!lockedSubDealerId && (
          <div className="flex items-center gap-2 p-1 bg-slate-100 rounded-xl border border-slate-200">
            <button
              type="button"
              onClick={() => {
                setSourceType("YBC_SUB_DEALER");
                setSelectedIds(new Set());
              }}
              className={`flex-1 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                sourceType !== "BRANCH" ? "bg-white text-blue-700 shadow-2xs" : "text-slate-600"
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
              className={`flex-1 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                sourceType === "BRANCH" ? "bg-white text-blue-700 shadow-2xs" : "text-slate-600"
              }`}
            >
              Own Branch Return
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {sourceType !== "BRANCH" ? (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Returning Sub-Dealer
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
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Returning Branch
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

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Return Date</label>
            <CustomDatePicker value={returnDate} onChange={setReturnDate} />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Reason</label>
            <CustomDropdown
              value={reason}
              onChange={setReason}
              options={RETURN_REASONS.map((r) => ({ value: r, label: r }))}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Note (Optional)
            </label>
            <input
              type="text"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Optional return remark..."
              className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm"
            />
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-semibold text-slate-700">
              Select Vehicle(s) to Return ({selectedIds.size} selected / {eligibleVehicles.length} available)
            </label>
            <div className="relative w-48">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search VIN / model..."
                className="w-full h-8 pl-8 pr-2.5 rounded-lg border border-slate-300 text-xs"
              />
            </div>
          </div>

          <div className="max-h-52 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100">
            {eligibleVehicles.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                No vehicles currently held by this {sourceType === "BRANCH" ? "branch" : "sub-dealer"}.
              </div>
            ) : (
              eligibleVehicles.map((v) => {
                const checked = selectedIds.has(v.vehicleId);
                return (
                  <label
                    key={v.vehicleId}
                    className={`flex items-center justify-between gap-2 px-3 py-2 text-xs cursor-pointer hover:bg-blue-50/40 ${
                      checked ? "bg-blue-50/60" : ""
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleVehicle(v.vehicleId)}
                        className="rounded border-slate-300 cursor-pointer"
                      />
                      <div className="min-w-0">
                        <div className="font-mono font-semibold text-slate-900 truncate">
                          {v.chassisNumber}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {v.modelName} ({v.modelCode}) &bull; {v.colorName}
                        </div>
                      </div>
                    </div>
                    {sourceType !== "BRANCH" && (
                      <div className="font-semibold text-emerald-700 whitespace-nowrap">
                        CR ₹{formatInr(resolveVehicleWholesaleRate(v, pricingModels))}
                      </div>
                    )}
                  </label>
                );
              })
            )}
          </div>
        </div>

        <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-3 text-xs text-blue-900 flex flex-wrap items-center justify-between gap-2">
          <span>
            Returns selected vehicle(s) to <strong>Tirupattur Inventory (AVAILABLE)</strong> and removes
            them from the dealer&apos;s vehicle list.
          </span>
          {sourceType !== "BRANCH" && totalCreditPreview > 0 && (
            <span className="font-bold text-emerald-700">
              Auto Ledger Credit: ₹{formatInr(totalCreditPreview)}
            </span>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${BUTTON_VARIANTS.secondary}`}
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting || selectedIds.size === 0}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${BUTTON_VARIANTS.primary}`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{isSubmitting ? "Recording..." : `Confirm Return (${selectedIds.size})`}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
};

