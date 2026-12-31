"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  CheckSquare,
  ClipboardPaste,
  RotateCcw,
  Search,
  Send,
  ShieldOff,
  Truck,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import { CustomDatePicker } from "@/components/ui/CustomDatePicker";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import {
  getBranchById,
  getInwardReceivingBranches,
  getLocalDealershipBranches,
  getRemoteDealershipBranches,
} from "@/core/config";
import { useStockClassification } from "@/features/branch-stock";
import { SubDealerInput, SubDealerRecord } from "@/features/ybc-registry";
import { BUTTON_VARIANTS } from "@/shared/ui/buttonStyles";
import { PaginationBar } from "@/shared/ui/PaginationBar";
import { formatInr, roundInr } from "@/shared/utils/currency";
import { matchesFlexibleQuery } from "@/shared/utils/search";
import { VehicleRecord } from "@/types/inventory";
import { DispatchBatchTransferInput, TransferDestinationKind } from "../transfers.schema";
import { resolveVehicleWholesaleRate } from "../transfers.service";
import {
  createEmptyDealerDraft,
  InlineDealerDraft,
  InlineDealerFieldErrors,
  InlineExternalDealerForm,
  OTHER_DEALER_OPTION,
  validateInlineDealerDraft,
} from "./InlineExternalDealerForm";

interface BulkTransferFormProps {
  selectedBranch: string;
  vehicles: VehicleRecord[];
  subDealers: SubDealerRecord[];
  isSavingDealer?: boolean;
  preSelectedVehicle?: VehicleRecord | null;
  isSubmitting: boolean;
  onCreateDealer?: (input: SubDealerInput) => Promise<SubDealerRecord | null>;
  onCancel: () => void;
  onDispatch: (input: DispatchBatchTransferInput) => Promise<boolean>;
}

function formatShortModelLabel(name: string): string {
  return name.replace(/^YAMAHA(?:\s*[-–—]\s*|\s+)/i, "").trim() || name;
}

const DEST_TABS: { id: TransferDestinationKind; label: string; hint: string }[] = [
  { id: "BRANCH_INTERNAL", label: "Tirupattur Branch", hint: "" },
  { id: "BRANCH_REMOTE", label: "Tiruvannamalai HQ", hint: "" },
  { id: "YBC_SUB_DEALER", label: "YBC Sub-Dealer", hint: "" },
];

export const BulkTransferForm: React.FC<BulkTransferFormProps> = ({
  selectedBranch,
  vehicles,
  subDealers,
  isSavingDealer = false,
  preSelectedVehicle,
  isSubmitting,
  onCreateDealer,
  onCancel,
  onDispatch,
}) => {
  const localBranches = getLocalDealershipBranches();
  const remoteBranches = getRemoteDealershipBranches();
  const hqBranches = getInwardReceivingBranches();
  const fromBranchId = preSelectedVehicle?.branchId || hqBranches[0].branchId;
  const activeSourceBranch = getBranchById(fromBranchId);

  const orderedLocalBranches = [
    ...localBranches.filter((b) => b.branchCode === "TPT" || b.branchId === "BR001"),
    ...localBranches.filter((b) => b.branchCode !== "TPT" && b.branchId !== "BR001"),
  ];

  const [destKind, setDestKind] = useState<TransferDestinationKind>("BRANCH_INTERNAL");
  const [toBranchId, setToBranchId] = useState(
    localBranches.find((b) => b.branchCode === "TPT" || b.branchId === "BR001")?.branchId ||
      localBranches[0].branchId
  );
  const [toSubDealerId, setToSubDealerId] = useState(subDealers[0]?.subDealerId || "");
  const [isAddingDealer, setIsAddingDealer] = useState(false);
  const [dealerDraft, setDealerDraft] = useState<InlineDealerDraft>(() =>
    createEmptyDealerDraft("YBC_SUB_DEALER")
  );
  const [dealerErrors, setDealerErrors] = useState<InlineDealerFieldErrors>({});
  const [dispatchDate, setDispatchDate] = useState(new Date().toISOString().split("T")[0]);
  const [transporterName, setTransporterName] = useState("");
  const [vehicleRegNo, setVehicleRegNo] = useState("");
  const [driverPhone, setDriverPhone] = useState("");
  const [remarks, setRemarks] = useState("");

  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    () => new Set(preSelectedVehicle ? [preSelectedVehicle.vehicleId] : [])
  );
  const [manualYbcPrices, setManualYbcPrices] = useState<Record<string, string>>({});
  const [bulkYbcPriceInput, setBulkYbcPriceInput] = useState("");
  const [modelFilter, setModelFilter] = useState("ALL");
  const [colorFilter, setColorFilter] = useState("ALL");
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [bulkVinInput, setBulkVinInput] = useState("");
  const [showVinPaste, setShowVinPaste] = useState(false);
  const { isVehicleFreeAvailable, isVehicleReserved, isVehicleReturned } =
    useStockClassification(true);

  const availableAtSource = useMemo(
    () =>
      vehicles.filter(
        (v) => v.branchId === fromBranchId && isVehicleFreeAvailable(v)
      ),
    [vehicles, fromBranchId, isVehicleFreeAvailable]
  );

  const excludedStats = useMemo(() => {
    const rawAvail = vehicles.filter(
      (v) => v.branchId === fromBranchId && v.status === "AVAILABLE"
    );
    return {
      reserved: rawAvail.filter((v) => isVehicleReserved(v)).length,
      returned: rawAvail.filter((v) => isVehicleReturned(v)).length,
    };
  }, [vehicles, fromBranchId, isVehicleReserved, isVehicleReturned]);

  const modelOptions = useMemo(() => {
    const names = Array.from(
      new Set(availableAtSource.map((v) => v.modelName?.trim()).filter(Boolean))
    ).sort((a, b) => formatShortModelLabel(a).localeCompare(formatShortModelLabel(b)));
    return [
      { value: "ALL", label: "All Models" },
      ...names.map((name) => ({ value: name, label: formatShortModelLabel(name) })),
    ];
  }, [availableAtSource]);

  const colorOptions = useMemo(() => {
    const pool =
      modelFilter === "ALL"
        ? availableAtSource
        : availableAtSource.filter(
            (v) => v.modelName?.trim().toLowerCase() === modelFilter.toLowerCase()
          );
    const colors = Array.from(
      new Set(pool.map((v) => v.colorName?.trim()).filter(Boolean))
    ).sort((a, b) => a.localeCompare(b));
    return [
      { value: "ALL", label: "All Colors" },
      ...colors.map((c) => ({ value: c, label: c })),
    ];
  }, [availableAtSource, modelFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, modelFilter, colorFilter, fromBranchId]);

  const filteredAvailable = useMemo(() => {
    return availableAtSource.filter((v) => {
      if (
        modelFilter !== "ALL" &&
        v.modelName?.trim().toLowerCase() !== modelFilter.toLowerCase()
      ) {
        return false;
      }
      if (
        colorFilter !== "ALL" &&
        v.colorName?.trim().toLowerCase() !== colorFilter.toLowerCase()
      ) {
        return false;
      }
      if (!searchTerm.trim()) return true;
      const rate = resolveVehicleWholesaleRate(v);
      return matchesFlexibleQuery(
        searchTerm,
        v.chassisNumber,
        v.engineNumber,
        v.modelName,
        v.modelCode,
        v.colorName,
        v.supplierInvoiceNo,
        formatInr(rate)
      );
    });
  }, [availableAtSource, modelFilter, colorFilter, searchTerm]);

  const isStockFiltered =
    modelFilter !== "ALL" || colorFilter !== "ALL" || searchTerm.trim() !== "";

  const resetStockFilters = () => {
    setSearchTerm("");
    setModelFilter("ALL");
    setColorFilter("ALL");
  };

  const totalPages = Math.max(1, Math.ceil(filteredAvailable.length / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const paginatedAvailable = filteredAvailable.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );
  const allOnPageSelected =
    paginatedAvailable.length > 0 &&
    paginatedAvailable.every((v) => selectedIds.has(v.vehicleId));

  const toggleCurrentPageSelection = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allOnPageSelected) {
        paginatedAvailable.forEach((v) => next.delete(v.vehicleId));
      } else {
        paginatedAvailable.forEach((v) => next.add(v.vehicleId));
      }
      return next;
    });
  };

  const eligibleDealers = useMemo(() => subDealers, [subDealers]);

  const activeDealerId = useMemo(() => {
    if (eligibleDealers.some((d) => d.subDealerId === toSubDealerId)) return toSubDealerId;
    return eligibleDealers[0]?.subDealerId || "";
  }, [eligibleDealers, toSubDealerId]);

  const selectedVehicles = useMemo(
    () => availableAtSource.filter((v) => selectedIds.has(v.vehicleId)),
    [availableAtSource, selectedIds]
  );

  const getEffectiveYbcPrice = (v: VehicleRecord): number => {
    const raw = manualYbcPrices[v.vehicleId];
    if (raw !== undefined && raw.trim() !== "") {
      const parsed = Number(raw);
      if (Number.isFinite(parsed) && parsed >= 0) return roundInr(parsed);
    }
    return resolveVehicleWholesaleRate(v);
  };

  const totalWholesale = useMemo(
    () =>
      roundInr(
        selectedVehicles.reduce((sum, v) => sum + getEffectiveYbcPrice(v), 0)
      ),
    [selectedVehicles, manualYbcPrices]
  );

  const handleApplyBulkYbcPrice = () => {
    const val = bulkYbcPriceInput.trim();
    const parsed = Number(val);
    if (!val || !Number.isFinite(parsed) || parsed < 0) {
      toast.error("Enter a valid YBC price amount.");
      return;
    }
    const next: Record<string, string> = { ...manualYbcPrices };
    selectedVehicles.forEach((v) => {
      next[v.vehicleId] = String(Math.round(parsed));
    });
    setManualYbcPrices(next);
    toast.success(`Applied YBC price ₹${formatInr(parsed)} to ${selectedVehicles.length} selected unit(s).`);
  };

  const handleDestKindChange = (kind: TransferDestinationKind) => {
    setDestKind(kind);
    setIsAddingDealer(false);
    setDealerErrors({});
    if (kind === "BRANCH_REMOTE") {
      setToBranchId(remoteBranches[0]?.branchId || "BR-TVM");
    } else if (kind === "BRANCH_INTERNAL") {
      setToBranchId(orderedLocalBranches[0]?.branchId || "BR001");
    }
  };

  const openInlineDealerForm = (typedQuery?: string) => {
    setDealerDraft(createEmptyDealerDraft("YBC_SUB_DEALER", typedQuery || "", subDealers));
    setDealerErrors({});
    setIsAddingDealer(true);
  };

  const handleSaveInlineDealer = async (): Promise<SubDealerRecord | null> => {
    const validationErrors = validateInlineDealerDraft(dealerDraft, subDealers);
    if (Object.keys(validationErrors).length > 0) {
      setDealerErrors(validationErrors);
      toast.error("Please fill in the new dealer details correctly.");
      return null;
    }
    if (!onCreateDealer) {
      toast.error("Saving new dealers is unavailable.");
      return null;
    }

    const cleanCity = dealerDraft.city.trim();
    const saved = await onCreateDealer({
      dealerCode: dealerDraft.dealerCode.trim().toUpperCase(),
      dealerName: dealerDraft.dealerName.trim(),
      dealerType: dealerDraft.dealerType,
      parentBranchId: fromBranchId,
      city: cleanCity,
      rtoZone: dealerDraft.rtoZone.trim() || cleanCity,
      contactPerson: dealerDraft.contactPerson.trim(),
      mobile: dealerDraft.mobile.trim(),
      enableYbcLedger: dealerDraft.dealerType === "YBC_SUB_DEALER",
      openingBalance: 0,
      openingStock: 0,
    });
    if (!saved) return null;

    setDestKind("YBC_SUB_DEALER");
    setToSubDealerId(saved.subDealerId);
    setIsAddingDealer(false);
    setDealerErrors({});
    return saved;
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

    let resolvedDealerId = activeDealerId;
    if (!isBranchMove) {
      if (isAddingDealer) {
        const saved = await handleSaveInlineDealer();
        if (!saved) return;
        resolvedDealerId = saved.subDealerId;
      } else if (!resolvedDealerId || resolvedDealerId === OTHER_DEALER_OPTION) {
        toast.error("Please select or add a Destination Dealer.");
        return;
      }
    }

    const selectedDealer = subDealers.find((d) => d.subDealerId === resolvedDealerId);
    const resolvedDestKind: TransferDestinationKind = isBranchMove
      ? destKind
      : selectedDealer?.dealerType === "OTHER_DEALER"
      ? "OTHER_DEALER"
      : "YBC_SUB_DEALER";

    const resolvedManualPrices: Record<string, number> = {};
    selectedVehicles.forEach((v) => {
      const raw = manualYbcPrices[v.vehicleId];
      if (raw !== undefined && raw.trim() !== "") {
        const parsed = Number(raw);
        if (Number.isFinite(parsed) && parsed >= 0) {
          resolvedManualPrices[v.vehicleId] = roundInr(parsed);
        }
      }
    });

    const ok = await onDispatch({
      destinationKind: resolvedDestKind,
      fromBranchId,
      toBranchId: isBranchMove ? toBranchId : undefined,
      toSubDealerId: !isBranchMove ? resolvedDealerId : undefined,
      vehicleIds: selectedVehicles.map((v) => v.vehicleId),
      manualYbcPrices: resolvedManualPrices,
      dispatchDate,
      transporterName,
      vehicleRegNo,
      driverPhone,
      remarks,
    });
    if (ok) {
      setSelectedIds(new Set());
      setManualYbcPrices({});
      setBulkYbcPriceInput("");
      onCancel();
    }
  };

  const isBranchMove = destKind === "BRANCH_INTERNAL" || destKind === "BRANCH_REMOTE";
  const canDispatch =
    selectedVehicles.length > 0 && !isSubmitting && !isSavingDealer;

  return (
    <form onSubmit={handleSubmit} className="font-sans bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4 sm:space-y-5">
      <div className="flex items-center justify-between gap-3 pb-3.5 border-b border-slate-100">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <Truck className="w-5 h-5" />
          </span>
          <h3 className="truncate text-base sm:text-lg font-bold text-slate-900">
            Bulk Batch Transfer Dispatch
          </h3>
        </div>
        <button type="button" onClick={onCancel} className="h-9 shrink-0 px-3 rounded-lg text-xs font-bold text-slate-600 bg-slate-50 border border-slate-200 hover:bg-slate-100 hover:text-slate-900 cursor-pointer">
          Cancel
        </button>
      </div>

      <div className="ipad-transfer-destination-tabs grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
        {DEST_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => handleDestKindChange(t.id)}
            className={`min-h-10 w-full px-2.5 sm:px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer transition-all text-center ${
              destKind === t.id
                ? "bg-blue-600 text-white border-blue-600 shadow-xs"
                : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 bg-slate-50 p-3 sm:p-4 rounded-2xl border border-slate-200 items-end">
        <div>
          <label className="min-h-4 text-xs font-semibold text-slate-700 block mb-1.5">
            Source Branch (From)
          </label>
          <div className="w-full h-11 px-3 bg-slate-100/80 border border-slate-300 rounded-xl text-sm font-medium text-slate-800 flex items-center select-none">
            <span className="truncate">
              {activeSourceBranch.branchName} ({activeSourceBranch.branchCode})
            </span>
          </div>
        </div>

        {isBranchMove ? (
          <CustomDropdown
            label={destKind === "BRANCH_REMOTE" ? "Remote Branch (Separate DB)" : "Destination Branch"}
            value={toBranchId}
            searchable={false}
            onChange={setToBranchId}
            options={(destKind === "BRANCH_REMOTE"
              ? remoteBranches
              : orderedLocalBranches
            ).map((b) => ({
              value: b.branchId,
              label: `${b.branchName} (${b.branchCode})`,
              subLabel: b.isRemoteDb ? "Remote DB" : "Same DB",
            }))}
          />
        ) : (
          <div className="space-y-1">
            <CustomDropdown
              label="Destination Dealer"
              value={activeDealerId}
              placeholder="Select YBC Sub-Dealer..."
              searchPlaceholder="Search dealer name, code or RTO..."
              pinnedValues={[OTHER_DEALER_OPTION]}
              onChange={(val, typedQuery) => {
                if (val === OTHER_DEALER_OPTION) {
                  openInlineDealerForm(typedQuery);
                } else {
                  setIsAddingDealer(false);
                  setDealerErrors({});
                  setToSubDealerId(val);
                }
              }}
              options={[
                ...eligibleDealers.map((d) => ({
                  value: d.subDealerId,
                  label: d.dealerName,
                  subLabel: `${d.dealerCode} - ${d.rtoZone || d.city}`,
                })),
                {
                  value: OTHER_DEALER_OPTION,
                  label: "+ Other (Add YBC Sub-Dealer)",
                  subLabel: "New Sub-Dealer",
                },
              ]}
            />
          </div>
        )}

        <CustomDatePicker
          id="transfer-dispatch-date"
          label="Dispatch Date"
          value={dispatchDate}
          onChange={setDispatchDate}
          className="[&>label]:!mb-1.5 [&>label]:!min-h-4 [&>label]:!text-xs [&>button]:!h-11"
        />

        <div>
          <label className="min-h-4 text-xs font-semibold text-slate-700 block mb-1.5">Truck / Reg No</label>
          <input
            type="text"
            value={vehicleRegNo}
            onChange={(e) => setVehicleRegNo(e.target.value.toUpperCase())}
            placeholder="e.g. TN-23-AX-4412"
            className="w-full h-11 px-3 bg-white border border-slate-300 rounded-xl text-xs font-sans font-bold"
          />
        </div>

        <div>
          <label className="min-h-4 text-xs font-semibold text-slate-700 block mb-1.5">Transporter / Driver</label>
          <input
            type="text"
            value={transporterName}
            onChange={(e) => setTransporterName(e.target.value)}
            placeholder="Driver or agency name"
            className="w-full h-11 px-3 bg-white border border-slate-300 rounded-xl text-xs"
          />
        </div>
        <div>
          <label className="min-h-4 text-xs font-semibold text-slate-700 block mb-1.5">Driver Mobile</label>
          <input
            type="text"
            value={driverPhone}
            onChange={(e) => setDriverPhone(e.target.value)}
            placeholder="+91 9..."
            className="w-full h-11 px-3 bg-white border border-slate-300 rounded-xl text-xs font-sans"
          />
        </div>
        <div className="sm:col-span-2 xl:col-span-2">
          <label className="min-h-4 text-xs font-semibold text-slate-700 block mb-1.5">Remarks</label>
          <input
            type="text"
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            placeholder="Dispatch notes..."
            className="w-full h-11 px-3 bg-white border border-slate-300 rounded-xl text-xs"
          />
        </div>
      </div>

      <InlineExternalDealerForm
        isOpen={!isBranchMove && isAddingDealer}
        draft={dealerDraft}
        errors={dealerErrors}
        existingDealers={subDealers}
        isSaving={isSavingDealer}
        onChange={setDealerDraft}
        onClearError={(field) =>
          setDealerErrors((prev) => {
            if (!prev[field]) return prev;
            const next = { ...prev };
            delete next[field];
            return next;
          })
        }
        onSave={() => void handleSaveInlineDealer()}
        onCancel={() => {
          setIsAddingDealer(false);
          setDealerErrors({});
        }}
      />

      {!isBranchMove && (
        <div className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs leading-5 text-amber-900">
          <ShieldOff className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <span className="min-w-0">
            <strong>Dealer Folder Transfer (syncToMmc: false):</strong> Moves vehicles to{" "}
            <strong>WITH_DEALER</strong> and updates dealer folder stock without pushing to MMC.
          </span>
        </div>
      )}

      <div className="space-y-3">
        <div className="ipad-transfer-stock-selection-header flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="ipad-transfer-stock-selection-title text-sm font-bold text-slate-900 leading-5 whitespace-normal flex flex-wrap items-center gap-2">
            <span>
              Select AVAILABLE Stock ({availableAtSource.length} free units at source &bull;{" "}
              <span className="text-blue-700">{selectedVehicles.length} selected</span>)
            </span>
            {(excludedStats.reserved > 0 || excludedStats.returned > 0) && (
              <span className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md">
                Excluded: {excludedStats.reserved} reserved, {excludedStats.returned} returned
              </span>
            )}
          </div>
          <div className="ipad-transfer-stock-selection-actions grid w-full grid-cols-2 items-stretch gap-2 sm:flex sm:w-auto sm:flex-nowrap sm:justify-end sm:gap-2">
            <button
              type="button"
              onClick={() => setShowVinPaste((p) => !p)}
              className="inline-flex h-11 w-full items-center justify-center gap-1.5 px-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 cursor-pointer whitespace-nowrap sm:w-auto sm:px-3"
            >
              <ClipboardPaste className="w-3.5 h-3.5 text-blue-600" />
              <span>Paste Bulk VINs</span>
            </button>
            <button
              type="button"
              onClick={selectAllVisible}
              disabled={filteredAvailable.length === 0}
              className="inline-flex h-11 w-full items-center justify-center gap-1 px-2.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-xs font-bold text-blue-700 cursor-pointer whitespace-nowrap disabled:opacity-50 sm:w-auto sm:px-3"
            >
              <CheckSquare className="w-3.5 h-3.5" />
              <span>Select Visible ({filteredAvailable.length})</span>
            </button>
            {selectedVehicles.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedIds(new Set())}
                className="h-10 px-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-600 cursor-pointer whitespace-nowrap"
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
              className="flex-1 p-2 text-xs font-sans bg-white border border-slate-300 rounded-lg"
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

        <div className="ipad-transfer-stock-filters grid grid-cols-[minmax(0,1.55fr)_minmax(90px,.72fr)_minmax(90px,.72fr)] items-stretch gap-1.5 sm:gap-2">
          <div className="relative h-11 min-w-0">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search VIN, engine, model, code, color..."
              className="w-full h-11 pl-8 pr-2 bg-slate-50 focus:bg-white border border-slate-200 rounded-xl text-xs sm:text-sm font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                title="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="min-w-0">
            <CustomDropdown
              value={modelFilter}
              onChange={(val) => {
                setModelFilter(val);
                setColorFilter("ALL");
              }}
              placeholder="All Models"
              searchPlaceholder="Filter model..."
              pinnedValues={["ALL"]}
              menuAlign="left"
              className="w-full"
              options={modelOptions}
            />
          </div>

          <div className="min-w-0">
            <CustomDropdown
              value={colorFilter}
              onChange={setColorFilter}
              placeholder="All Colors"
              searchPlaceholder="Filter color..."
              pinnedValues={["ALL"]}
              menuAlign="right"
              className="w-full"
              options={colorOptions}
            />
          </div>

        </div>
        {isStockFiltered && (
          <button
            type="button"
            onClick={resetStockFilters}
            className="mt-2 inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-600 hover:bg-rose-100 transition-colors cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        )}

        {selectedVehicles.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50/50 px-3 py-2 text-xs">
            <span className="font-semibold text-blue-900">
              Manual YBC Price: Edit each vehicle row directly, or apply one price to all {selectedVehicles.length} selected unit(s):
            </span>
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                min={0}
                value={bulkYbcPriceInput}
                onChange={(e) => setBulkYbcPriceInput(e.target.value)}
                onWheel={(e) => e.currentTarget.blur()}
                placeholder="₹ YBC Price"
                className="w-32 h-8 px-2.5 rounded-lg border border-blue-200 bg-white text-xs font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
              <button
                type="button"
                onClick={handleApplyBulkYbcPrice}
                className="h-8 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                Apply to Selected
              </button>
            </div>
          </div>
        )}

        <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white">
          <div className="ipad-horizontal-table overflow-x-auto">
            <table className="ipad-transfer-stock-table w-full table-fixed text-left text-xs min-w-[820px]">
              <thead className="bg-slate-50 text-[10px] font-bold text-slate-500 uppercase border-b border-slate-200">
                <tr>
                  <th className="ipad-transfer-select-col w-10 py-2.5 px-3 text-center">
                    <input
                      type="checkbox"
                      checked={allOnPageSelected}
                      disabled={paginatedAvailable.length === 0}
                      onChange={toggleCurrentPageSelection}
                      aria-label="Select all on current page"
                      className="w-4 h-4 accent-blue-600 cursor-pointer align-middle"
                    />
                  </th>
                  <th className="ipad-transfer-chassis-col w-[22%] py-2.5 px-4">Chassis No (VIN)</th>
                  <th className="ipad-transfer-engine-col w-[16%] py-2.5 px-4">Engine No</th>
                  <th className="ipad-transfer-model-col w-[24%] py-2.5 px-4">Model / Code</th>
                  <th className="ipad-transfer-color-col w-[18%] py-2.5 px-4 whitespace-nowrap">Color</th>
                  <th className="ipad-transfer-rate-col w-[20%] py-2.5 px-4 text-right whitespace-nowrap">YBC Price (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedAvailable.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-400">
                      No AVAILABLE vehicles match this filter at {activeSourceBranch.branchName}.
                    </td>
                  </tr>
                ) : (
                  paginatedAvailable.map((v) => {
                    const checked = selectedIds.has(v.vehicleId);
                    const rate = resolveVehicleWholesaleRate(v);
                    return (
                      <tr
                        key={v.vehicleId}
                        onClick={() => toggleVehicle(v.vehicleId)}
                        className={`cursor-pointer transition-colors ${
                          checked ? "bg-blue-50/70" : "hover:bg-slate-50"
                        }`}
                      >
                        <td className="ipad-transfer-select-col py-2 px-3 text-center">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleVehicle(v.vehicleId)}
                            onClick={(e) => e.stopPropagation()}
                            className="w-4 h-4 accent-blue-600 cursor-pointer"
                          />
                        </td>
                        <td className="ipad-transfer-chassis-col py-2 px-3 font-sans font-bold text-blue-900 whitespace-nowrap">{v.chassisNumber}</td>
                        <td className="ipad-transfer-engine-col py-2 px-3 font-sans text-slate-700 whitespace-nowrap">{v.engineNumber}</td>
                        <td className="ipad-transfer-model-col py-2 px-3">
                          <span className="font-semibold text-slate-900" title={v.modelName}>
                            {formatShortModelLabel(v.modelName)}
                          </span>{" "}
                          <span className="text-[10px] font-sans text-slate-500">{v.modelCode}</span>
                        </td>
                        <td className="ipad-transfer-color-col py-2 px-4 whitespace-nowrap text-slate-700">{v.colorName}</td>
                        <td
                          className="ipad-transfer-rate-col py-1.5 px-3 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center justify-end gap-1">
                            <span className="text-[11px] font-semibold text-slate-400">₹</span>
                            <input
                              type="number"
                              min={0}
                              value={
                                manualYbcPrices[v.vehicleId] !== undefined
                                  ? manualYbcPrices[v.vehicleId]
                                  : rate > 0
                                  ? String(rate)
                                  : ""
                              }
                              onChange={(e) =>
                                setManualYbcPrices((prev) => ({
                                  ...prev,
                                  [v.vehicleId]: e.target.value,
                                }))
                              }
                              onWheel={(e) => e.currentTarget.blur()}
                              placeholder="0"
                              aria-label={`YBC Price for ${v.chassisNumber}`}
                              className="w-24 h-8 px-2 text-right font-sans font-bold text-xs text-slate-900 bg-white border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                            />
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
            pageSizeOptions={[5, 10, 20, 50]}
            totalItems={filteredAvailable.length}
            itemLabel="vehicles"
            onPageChange={setCurrentPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setCurrentPage(1);
            }}
          />
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-100">
        <div className="text-xs text-slate-600">
          Batch Total: <strong className="text-slate-900">{selectedVehicles.length} vehicle(s)</strong> &bull;
          Value: <strong className="text-blue-700 font-sans tabular-nums">₹{formatInr(totalWholesale)}</strong>
        </div>
        <button
          type="submit"
          disabled={!canDispatch}
          className={`flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-semibold rounded-xl ${
            canDispatch
              ? BUTTON_VARIANTS.primary
              : "bg-slate-200 text-slate-500 border border-slate-300 shadow-none cursor-not-allowed"
          }`}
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

