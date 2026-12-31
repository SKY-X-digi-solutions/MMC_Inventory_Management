"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowDownLeft, ArrowUpRight, CheckCircle2, Info, Plus, X } from "lucide-react";
import { CustomDatePicker } from "@/components/ui/CustomDatePicker";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import { SubDealerRecord } from "@/features/ybc-registry";
import { formatSignedInr } from "@/shared/utils/currency";
import {
  CreateLedgerEntryInput,
  PaymentMode,
  YbcLedgerTxType,
} from "../accounts.schema";
import { LEDGER_TX_META } from "../accounts.service";

export type LedgerEntrySide = "DEBIT" | "CREDIT";

interface LedgerEntryModalProps {
  isOpen: boolean;
  dealers: SubDealerRecord[];
  lockedSubDealerId?: string | null;
  defaultSide?: LedgerEntrySide;
  defaultTxType?: YbcLedgerTxType;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (input: CreateLedgerEntryInput) => Promise<boolean>;
}

/**
 * Separate Debit and Credit entry type lists matching the client Excel ledger polarity:
 * - DEBIT  (orange-yellow): received / coupons / offers / reduces dealer due (stored CR)
 * - CREDIT (blue): billed spares / payout / vehicle billed / increases dealer due (stored DR)
 */
const DEBIT_ENTRY_TYPES: { value: YbcLedgerTxType; label: string }[] = [
  { value: "PAYMENT_RECEIVED", label: "Payment Received from YBC" },
  { value: "COUPON", label: "Coupon Entry" },
  { value: "OFFER_AMOUNT", label: "Offer Amount Given" },
  { value: "SPECIAL_OFFER", label: "Special Offer" },
  { value: "ADJUSTMENT", label: "Other Debit Adjustment" },
];

const CREDIT_ENTRY_TYPES: { value: YbcLedgerTxType; label: string }[] = [
  { value: "SPARES_BILLING", label: "Spares Given to YBC" },
  { value: "DEALER_PAYOUT", label: "Payout / Excess Refund to YBC" },
  { value: "VEHICLE_DISPATCH", label: "Vehicle Billed Entry" },
  { value: "ADJUSTMENT", label: "Other Credit Adjustment" },
];

const PAYMENT_MODES: { value: PaymentMode; label: string }[] = [
  { value: "BANK_TRANSFER", label: "Bank Transfer (NEFT / RTGS)" },
  { value: "UPI", label: "UPI / QR" },
  { value: "CASH", label: "Cash" },
  { value: "FINANCE_PAYOUT", label: "Finance Payout" },
  { value: "CHEQUE", label: "Cheque" },
  { value: "ADJUSTMENT", label: "Account Credit / Adjustment" },
];

/** Client ledger sign: DEBIT (received) increases the balance (+ excess), CREDIT (billed) reduces it (- due). */
function excelBalanceLabel(v: number): string {
  if (v < 0) return "(Dealer Owes Us)";
  if (v > 0) return "(Excess / Advance)";
  return "(Settled)";
}

function resolveInitialSide(
  defaultSide?: LedgerEntrySide,
  defaultTxType?: YbcLedgerTxType
): LedgerEntrySide {
  if (defaultSide) return defaultSide;
  if (defaultTxType) {
    return LEDGER_TX_META[defaultTxType].defaultSide === "DR" ? "CREDIT" : "DEBIT";
  }
  return "DEBIT";
}

function resolveInitialTxType(
  side: LedgerEntrySide,
  defaultTxType?: YbcLedgerTxType
): YbcLedgerTxType {
  const allowed = side === "DEBIT" ? DEBIT_ENTRY_TYPES : CREDIT_ENTRY_TYPES;
  if (defaultTxType && allowed.some((item) => item.value === defaultTxType)) {
    return defaultTxType;
  }
  return side === "DEBIT" ? "PAYMENT_RECEIVED" : "SPARES_BILLING";
}

const preventWheel = (e: React.WheelEvent<HTMLInputElement>) => {
  e.currentTarget.blur();
};

export const LedgerEntryModal: React.FC<LedgerEntryModalProps> = ({
  isOpen,
  dealers,
  lockedSubDealerId,
  defaultSide,
  defaultTxType,
  isSubmitting,
  onClose,
  onSubmit,
}) => {
  const initialSide = resolveInitialSide(defaultSide, defaultTxType);
  const [subDealerId, setSubDealerId] = useState(
    lockedSubDealerId || dealers[0]?.subDealerId || ""
  );
  const [entrySide, setEntrySide] = useState<LedgerEntrySide>(initialSide);
  const [txType, setTxType] = useState<YbcLedgerTxType>(() =>
    resolveInitialTxType(initialSide, defaultTxType)
  );
  const [entryDate, setEntryDate] = useState(new Date().toISOString().slice(0, 10));
  const [amount, setAmount] = useState("");
  const [paymentMode, setPaymentMode] = useState<PaymentMode>("BANK_TRANSFER");
  const [referenceNo, setReferenceNo] = useState("");
  const [description, setDescription] = useState("");
  const [remarks, setRemarks] = useState("");
  const [savedCount, setSavedCount] = useState(0);
  const [workspaceLeftOffset, setWorkspaceLeftOffset] = useState(0);
  const amountInputRef = useRef<HTMLInputElement>(null);
  const addAnotherRef = useRef(false);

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

  const isDebit = entrySide === "DEBIT";
  // Stored polarity: Excel DEBIT (received) = stored CR; Excel CREDIT (billed) = stored DR.
  const storedDirection: "DR" | "CR" = isDebit ? "CR" : "DR";
  const typeOptions = isDebit ? DEBIT_ENTRY_TYPES : CREDIT_ENTRY_TYPES;
  const selectedDealer = dealers.find((d) => d.subDealerId === subDealerId);
  const meta = LEDGER_TX_META[txType];
  const numericAmount = Number(amount) || 0;

  // Stored balance: + = dealer owes. Shown in client Excel sign (+ = excess/advance, - = dealer owes).
  const currentBal = -(selectedDealer?.currentBalance || 0);
  const projectedBal = isDebit ? currentBal + numericAmount : currentBal - numericAmount;

  const labelClass = `block text-[13px] font-medium leading-snug mb-1.5 ${
    isDebit ? "text-amber-950/85" : "text-blue-950/85"
  }`;

  const inputClass = `box-border w-full h-[42px] px-3.5 bg-white border rounded-[10px] text-[14px] font-medium text-slate-800 placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-[border-color,box-shadow,background-color] duration-150 disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed ${
    isDebit
      ? "border-amber-300/80 hover:border-amber-400 focus:ring-amber-500/25 focus:border-amber-500"
      : "border-blue-300/80 hover:border-blue-400 focus:ring-blue-500/20 focus:border-blue-500"
  }`;

  const handleSideSwitch = (nextSide: LedgerEntrySide) => {
    setEntrySide(nextSide);
    const allowed = nextSide === "DEBIT" ? DEBIT_ENTRY_TYPES : CREDIT_ENTRY_TYPES;
    if (!allowed.some((item) => item.value === txType)) {
      setTxType(nextSide === "DEBIT" ? "PAYMENT_RECEIVED" : "SPARES_BILLING");
    }
  };

  const saveEntry = async (keepOpenForAnother: boolean) => {
    if (isSubmitting || !subDealerId || numericAmount <= 0) return;
    const ok = await onSubmit({
      subDealerId,
      entryDate,
      txType,
      amount: numericAmount,
      direction: txType === "ADJUSTMENT" ? storedDirection : undefined,
      description: description.trim() || meta.label,
      referenceNo: referenceNo.trim() || undefined,
      paymentMode,
      remarks: remarks.trim() || undefined,
    });
    if (!ok) return;
    if (keepOpenForAnother) {
      setSavedCount((c) => c + 1);
      setAmount("");
      setReferenceNo("");
      setDescription("");
      setRemarks("");
      window.setTimeout(() => amountInputRef.current?.focus(), 30);
    } else {
      onClose();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const keepOpen = addAnotherRef.current;
    addAnotherRef.current = false;
    await saveEntry(keepOpen);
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
        className={`ybc-dealer-modal ybc-modal-panel mx-auto w-[94vw] sm:w-full sm:max-w-[820px] max-h-[90dvh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden transition-colors duration-200 ${
          isDebit
            ? "bg-[#FFFBEB] border-amber-300 shadow-amber-900/10"
            : "bg-[#EFF6FF] border-blue-300 shadow-blue-900/10"
        }`}
      >
        {/* Pinned Header */}
        <div
          className={`flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b shrink-0 transition-colors duration-200 ${
            isDebit
              ? "bg-amber-100/80 border-amber-200"
              : "bg-blue-100/80 border-blue-200"
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              aria-hidden="true"
              className={`w-9 h-9 rounded-[10px] inline-flex items-center justify-center shrink-0 ${
                isDebit
                  ? "bg-amber-500 text-white shadow-xs"
                  : "bg-blue-600 text-white shadow-xs"
              }`}
            >
              {isDebit ? (
                <ArrowDownLeft className="w-5 h-5" />
              ) : (
                <ArrowUpRight className="w-5 h-5" />
              )}
            </span>
            <div className="min-w-0">
              <h2
                id="ybc-ledger-entry-modal-title"
                className="text-[18px] sm:text-[20px] font-semibold text-slate-900 tracking-tight leading-tight truncate flex items-center gap-2"
              >
                <span>{isDebit ? "New Debit Entry" : "New Credit Entry"}</span>
                <span
                  className={`hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold ${
                    isDebit
                      ? "bg-amber-100 text-amber-800 border border-amber-300"
                      : "bg-blue-100 text-blue-800 border border-blue-300"
                  }`}
                >
                  {isDebit ? "DEBIT" : "CREDIT"}
                </span>
              </h2>
              {selectedDealer && (
                <p className="text-[12.5px] font-medium text-slate-600 leading-tight truncate mt-0.5">
                  {selectedDealer.dealerName} ({selectedDealer.dealerCode})
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-800 hover:bg-white/80 cursor-pointer transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <div
          className={`flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-5 space-y-4 transition-colors duration-200 ${
            isDebit ? "bg-[#FFFBEB]" : "bg-[#EFF6FF]"
          }`}
        >
          {/* Separate Debit / Credit Entry Switcher */}
          <div
            role="tablist"
            aria-label="Ledger entry side"
            className={`grid grid-cols-2 gap-2 p-1.5 rounded-xl border transition-colors duration-200 ${
              isDebit
                ? "bg-amber-100/90 border-amber-200"
                : "bg-blue-100/90 border-blue-200"
            }`}
          >
            <button
              type="button"
              role="tab"
              aria-selected={isDebit}
              onClick={() => handleSideSwitch("DEBIT")}
              className={`min-h-[40px] px-3 py-2 rounded-lg text-[13px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                isDebit
                  ? "bg-amber-500 text-white shadow-sm"
                  : "text-amber-700 hover:bg-amber-50"
              }`}
            >
              <ArrowDownLeft className="w-4 h-4 shrink-0" />
              <span>Debit Entry</span>
              <span className={`hidden sm:inline text-[11px] font-medium ${isDebit ? "text-amber-100" : "text-amber-600/80"}`}>
                (Received)
              </span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={!isDebit}
              onClick={() => handleSideSwitch("CREDIT")}
              className={`min-h-[40px] px-3 py-2 rounded-lg text-[13px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                !isDebit
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-blue-700 hover:bg-blue-50"
              }`}
            >
              <ArrowUpRight className="w-4 h-4 shrink-0" />
              <span>Credit Entry</span>
              <span className={`hidden sm:inline text-[11px] font-medium ${!isDebit ? "text-blue-100" : "text-blue-600/80"}`}>
                (Billed)
              </span>
            </button>
          </div>

          {savedCount > 0 && (
            <div
              className={`rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-semibold ${
                isDebit
                  ? "border-amber-200 bg-amber-50 text-amber-900"
                  : "border-blue-200 bg-blue-50 text-blue-900"
              }`}
            >
              <div className="flex items-center gap-2">
                <CheckCircle2
                  className={`w-4 h-4 shrink-0 ${isDebit ? "text-amber-600" : "text-blue-600"}`}
                />
                <span>
                  Saved {savedCount} ledger {savedCount === 1 ? "entry" : "entries"} — add as many
                  more entries as needed below.
                </span>
              </div>
              <span
                className={`px-2 py-0.5 rounded-full bg-white border tabular-nums shrink-0 ${
                  isDebit
                    ? "border-amber-200 text-amber-700"
                    : "border-blue-200 text-blue-700"
                }`}
              >
                #{savedCount + 1} Next
              </span>
            </div>
          )}

          {!lockedSubDealerId && (
            <div className="min-w-0">
              <label className={labelClass}>
                Sub-Dealer / YBC Account <span className="text-rose-500">*</span>
              </label>
              <CustomDropdown
                value={subDealerId}
                onChange={setSubDealerId}
                searchable
                searchPlaceholder="Search sub-dealer name or code..."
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
              <label className={labelClass}>
                {isDebit ? "Debit Entry Type" : "Credit Entry Type"}{" "}
                <span className="text-rose-500">*</span>
              </label>
              <CustomDropdown
                value={txType}
                onChange={(v) => setTxType(v as YbcLedgerTxType)}
                options={typeOptions}
              />
            </div>

            <div className="min-w-0">
              <label className={labelClass}>
                Entry Date <span className="text-rose-500">*</span>
              </label>
              <CustomDatePicker value={entryDate} onChange={setEntryDate} />
            </div>

            {meta.hint && (
              <div
                className={`md:col-span-2 -mt-2 flex items-center gap-1.5 text-[12px] font-medium ${
                  isDebit ? "text-amber-700" : "text-blue-700"
                }`}
              >
                <Info
                  className={`w-3.5 h-3.5 shrink-0 ${isDebit ? "text-amber-500" : "text-blue-500"}`}
                  aria-hidden="true"
                />
                <span>{meta.hint}</span>
              </div>
            )}

            <div className="min-w-0">
              <label
                className={`block text-[13px] font-semibold leading-snug mb-1.5 ${
                  isDebit ? "text-amber-700" : "text-blue-700"
                }`}
              >
                Amount (₹) — {isDebit ? "Debit (Received)" : "Credit (Billed)"}{" "}
                <span className="text-rose-500">*</span>
              </label>
              <input
                ref={amountInputRef}
                type="number"
                required
                min="1"
                step="0.01"
                onWheel={preventWheel}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder={isDebit ? "Enter debit amount" : "Enter credit amount"}
                className={`${inputClass} tabular-nums font-semibold`}
              />
            </div>

            <div className="min-w-0">
              <label className={labelClass}>Payment / Settlement Mode</label>
              <CustomDropdown
                value={paymentMode}
                onChange={(v) => setPaymentMode(v as PaymentMode)}
                options={PAYMENT_MODES}
              />
            </div>

            <div className="min-w-0">
              <label className={labelClass}>
                Particulars / Description <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={
                  isDebit
                    ? "e.g., UTR Payment / Coupon / Offer"
                    : "e.g., Spares Bill #402 / Payout"
                }
                className={inputClass}
              />
            </div>

            <div className="min-w-0">
              <label className={labelClass}>Bill / UTR / Coupon Ref No (Optional)</label>
              <input
                type="text"
                value={referenceNo}
                onChange={(e) => setReferenceNo(e.target.value)}
                placeholder="e.g., UTR123456 / SP-2026-09"
                className={inputClass}
              />
            </div>

            <div className="min-w-0 md:col-span-2">
              <label className={labelClass}>Remarks (Optional)</label>
              <input
                type="text"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Additional note for tracking..."
                className={inputClass}
              />
            </div>
          </div>

          {selectedDealer && (
            <div
              className={`rounded-xl border bg-white/90 px-4 py-3 text-[13px] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 transition-colors duration-200 ${
                isDebit ? "border-amber-200" : "border-blue-200"
              }`}
            >
              <div className="min-w-0">
                <span className="text-slate-500">Current Balance: </span>
                <span
                  className={`font-semibold tabular-nums ${
                    currentBal < 0
                      ? "text-red-600"
                      : currentBal > 0
                      ? "text-emerald-700"
                      : "text-slate-900"
                  }`}
                >
                  {formatSignedInr(currentBal)} {excelBalanceLabel(currentBal)}
                </span>
              </div>
              <div className="min-w-0">
                <span className="text-slate-500">After Entry: </span>
                <span
                  className={`font-bold tabular-nums ${
                    projectedBal < 0
                      ? "text-red-600"
                      : projectedBal > 0
                      ? "text-emerald-700"
                      : "text-slate-900"
                  }`}
                >
                  {formatSignedInr(projectedBal)} {excelBalanceLabel(projectedBal)}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Pinned Footer */}
        <div
          className={`shrink-0 flex flex-wrap items-center justify-end gap-2.5 px-4 sm:px-6 py-3.5 border-t transition-colors duration-200 ${
            isDebit
              ? "bg-amber-100/70 border-amber-200"
              : "bg-blue-100/70 border-blue-200"
          }`}
        >
          <button
            type="button"
            onClick={onClose}
            className={`flex-1 sm:flex-initial h-[40px] px-4 rounded-[10px] border bg-white text-[13px] font-semibold inline-flex items-center justify-center cursor-pointer transition-colors ${
              isDebit
                ? "border-amber-300 text-amber-900 hover:bg-amber-50"
                : "border-blue-300 text-blue-900 hover:bg-blue-50"
            }`}
          >
            {savedCount > 0 ? `Done (${savedCount} saved)` : "Cancel"}
          </button>
          <button
            type="submit"
            onClick={() => {
              addAnotherRef.current = true;
            }}
            disabled={isSubmitting || !subDealerId || numericAmount <= 0}
            className={`flex-1 sm:flex-initial h-[40px] px-4 rounded-[10px] border text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors disabled:opacity-60 disabled:cursor-not-allowed ${
              isDebit
                ? "border-amber-400 bg-amber-100/80 hover:bg-amber-200/80 text-amber-900"
                : "border-blue-400 bg-blue-100/80 hover:bg-blue-200/80 text-blue-900"
            }`}
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            <span>{isSubmitting ? "Saving..." : "Save & Add Another"}</span>
          </button>
          <button
            type="submit"
            onClick={() => {
              addAnotherRef.current = false;
            }}
            disabled={isSubmitting || !subDealerId || numericAmount <= 0}
            className={`flex-1 sm:flex-initial h-[40px] px-4 rounded-[10px] text-[13px] font-semibold text-white inline-flex items-center justify-center whitespace-nowrap cursor-pointer transition-colors shadow-xs disabled:opacity-60 disabled:cursor-not-allowed ${
              isDebit
                ? "bg-amber-500 hover:bg-amber-600 active:bg-amber-700"
                : "bg-blue-600 hover:bg-blue-700 active:bg-blue-800"
            }`}
          >
            {isSubmitting
              ? "Saving..."
              : isDebit
              ? "Save Debit & Close"
              : "Save Credit & Close"}
          </button>
        </div>
      </form>
    </div>,
    document.body
  );
};
