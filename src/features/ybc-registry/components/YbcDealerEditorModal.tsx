"use client";

import React, { useState } from "react";
import { ShieldOff } from "lucide-react";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import { DEALERSHIP_BRANCHES } from "@/core/config";
import { BUTTON_VARIANTS } from "@/shared/ui/buttonStyles";
import { Modal } from "@/shared/ui/Modal";
import {
  SubDealerInput,
  SubDealerRecord,
  SubDealerType,
} from "../ybcRegistry.schema";

interface YbcDealerEditorModalProps {
  isOpen: boolean;
  initialDealer?: SubDealerRecord | null;
  defaultBranchId: string;
  isSaving: boolean;
  onClose: () => void;
  onSave: (input: SubDealerInput, existing?: SubDealerRecord | null) => Promise<boolean>;
}

export const YbcDealerEditorModal: React.FC<YbcDealerEditorModalProps> = ({
  isOpen,
  initialDealer,
  defaultBranchId,
  isSaving,
  onClose,
  onSave,
}) => {
  const fallbackBranch =
    defaultBranchId && defaultBranchId !== "ALL"
      ? defaultBranchId
      : DEALERSHIP_BRANCHES[0].branchId;

  const [dealerCode, setDealerCode] = useState(initialDealer?.dealerCode || "");
  const [dealerName, setDealerName] = useState(initialDealer?.dealerName || "");
  const [dealerType, setDealerType] = useState<SubDealerType>(
    initialDealer?.dealerType || "YBC_SUB_DEALER"
  );
  const [parentBranchId, setParentBranchId] = useState(
    initialDealer?.parentBranchId || fallbackBranch
  );
  const [city, setCity] = useState(initialDealer?.city || "");
  const [rtoZone, setRtoZone] = useState(initialDealer?.rtoZone || "");
  const [contactPerson, setContactPerson] = useState(initialDealer?.contactPerson || "");
  const [mobile, setMobile] = useState(initialDealer?.mobile || "");
  const [address, setAddress] = useState(initialDealer?.address || "");
  const [enableYbcLedger, setEnableYbcLedger] = useState(
    initialDealer ? initialDealer.enableYbcLedger : true
  );
  const [openingBalance, setOpeningBalance] = useState(
    initialDealer?.openingBalance ?? 0
  );
  const [openingStock, setOpeningStock] = useState(
    initialDealer?.stockFolderSummary?.openStock ?? 0
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dealerCode.trim() || !dealerName.trim()) return;
    const ok = await onSave(
      {
        subDealerId: initialDealer?.subDealerId,
        dealerCode,
        dealerName,
        dealerType,
        parentBranchId,
        city,
        rtoZone,
        contactPerson,
        mobile,
        address,
        enableYbcLedger,
        openingBalance,
        openingStock,
      },
      initialDealer
    );
    if (ok) onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      title={
        initialDealer
          ? `Edit ${initialDealer.dealerName}`
          : "Add YBC Sub-Dealer / External Dealer"
      }
      maxWidthClass="max-w-3xl"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          <div>
            <label className="text-sm font-semibold text-slate-700 block mb-1">
              Dealer Code *
            </label>
            <input
              type="text"
              required
              value={dealerCode}
              onChange={(e) => setDealerCode(e.target.value.toUpperCase())}
              placeholder="e.g. AMBUR / PS-HOSUR"
              className="w-full h-10 px-3 bg-white border border-slate-300 hover:border-slate-400 rounded-xl text-sm font-medium text-slate-800 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="text-sm font-semibold text-slate-700 block mb-1">
              Dealer / Agency Name *
            </label>
            <input
              type="text"
              required
              value={dealerName}
              onChange={(e) => setDealerName(e.target.value)}
              placeholder="e.g. Muthu Auto Agency - Ambur"
              className="w-full h-10 px-3 bg-white border border-slate-300 hover:border-slate-400 rounded-xl text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
            />
          </div>

          <CustomDropdown
            label="Dealer Type"
            value={dealerType}
            onChange={(val) => {
              const next = val as SubDealerType;
              setDealerType(next);
              setEnableYbcLedger(next === "YBC_SUB_DEALER");
            }}
            options={[
              { value: "YBC_SUB_DEALER", label: "YBC Sub-Dealer", subLabel: "Ledger Active" },
              { value: "OTHER_DEALER", label: "Other External Dealer", subLabel: "Folder Only" },
            ]}
          />

          <CustomDropdown
            label="Parent Servicing Branch"
            value={parentBranchId}
            onChange={setParentBranchId}
            options={DEALERSHIP_BRANCHES.map((b) => ({
              value: b.branchId,
              label: `${b.branchName} (${b.branchCode})`,
            }))}
          />

          <div>
            <label className="text-sm font-semibold text-slate-700 block mb-1">
              RTO Zone
            </label>
            <input
              type="text"
              value={rtoZone}
              onChange={(e) => setRtoZone(e.target.value)}
              placeholder="e.g. Vaniyambadi / Ambur"
              className="w-full h-10 px-3 bg-white border border-slate-300 hover:border-slate-400 rounded-xl text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
            />
          </div>

          <div>
            <label className="text-sm font-semibold text-slate-700 block mb-1">City</label>
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="e.g. Ambur"
              className="w-full h-10 px-3 bg-white border border-slate-300 hover:border-slate-400 rounded-xl text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
            />
          </div>

          <div>
            <label className="text-sm font-semibold text-slate-700 block mb-1">
              Contact Person
            </label>
            <input
              type="text"
              value={contactPerson}
              onChange={(e) => setContactPerson(e.target.value)}
              placeholder="e.g. A. Muthu"
              className="w-full h-10 px-3 bg-white border border-slate-300 hover:border-slate-400 rounded-xl text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
            />
          </div>

          <div>
            <label className="text-sm font-semibold text-slate-700 block mb-1">
              Mobile Number
            </label>
            <input
              type="text"
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              placeholder="+91 94432 ..."
              className="w-full h-10 px-3 bg-white border border-slate-300 hover:border-slate-400 rounded-xl text-sm font-medium text-slate-800 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 bg-slate-50 p-4 rounded-2xl border border-slate-200">
          <div>
            <label className="text-sm font-semibold text-slate-700 block mb-1">
              Opening Balance (₹)
            </label>
            <input
              type="number"
              step="0.01"
              value={openingBalance}
              onChange={(e) => setOpeningBalance(Number(e.target.value))}
              className="w-full h-10 px-3 bg-white border border-slate-300 hover:border-slate-400 rounded-xl text-sm font-medium text-slate-800 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
            />
            <span className="text-xs text-slate-500 mt-1 block">
              + Advance / - Due Payable
            </span>
          </div>

          <div>
            <label className="text-sm font-semibold text-slate-700 block mb-1">
              Opening Folder Stock
            </label>
            <input
              type="number"
              min={0}
              disabled={Boolean(initialDealer)}
              value={openingStock}
              onChange={(e) => setOpeningStock(Number(e.target.value))}
              className="w-full h-10 px-3 bg-white disabled:bg-slate-100 border border-slate-300 rounded-xl text-sm font-medium text-slate-800 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
            />
          </div>

          <div className="flex items-center">
            <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={dealerType === "YBC_SUB_DEALER" && enableYbcLedger}
                disabled={dealerType !== "YBC_SUB_DEALER"}
                onChange={(e) => setEnableYbcLedger(e.target.checked)}
                className="w-4 h-4 rounded accent-blue-600"
              />
              <span>Enable YBC Financial Ledger</span>
            </label>
          </div>
        </div>

        <input
          type="text"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="Optional showroom / outlet address..."
          className="w-full h-10 px-3 bg-white border border-slate-300 rounded-xl text-sm font-medium text-slate-800 placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
        />

        <div className="flex items-center gap-2.5 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
          <ShieldOff className="w-4 h-4 text-amber-600 shrink-0" />
          <span>
            <strong>MMC Sync Locked Off:</strong> External &amp; YBC dealer transfers stay strictly in Inventory Transfer Register, Dealer Folders, and YBC Ledger (never pushed to MMC).
          </span>
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className={`px-4 py-2 text-sm font-medium rounded-xl ${BUTTON_VARIANTS.secondary}`}
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className={`px-5 py-2 text-sm font-medium rounded-xl ${BUTTON_VARIANTS.primary}`}
          >
            {isSaving
              ? "Saving to Firestore..."
              : initialDealer
              ? "Update Sub-Dealer"
              : "Save Sub-Dealer"}
          </button>
        </div>
      </form>
    </Modal>
  );
};

