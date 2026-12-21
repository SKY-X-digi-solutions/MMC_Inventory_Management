"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { BookOpen, Info, X } from "lucide-react";
import { CustomDatePicker } from "@/components/ui/CustomDatePicker";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import { SubDealerRecord } from "@/features/ybc-registry";
import { BUTTON_VARIANTS } from "@/shared/ui/buttonStyles";
import { formatInr } from "@/shared/utils/currency";
import {
  CreateLedgerEntryInput,
  PaymentMode,
  YbcLedgerTxType,
} from "../accounts.schema";
import { LEDGER_TX_META } from "../accounts.service";

interface LedgerEntryModalProps {
  isOpen: boolean;
  dealers: SubDealerRecord[];
  lockedSubDealerId?: string | null;
  defaultTxType?: YbcLedgerTxType;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (input: CreateLedgerEntryInput) => Promise<boolean>;
}

const ENTRY_TYPES: { value: YbcLedgerTxType; label: string }[] = [
  { value: "PAYMENT_RECEIVED", label: "Payment Received from YBC (Debit)" },
  { value: "SPARES_BILLING", label: "Spares Given to YBC (Credit)" },
  { value: "COUPON", label: "Coupon Entry (Debit)" },
  { value: "OFFER_AMOUNT", label: "Offer Amount Given (Debit)" },
  { value: "SPECIAL_OFFER", label: "Special Offer (Debit)" },
  { value: "DEALER_PAYOUT", label: "Payout / Excess Refund to YBC (Credit)" },
  { value: "VEHICLE_DISPATCH", label: "Vehicle Billed Entry (Credit)" },
  { value: "ADJUSTMENT", label: "Other Adjustment (Debit / Credit)" },
];

/** Client ledger sign: DEBIT (received) increases the balance, CREDIT (billed) reduces it; negative = dealer owes. */
function excelBalanceLabel(v: number): string {
  if (v < 0) return "(Dealer Owes Us)";
  if (v > 0) return "(Dealer Advance)";
  return "(Settled)";
}

const PAYMENT_MODES: { value: PaymentMode; label: string }[] = [
  { value: "BANK_TRANSFER", label: "Bank Transfer (NEFT / RTGS)" },
  { value: "UPI", label: "UPI / QR" },
  { value: "CASH", label: "Cash" },
  { value: "FINANCE_PAYOUT", label: "Finance Payout" },
  { value: "CHEQUE", label: "Cheque" },
  { value: "ADJUSTMENT", label: "Account Credit / Adjustment" },
];

const INPUT_CLASS =
  "box-border w-full h-[42px] px-3.5 bg-white border border-slate-300 hover:border-slate-400 rounded-[10px] text-[14px] font-medium text-slate-800 placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-[border-color,box-shadow,background-color] duration-150 disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed";

const LABEL_CLASS = "block text-[13px] font-medium text-slate-700 leading-snug mb-1.5";

const preventWheel = (e: React.WheelEvent<HTMLInputElement>) => {
  e.currentTarget.blur();
};

export const LedgerEntryModal: React.FC<LedgerEntryModalProps> = ({
  isOpen,
  dealers,
  lockedSubDealerId,
  defaultTxType = "PAYMENT_RECEIVED",
  isSubmitting,
  onClose,
  onSubmit,
}) => {
  const [subDealerId, setSubDealerId] = useState(
    lockedSubDealerId || dealers[0]?.subDealerId || ""
  );
  const [txType, setTxType] = useState<YbcLedgerTxType>(defaultTxType);
  const [direction, setDirection] = useState<"DR" | "CR">("CR");
  const [entryDate, setEntryDate] = useState(new Date().toISOString().slice(0, 10));
  const [amount, setAmount] = useState("");
  const [paymentMode, setPaymentMode] = useState<PaymentMode>("BANK_TRANSFER");
  const [referenceNo, setReferenceNo] = useState("");
  const [description, setDescription] = useState("");
  const [remarks, setRemarks] = useState("");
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

  const selectedDealer = dealers.find((d) => d.subDealerId === subDealerId);
  const meta = LEDGER_TX_META[txType];
  const effectiveSide = txType === "ADJUSTMENT" ? direction : meta.defaultSide;
  const numericAmount = Number(amount) || 0;
  // Stored balance: + = dealer owes. Shown in client Excel sign (negative = dealer owes).
  const currentBal = -(selectedDealer?.currentBalance || 0);
  const projectedBal =
    effectiveSide === "DR" ? currentBal - numericAmount : currentBal + numericAmount;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await onSubmit({
      subDealerId,
      entryDate,
      txType,
      amount: numericAmount,
      direction: txType === "ADJUSTMENT" ? direction : undefined,
      description: description.trim() || meta.label,
      referenceNo: referenceNo.trim() || undefined,
      paymentMode,
      remarks: remarks.trim() || undefined,
    });
    if (ok) onClose();
  };

  if (!isOpen || typeof document === "undefined") return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ybc-ledger-entry-modal-title"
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
              <BookOpen className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2
                id="ybc-ledger-entry-modal-title"
                className="text-[18px] sm:text-[20px] font-semibold text-slate-900 tracking-tight leading-tight truncate"
              >
                New Ledger Entry
              </h2>
              {selectedDealer && (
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
            <div className="min-w-0">
              <label className={LABEL_CLASS}>
                Sub-Dealer / YBC Account <span className="text-rose-500">*</span>
              </label>
              <CustomDropdown
                value={subDealerId}
                onChange={setSubDealerId}
                options={dealers.map((d) => ({
                  value: d.subDealerId,
                  label: `${d.dealerName} (${d.dealerCode})`,
                }))}
                placeholder="Select YBC Sub-Dealer"
              />
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
            <div className="min-w-0">
              <label className={LABEL_CLASS}>
                Entry Type <span className="text-rose-500">*</span>
              </label>
              <CustomDropdown
                value={txType}
                onChange={(v) => setTxType(v as YbcLedgerTxType)}
                options={ENTRY_TYPES}
              />
            </div>

            <div className="min-w-0">
              <label className={LABEL_CLASS}>
                Entry Date <span className="text-rose-500">*</span>
              </label>
              <CustomDatePicker value={entryDate} onChange={setEntryDate} />
            </div>

            {meta.hint && (
              <div className="md:col-span-2 -mt-2 flex items-center gap-1.5 text-[12px] text-slate-500">
                <Info className="w-3.5 h-3.5 text-blue-500 shrink-0" aria-hidden="true" />
                <span>{meta.hint}</span>
              </div>
            )}

            {txType === "ADJUSTMENT" && (
              <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-2 p-1.5 bg-slate-100 rounded-xl border border-slate-200">
                <button
                  type="button"
                  onClick={() => setDirection("CR")}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg text-[12px] sm:text-[12.5px] font-semibold leading-tight cursor-pointer transition-colors ${
                    direction === "CR"
                      ? "bg-white text-emerald-700 shadow-2xs"
                      : "text-slate-600 hover:text-slate-800"
                  }`}
                >
                  Debit (Received — Reduces Dealer Due)
                </button>
                <button
                  type="button"
                  onClick={() => setDirection("DR")}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg text-[12px] sm:text-[12.5px] font-semibold leading-tight cursor-pointer transition-colors ${
                    direction === "DR"
                      ? "bg-white text-rose-700 shadow-2xs"
                      : "text-slate-600 hover:text-slate-800"
                  }`}
                >
                  Credit (Billed — Increases Dealer Due)
                </button>
              </div>
            )}

            <div className="min-w-0">
              <label className={LABEL_CLASS}>
                Amount (₹) — {effectiveSide === "DR" ? "Credit (Billed)" : "Debit (Received)"}{" "}
                <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                required
                min="1"
                step="0.01"
                onWheel={preventWheel}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Enter amount"
                className={`${INPUT_CLASS} tabular-nums font-semibold`}
              />
            </div>

            <div className="min-w-0">
              <label className={LABEL_CLASS}>Payment / Settlement Mode</label>
              <CustomDropdown
                value={paymentMode}
                onChange={(v) => setPaymentMode(v as PaymentMode)}
                options={PAYMENT_MODES}
              />
            </div>

            <div className="min-w-0">
              <label className={LABEL_CLASS}>
                Particulars / Description <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g., Spares Bill #402 / UTR Payment"
                className={INPUT_CLASS}
              />
            </div>

            <div className="min-w-0">
              <label className={LABEL_CLASS}>Bill / UTR / Coupon Ref No (Optional)</label>
              <input
                type="text"
                value={referenceNo}
                onChange={(e) => setReferenceNo(e.target.value)}
                placeholder="e.g., UTR123456 / SP-2026-09"
                className={INPUT_CLASS}
              />
            </div>

            <div className="min-w-0 md:col-span-2">
              <label className={LABEL_CLASS}>Remarks (Optional)</label>
              <input
                type="text"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Additional note for tracking..."
                className={INPUT_CLASS}
              />
            </div>
          </div>

          {selectedDealer && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-[13px] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div className="min-w-0">
                <span className="text-slate-500">Current Balance: </span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  ₹{formatInr(currentBal)} {excelBalanceLabel(currentBal)}
                </span>
              </div>
              <div className="min-w-0">
                <span className="text-slate-500">After Entry: </span>
                <span
                  className={`font-semibold tabular-nums ${
                    projectedBal < 0
                      ? "text-rose-700"
                      : projectedBal > 0
                      ? "text-emerald-700"
                      : "text-slate-900"
                  }`}
                >
                  ₹{formatInr(projectedBal)} {excelBalanceLabel(projectedBal)}
                </span>
              </div>
            </div>
          )}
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
            disabled={isSubmitting || !subDealerId || numericAmount <= 0}
            className={`flex-1 sm:flex-initial h-[40px] px-4 rounded-[10px] text-[13px] font-semibold inline-flex items-center justify-center whitespace-nowrap cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${BUTTON_VARIANTS.primary}`}
          >
            {isSubmitting ? "Saving..." : "Save Ledger Entry"}
          </button>
        </div>
      </form>
    </div>,
    document.body
  );
};

