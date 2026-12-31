"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ShieldOff, UserPlus, X } from "lucide-react";
import toast from "react-hot-toast";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import { DEALERSHIP_BRANCHES } from "@/core/config";
import { BUTTON_VARIANTS } from "@/shared/ui/buttonStyles";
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

const INPUT_CLASS =
  "box-border w-full h-[42px] px-3.5 bg-white border border-slate-300 hover:border-slate-400 rounded-[10px] text-[14px] font-medium text-slate-800 placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-[border-color,box-shadow,background-color] duration-150 disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed";

const LABEL_CLASS = "block text-[13px] font-semibold text-slate-700 leading-snug mb-1.5";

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dealerCode.trim() || !dealerName.trim()) {
      toast.error("Dealer code and dealer name are required.");
      return;
    }
    const digits = mobile.replace(/\D/g, "");
    if (digits.length < 10) {
      toast.error("Please enter a valid mobile number (minimum 10 digits).");
      return;
    }
    if (address.trim().length < 5) {
      toast.error("Showroom / outlet address is required.");
      return;
    }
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
        mobile: mobile.trim(),
        address: address.trim(),
        enableYbcLedger,
        openingBalance,
        openingStock,
      },
      initialDealer
    );
    if (ok) onClose();
  };

  if (!isOpen || typeof document === "undefined") return null;

  const isLedgerToggleDisabled = dealerType !== "YBC_SUB_DEALER";
  const isLedgerChecked = dealerType === "YBC_SUB_DEALER" && enableYbcLedger;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ybc-dealer-modal-title"
      style={
        workspaceLeftOffset > 0
          ? { paddingLeft: `${workspaceLeftOffset + 16}px`, paddingRight: "16px" }
          : undefined
      }
      className="ybc-modal-backdrop fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-4 bg-slate-900/45 backdrop-blur-[3px] overscroll-contain"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="ybc-dealer-modal ybc-modal-panel mx-auto w-[94vw] sm:w-full sm:max-w-[700px] lg:max-w-[850px] max-h-[90dvh] flex flex-col bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
      >
        {/* Pinned Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-slate-200 bg-white shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              aria-hidden="true"
              className="w-9 h-9 rounded-[10px] bg-[#EFF6FF] text-[#2563EB] inline-flex items-center justify-center shrink-0"
            >
              <UserPlus className="w-5 h-5" />
            </span>
            <h2
              id="ybc-dealer-modal-title"
              className="text-[18px] sm:text-[20px] font-semibold text-slate-900 tracking-tight truncate"
            >
              {initialDealer
                ? `Edit ${initialDealer.dealerName}`
                : "Add YBC Sub-Dealer / External Dealer"}
            </h2>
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
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="min-w-0">
              <label className={LABEL_CLASS}>
                Dealer Code <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={dealerCode}
                onChange={(e) => setDealerCode(e.target.value.toUpperCase())}
                placeholder="e.g. AMBUR / PS-HOSUR"
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>

            <div className="min-w-0 md:col-span-1 lg:col-span-2">
              <label className={LABEL_CLASS}>
                Dealer / Agency Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={dealerName}
                onChange={(e) => setDealerName(e.target.value)}
                placeholder="e.g. Muthu Auto Agency - Ambur"
                className={INPUT_CLASS}
              />
            </div>

            <div className="min-w-0">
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
            </div>

            <div className="min-w-0">
              <CustomDropdown
                label="Parent Servicing Branch"
                value={parentBranchId}
                onChange={setParentBranchId}
                options={DEALERSHIP_BRANCHES.map((b) => ({
                  value: b.branchId,
                  label: `${b.branchName} (${b.branchCode})`,
                }))}
              />
            </div>

            <div className="min-w-0">
              <label className={LABEL_CLASS}>RTO Zone</label>
              <input
                type="text"
                value={rtoZone}
                onChange={(e) => setRtoZone(e.target.value)}
                placeholder="e.g. Vaniyambadi / Ambur"
                className={INPUT_CLASS}
              />
            </div>

            <div className="min-w-0">
              <label className={LABEL_CLASS}>City</label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="e.g. Ambur"
                className={INPUT_CLASS}
              />
            </div>

            <div className="min-w-0">
              <label className={LABEL_CLASS}>Contact Person</label>
              <input
                type="text"
                value={contactPerson}
                onChange={(e) => setContactPerson(e.target.value)}
                placeholder="e.g. A. Muthu"
                className={INPUT_CLASS}
              />
            </div>

            <div className="min-w-0">
              <label className={LABEL_CLASS}>
                Mobile Number <span className="text-rose-500">*</span>
              </label>
              <input
                type="tel"
                required
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                placeholder="+91 94432 ..."
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>
          </div>

          {/* Financial Details Section */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-start">
            <div className="min-w-0">
              <label className={LABEL_CLASS}>Opening Balance (₹)</label>
              <input
                type="number"
                step="0.01"
                value={openingBalance}
                onChange={(e) => setOpeningBalance(Number(e.target.value))}
                className={`${INPUT_CLASS} tabular-nums`}
              />
              <span className="text-[11.5px] text-slate-500 mt-1.5 block">
                + Advance / - Due Payable
              </span>
            </div>

            <div className="min-w-0">
              <label className={LABEL_CLASS}>Opening Folder Stock</label>
              <input
                type="number"
                min={0}
                disabled={Boolean(initialDealer)}
                value={openingStock}
                onChange={(e) => setOpeningStock(Number(e.target.value))}
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>

            <div className="min-w-0 flex items-center md:col-span-2 lg:col-span-1 lg:pt-6">
              <div className="w-full h-[42px] px-3 rounded-[10px] bg-white border border-slate-200 flex items-center justify-between gap-3">
                <span className="text-[13px] font-medium text-slate-800 leading-tight">
                  Enable YBC Financial Ledger
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={isLedgerChecked}
                  aria-label="Enable YBC Financial Ledger"
                  disabled={isLedgerToggleDisabled}
                  onClick={() => setEnableYbcLedger((prev) => !prev)}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 ${
                    isLedgerToggleDisabled
                      ? "bg-slate-200 cursor-not-allowed opacity-70"
                      : isLedgerChecked
                      ? "bg-blue-600 cursor-pointer"
                      : "bg-slate-300 cursor-pointer"
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 rounded-full bg-white shadow-xs transition-transform duration-200 ${
                      isLedgerChecked ? "translate-x-6" : "translate-x-1"
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>

          <div className="min-w-0">
            <label className={LABEL_CLASS}>
              Showroom / Outlet Address <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Enter full showroom / outlet address..."
              className={INPUT_CLASS}
            />
          </div>

          <div className="flex items-start gap-2.5 p-3 rounded-[10px] bg-amber-50 border border-amber-200 text-xs text-amber-900">
            <ShieldOff className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <span>
              <strong>MMC Sync Locked Off:</strong> External &amp; YBC dealer transfers stay strictly in Inventory Transfer Register, Dealer Folders, and YBC Ledger (never pushed to MMC).
            </span>
          </div>
        </div>

        {/* Pinned Footer */}
        <div className="flex items-center justify-end gap-2.5 px-4 sm:px-6 py-3.5 border-t border-slate-200 bg-slate-50/70 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className={`h-10 px-4 text-sm font-medium rounded-[10px] ${BUTTON_VARIANTS.secondary}`}
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className={`h-10 px-5 text-sm font-semibold rounded-[10px] ${BUTTON_VARIANTS.primary}`}
          >
            {isSaving
              ? "Saving..."
              : initialDealer
              ? "Update Sub-Dealer"
              : "Save Sub-Dealer"}
          </button>
        </div>
      </form>
    </div>,
    document.body
  );
};

