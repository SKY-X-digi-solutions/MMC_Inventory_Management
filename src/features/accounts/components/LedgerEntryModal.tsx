"use client";

import React, { useState } from "react";
import { CustomDatePicker } from "@/components/ui/CustomDatePicker";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import { SubDealerRecord } from "@/features/ybc-registry";
import { BUTTON_VARIANTS } from "@/shared/ui/buttonStyles";
import { Modal } from "@/shared/ui/Modal";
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

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        selectedDealer
          ? `New Ledger Entry — ${selectedDealer.dealerName}`
          : "Record YBC Ledger Entry"
      }
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        {!lockedSubDealerId && (
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Sub-Dealer / YBC Account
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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Entry Type
            </label>
            <CustomDropdown
              value={txType}
              onChange={(v) => setTxType(v as YbcLedgerTxType)}
              options={ENTRY_TYPES}
            />
            <p className="text-[11px] text-slate-500 mt-1">{meta.hint}</p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Entry Date
            </label>
            <CustomDatePicker value={entryDate} onChange={setEntryDate} />
          </div>
        </div>

        {txType === "ADJUSTMENT" && (
          <div className="flex items-center gap-2 p-1 bg-slate-100 rounded-xl border border-slate-200">
            <button
              type="button"
              onClick={() => setDirection("CR")}
              className={`flex-1 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                direction === "CR" ? "bg-white text-emerald-700 shadow-2xs" : "text-slate-600"
              }`}
            >
              Debit (Received — Reduces Dealer Due)
            </button>
            <button
              type="button"
              onClick={() => setDirection("DR")}
              className={`flex-1 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                direction === "DR" ? "bg-white text-rose-700 shadow-2xs" : "text-slate-600"
              }`}
            >
              Credit (Billed — Increases Dealer Due / Payout)
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Amount (₹) — {effectiveSide === "DR" ? "Credit (Billed)" : "Debit (Received)"}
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
              className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm font-semibold"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Payment / Settlement Mode
            </label>
            <CustomDropdown
              value={paymentMode}
              onChange={(v) => setPaymentMode(v as PaymentMode)}
              options={PAYMENT_MODES}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Particulars / Description
            </label>
            <input
              type="text"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g., Spares Bill #402 / UTR Payment / Festive Offer"
              className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Bill / UTR / Coupon Ref No (Optional)
            </label>
            <input
              type="text"
              value={referenceNo}
              onChange={(e) => setReferenceNo(e.target.value)}
              placeholder="e.g., UTR123456 / SP-2026-09"
              className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Remarks (Optional)
          </label>
          <input
            type="text"
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            placeholder="Additional note for tracking..."
            className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm"
          />
        </div>

        {selectedDealer && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-slate-500">Current Balance: </span>
              <span className="font-bold text-slate-900">
                ₹{formatInr(currentBal)} {excelBalanceLabel(currentBal)}
              </span>
            </div>
            <div>
              <span className="text-slate-500">After Entry: </span>
              <span
                className={`font-bold ${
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

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${BUTTON_VARIANTS.secondary}`}
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting || !subDealerId || numericAmount <= 0}
            className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${BUTTON_VARIANTS.primary}`}
          >
            {isSubmitting ? "Saving..." : "Save Ledger Entry"}
          </button>
        </div>
      </form>
    </Modal>
  );
};

