"use client";

import React, { useMemo, useState } from "react";
import { CheckSquare, ClipboardPaste, Search, Send, ShieldOff, Truck } from "lucide-react";
import toast from "react-hot-toast";
import { CustomDatePicker } from "@/components/ui/CustomDatePicker";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import {
  getLocalDealershipBranches,
  getRemoteDealershipBranches,
} from "@/core/config";
import { PricingModelRecord } from "@/features/pricing-models";
import { SubDealerRecord } from "@/features/ybc-registry";
import { BUTTON_VARIANTS } from "@/shared/ui/buttonStyles";
import { formatInr, roundInr } from "@/shared/utils/currency";
import { VehicleRecord } from "@/types/inventory";
import { DispatchBatchTransferInput, TransferDestinationKind } from "../transfers.schema";
import { resolveVehicleWholesaleRate } from "../transfers.service";

interface BulkTransferFormProps {
  selectedBranch: string;
  vehicles: VehicleRecord[];
  pricingModels: PricingModelRecord[];
  subDealers: SubDealerRecord[];
  preSelectedVehicle?: VehicleRecord | null;
  isSubmitting: boolean;
  onCancel: () => void;
  onDispatch: (input: DispatchBatchTransferInput) => Promise<boolean>;
}

const DEST_TABS: { id: TransferDestinationKind; label: string; hint: string }[] = [
  { id: "BRANCH_INTERNAL", label: "Tirupattur Branch", hint: "Same DB" },
  { id: "BRANCH_REMOTE", label: "Tiruvannamalai HQ", hint: "Remote DB Sync" },
  { id: "YBC_SUB_DEALER", label: "YBC Sub-Dealer", hint: "No MMC Push" },
  { id: "OTHER_DEALER", label: "Other External Dealer", hint: "No MMC Push" },
];

export const BulkTransferForm: React.FC<BulkTransferFormProps> = ({
  selectedBranch,
  vehicles,
  pricingModels,
  subDealers,
  preSelectedVehicle,
  isSubmitting,
  onCancel,
  onDispatch,
}) => {
  const localBranches = getLocalDealershipBranches();
  const remoteBranches = getRemoteDealershipBranches();

  const initialFrom = preSelectedVehicle?.branchId
    || (selectedBranch && selectedBranch !== "ALL" ? selectedBranch : localBranches[0].branchId);

  const [destKind, setDestKind] = useState<TransferDestinationKind>("BRANCH_INTERNAL");
  const [fromBranchId, setFromBranchId] = useState(initialFrom);
  const [toBranchId, setToBranchId] = useState(
    localBranches.find((b) => b.branchId !== initialFrom)?.branchId || localBranches[0].branchId
  );
  const [toSubDealerId, setToSubDealerId] = useState(subDealers[0]?.subDealerId || "");
  const [dispatchDate, setDispatchDate] = useState(new Date().toISOString().split("T")[0]);
  const [transporterName, setTransporterName] = useState("");
  const [vehicleRegNo, setVehicleRegNo] = useState("");
  const [driverPhone, setDriverPhone] = useState("");
  const [remarks, setRemarks] = useState("");

  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    () => new Set(preSelectedVehicle ? [preSelectedVehicle.vehicleId] : [])
  );
  const [modelFilter, setModelFilter] = useState("ALL");
  const [colorFilter, setColorFilter] = useState("ALL");
  const [searchTerm, setSearchTerm] = useState("");
  const [bulkVinInput, setBulkVinInput] = useState("");
  const [showVinPaste, setShowVinPaste] = useState(false);

  const availableAtSource = useMemo(
    () => vehicles.filter((v) => v.branchId === fromBranchId && v.status === "AVAILABLE"),
    [vehicles, fromBranchId]
  );

  const modelOptions = useMemo(() => {
    const names = Array.from(new Set(availableAtSource.map((v) => v.modelName))).sort();
    return ["ALL", ...names];
  }, [availableAtSource]);

  const colorOptions = useMemo(() => {
    const colors = Array.from(new Set(availableAtSource.map((v) => v.colorName))).sort();
    return ["ALL", ...colors];
  }, [availableAtSource]);

  const filteredAvailable = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return availableAtSource.filter((v) => {
      if (modelFilter !== "ALL" && v.modelName !== modelFilter) return false;
      if (colorFilter !== "ALL" && v.colorName !== colorFilter) return false;
      if (!q) return true;
      return (
        v.chassisNumber.toLowerCase().includes(q) ||
        v.engineNumber.toLowerCase().includes(q) ||
        v.modelName.toLowerCase().includes(q) ||
        (v.modelCode || "").toLowerCase().includes(q)
      );
    });
  }, [availableAtSource, modelFilter, colorFilter, searchTerm]);

  const eligibleDealers = useMemo(() => {
    if (destKind === "OTHER_DEALER") {
      const ext = subDealers.filter((d) => d.dealerType === "OTHER_DEALER");
      return ext.length > 0 ? ext : subDealers;
    }
    const ybc = subDealers.filter((d) => d.dealerType === "YBC_SUB_DEALER");
    return ybc.length > 0 ? ybc : subDealers;
  }, [destKind, subDealers]);

  const activeDealerId = useMemo(() => {
    if (eligibleDealers.some((d) => d.subDealerId === toSubDealerId)) return toSubDealerId;
    return eligibleDealers[0]?.subDealerId || "";
  }, [eligibleDealers, toSubDealerId]);

  const selectedVehicles = useMemo(
    () => availableAtSource.filter((v) => selectedIds.has(v.vehicleId)),
    [availableAtSource, selectedIds]
  );

  const totalWholesale = useMemo(
    () =>
      roundInr(
        selectedVehicles.reduce(
          (sum, v) => sum + resolveVehicleWholesaleRate(v, pricingModels),
          0
        )
      ),
    [selectedVehicles, pricingModels]
  );

  const handleDestKindChange = (kind: TransferDestinationKind) => {
    setDestKind(kind);
    if (kind === "BRANCH_REMOTE") {
      setToBranchId(remoteBranches[0]?.branchId || "BR-TVM");
    } else if (kind === "BRANCH_INTERNAL") {
      const nextLocal = localBranches.find((b) => b.branchId !== fromBranchId);
      if (nextLocal) setToBranchId(nextLocal.branchId);
    }
  };

  const toggleVehicle = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAllVisible = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      filteredAvailable.forEach((v) => next.add(v.vehicleId));
      return next;
    });
  };

  const handleBulkVinMatch = () => {
    const tokens = bulkVinInput
      .split(/[\s,;]+/)
      .map((t) => t.trim().toUpperCase())
      .filter(Boolean);
    if (tokens.length === 0) return;

    const matchedIds: string[] = [];
    const missing: string[] = [];
    tokens.forEach((tok) => {
      const found = availableAtSource.find(
        (v) => v.chassisNumber.toUpperCase() === tok || v.chassisNumber.toUpperCase().endsWith(tok)
      );
      if (found) matchedIds.push(found.vehicleId);
      else missing.push(tok);
    });

    setSelectedIds((prev) => {
      const next = new Set(prev);
      matchedIds.forEach((id) => next.add(id));
      return next;
    });

    if (matchedIds.length > 0) {
      toast.success(`Selected ${matchedIds.length} matching AVAILABLE chassis.`);
    }
    if (missing.length > 0) {
      toast.error(`Not available at source: ${missing.slice(0, 4).join(", ")}${missing.length > 4 ? "..." : ""}`);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedVehicles.length === 0) {
      toast.error("Please select at least one vehicle to dispatch.");
      return;
    }

    const ok = await onDispatch({
      destinationKind: destKind,
      fromBranchId,
      toBranchId: destKind === "BRANCH_INTERNAL" || destKind === "BRANCH_REMOTE" ? toBranchId : undefined,
      toSubDealerId: destKind === "YBC_SUB_DEALER" || destKind === "OTHER_DEALER" ? activeDealerId : undefined,
      vehicleIds: selectedVehicles.map((v) => v.vehicleId),
      dispatchDate,
      transporterName,
      vehicleRegNo,
      driverPhone,
      remarks,
    });
    if (ok) {
      setSelectedIds(new Set());
      onCancel();
    }
  };

  const isBranchMove = destKind === "BRANCH_INTERNAL" || destKind === "BRANCH_REMOTE";

  return (
    <form onSubmit={handleSubmit} className="bg-white p-4 sm:p-6 rounded-2xl border border-blue-200 shadow-sm space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <Truck className="w-5 h-5 text-blue-600" />
          <h3 className="text-base sm:text-lg font-bold text-slate-900">
            Bulk Batch Transfer Dispatch
          </h3>
        </div>
        <button type="button" onClick={onCancel} className="text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer">
          Cancel
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {DEST_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => handleDestKindChange(t.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer transition-all ${
              destKind === t.id
                ? "bg-blue-600 text-white border-blue-600 shadow-xs"
                : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
            }`}
          >
            {t.label} <span className="opacity-75 font-normal">({t.hint})</span>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 bg-slate-50 p-4 rounded-2xl border border-slate-200">
        <CustomDropdown
          label="Source Branch (From)"
          value={fromBranchId}
          searchable={false}
          onChange={(val) => {
            setFromBranchId(val);
            setSelectedIds(new Set());
            if (destKind === "BRANCH_INTERNAL" && val === toBranchId) {
              const other = localBranches.find((b) => b.branchId !== val);
              if (other) setToBranchId(other.branchId);
            }
          }}
          options={localBranches.map((b) => ({ value: b.branchId, label: `${b.branchName} (${b.branchCode})` }))}
        />

        {isBranchMove ? (
          <CustomDropdown
            label={destKind === "BRANCH_REMOTE" ? "Remote Branch (Separate DB)" : "Destination Branch"}
            value={toBranchId}
            searchable={false}
            onChange={setToBranchId}
            options={(destKind === "BRANCH_REMOTE"
              ? remoteBranches
              : localBranches.filter((b) => b.branchId !== fromBranchId)
            ).map((b) => ({
              value: b.branchId,
              label: `${b.branchName} (${b.branchCode})`,
              subLabel: b.isRemoteDb ? "Remote DB" : "Same DB",
            }))}
          />
        ) : (
          <CustomDropdown
            label="Destination Dealer"
            value={activeDealerId}
            onChange={setToSubDealerId}
            options={eligibleDealers.map((d) => ({
              value: d.subDealerId,
              label: d.dealerName,
              subLabel: `${d.dealerCode} - ${d.rtoZone}`,
            }))}
          />
        )}

        <CustomDatePicker id="transfer-dispatch-date" label="Dispatch Date" value={dispatchDate} onChange={setDispatchDate} />

        <div>
          <label className="text-xs font-semibold text-slate-700 block mb-1">Truck / Reg No</label>
          <input
            type="text"
            value={vehicleRegNo}
            onChange={(e) => setVehicleRegNo(e.target.value.toUpperCase())}
            placeholder="e.g. TN-23-AX-4412"
            className="w-full h-10 px-3 bg-white border border-slate-300 rounded-xl text-xs font-mono font-bold"
          />
        </div>

        <div>
          <label className="text-xs font-semibold text-slate-700 block mb-1">Transporter / Driver</label>
          <input
            type="text"
            value={transporterName}
            onChange={(e) => setTransporterName(e.target.value)}
            placeholder="Driver or agency name"
            className="w-full h-10 px-3 bg-white border border-slate-300 rounded-xl text-xs"
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-700 block mb-1">Driver Mobile</label>
          <input
            type="text"
            value={driverPhone}
            onChange={(e) => setDriverPhone(e.target.value)}
            placeholder="+91 9..."
            className="w-full h-10 px-3 bg-white border border-slate-300 rounded-xl text-xs font-mono"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="text-xs font-semibold text-slate-700 block mb-1">Remarks</label>
          <input
            type="text"
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            placeholder="Dispatch notes..."
            className="w-full h-10 px-3 bg-white border border-slate-300 rounded-xl text-xs"
          />
        </div>
      </div>

      {!isBranchMove && (
        <div className="flex items-center gap-2 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
          <ShieldOff className="w-4 h-4 text-amber-600 shrink-0" />
          <span>
            <strong>Dealer Folder Transfer (syncToMmc: false):</strong> Moves vehicles to{" "}
            <strong>WITH_DEALER</strong> and updates dealer folder stock without pushing to MMC.
          </span>
        </div>
      )}

      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-sm font-bold text-slate-900">
            Select AVAILABLE Stock ({availableAtSource.length} units at source &bull;{" "}
            <span className="text-blue-700">{selectedVehicles.length} selected</span>)
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowVinPaste((p) => !p)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
            >
              <ClipboardPaste className="w-3.5 h-3.5 text-blue-600" />
              <span>Paste Bulk VINs</span>
            </button>
            <button
              type="button"
              onClick={selectAllVisible}
              disabled={filteredAvailable.length === 0}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-xs font-bold text-blue-700 cursor-pointer"
            >
              <CheckSquare className="w-3.5 h-3.5" />
              <span>Select Visible ({filteredAvailable.length})</span>
            </button>
            {selectedVehicles.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedIds(new Set())}
                className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-600 cursor-pointer"
              >
                Clear ({selectedVehicles.length})
              </button>
            )}
          </div>
        </div>

        {showVinPaste && (
          <div className="p-3 bg-blue-50/50 border border-blue-200 rounded-xl flex flex-col sm:flex-row gap-2">
            <textarea
              rows={2}
              value={bulkVinInput}
              onChange={(e) => setBulkVinInput(e.target.value)}
              placeholder="Paste full Chassis Nos or last 6 digits separated by space, comma, or newline..."
              className="flex-1 p-2 text-xs font-mono bg-white border border-slate-300 rounded-lg"
            />
            <button
              type="button"
              onClick={handleBulkVinMatch}
              className={`px-4 py-2 text-xs font-bold rounded-xl shrink-0 ${BUTTON_VARIANTS.primary}`}
            >
              Match &amp; Select
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search VIN, engine, model..."
              className="w-full h-9 pl-8 pr-3 bg-slate-50 border border-slate-200 rounded-xl text-xs"
            />
          </div>
          <CustomDropdown value={modelFilter} onChange={setModelFilter} options={modelOptions} searchable={false} />
          <CustomDropdown value={colorFilter} onChange={setColorFilter} options={colorOptions} searchable={false} />
        </div>

        <div className="border border-slate-200 rounded-2xl overflow-x-auto max-h-72 overflow-y-auto">
          <table className="w-full text-left text-xs min-w-[700px]">
            <thead className="bg-slate-50 text-[10px] font-bold text-slate-500 uppercase sticky top-0 border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-3 w-10 text-center">Pick</th>
                <th className="py-2.5 px-3">Chassis No (VIN)</th>
                <th className="py-2.5 px-3">Engine No</th>
                <th className="py-2.5 px-3">Model / Code</th>
                <th className="py-2.5 px-3">Color</th>
                <th className="py-2.5 px-3 text-right">Wholesale / Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredAvailable.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    No AVAILABLE vehicles match this filter at {fromBranchId}.
                  </td>
                </tr>
              ) : (
                filteredAvailable.map((v) => {
                  const checked = selectedIds.has(v.vehicleId);
                  const rate = resolveVehicleWholesaleRate(v, pricingModels);
                  return (
                    <tr
                      key={v.vehicleId}
                      onClick={() => toggleVehicle(v.vehicleId)}
                      className={`cursor-pointer transition-colors ${
                        checked ? "bg-blue-50/70" : "hover:bg-slate-50"
                      }`}
                    >
                      <td className="py-2 px-3 text-center">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleVehicle(v.vehicleId)}
                          onClick={(e) => e.stopPropagation()}
                          className="w-4 h-4 accent-blue-600 cursor-pointer"
                        />
                      </td>
                      <td className="py-2 px-3 font-mono font-bold text-blue-900">{v.chassisNumber}</td>
                      <td className="py-2 px-3 font-mono text-slate-700">{v.engineNumber}</td>
                      <td className="py-2 px-3">
                        <span className="font-semibold text-slate-900">{v.modelName}</span>{" "}
                        <span className="text-[10px] font-mono text-slate-500">{v.modelCode}</span>
                      </td>
                      <td className="py-2 px-3 text-slate-700">{v.colorName}</td>
                      <td className="py-2 px-3 text-right font-mono font-bold text-slate-900">
                        ₹{formatInr(rate)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-100">
        <div className="text-xs text-slate-600">
          Batch Total: <strong className="text-slate-900">{selectedVehicles.length} vehicle(s)</strong> &bull;
          Value: <strong className="text-blue-700 font-mono">₹{formatInr(totalWholesale)}</strong>
        </div>
        <button
          type="submit"
          disabled={isSubmitting || selectedVehicles.length === 0}
          className={`flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-semibold rounded-xl disabled:opacity-50 cursor-pointer ${BUTTON_VARIANTS.primary}`}
        >
          <Send className="w-4 h-4" />
          <span>
            {isSubmitting
              ? "Locking & Dispatching..."
              : `Confirm & Dispatch (${selectedVehicles.length})`}
          </span>
        </button>
      </div>
    </form>
  );
};

