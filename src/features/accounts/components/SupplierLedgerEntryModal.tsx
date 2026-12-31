"use client";

import React, { useRef, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, CheckCircle2, Plus } from "lucide-react";
import { CustomDatePicker } from "@/components/ui/CustomDatePicker";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import { SUPPLIER_PLANTS } from "@/core/config";
import { useYbcRegistry } from "@/features/ybc-registry";
import { Modal } from "@/shared/ui/Modal";
import {
  CreateSupplierLedgerEntryInput,
  SupplierLedgerPlant,
  SupplierPaymentMode,
} from "../supplierLedger.schema";

export type SupplierEntrySide = "DEBIT" | "CREDIT";

interface SupplierLedgerEntryModalProps {
  isOpen: boolean;
  defaultSide?: SupplierEntrySide;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (input: CreateSupplierLedgerEntryInput) => Promise<boolean>;
}

const DEBIT_ENTRY_TYPES: {
  value: CreateSupplierLedgerEntryInput["txType"];
  label: string;
}[] = [
  { value: "PAYMENT_TO_OEM", label: "Payment to India Yamaha Motors" },
  { value: "CREDIT_NOTE", label: "OEM Credit Note / Scheme Claim" },
  { value: "ADJUSTMENT", label: "Other Debit Adjustment" },
];

const CREDIT_ENTRY_TYPES: {
  value: CreateSupplierLedgerEntryInput["txType"];
  label: string;
}[] = [{ value: "ADJUSTMENT", label: "OEM Bill / Credit Adjustment" }];

const PAYMENT_MODES: { value: SupplierPaymentMode; label: string }[] = [
  { value: "RTGS_NEFT", label: "RTGS / NEFT" },
  { value: "BANK_TRANSFER", label: "Bank Transfer" },
  { value: "CHEQUE", label: "Cheque" },
  { value: "ADJUSTMENT", label: "Adjustment / Credit Note" },
];

const PLANT_OPTIONS = SUPPLIER_PLANTS.map((p) => ({
  value: p.plantLocation,
  label: p.label,
}));

const preventWheel = (e: React.WheelEvent<HTMLInputElement>) => {
  e.currentTarget.blur();
};

export const SupplierLedgerEntryModal: React.FC<SupplierLedgerEntryModalProps> = ({
  isOpen,
  defaultSide = "DEBIT",
  isSubmitting,
  onClose,
  onSubmit,
}) => {
  const [entrySide, setEntrySide] = useState<SupplierEntrySide>(defaultSide);
  const [txType, setTxType] = useState<CreateSupplierLedgerEntryInput["txType"]>(
    defaultSide === "DEBIT" ? "PAYMENT_TO_OEM" : "ADJUSTMENT"
  );
  const [plantLocation, setPlantLocation] = useState<SupplierLedgerPlant>("Surajpur");
  const [subDealerId, setSubDealerId] = useState<string>("");
  const { dealers: subDealers } = useYbcRegistry("ALL", isOpen);
  const [entryDate, setEntryDate] = useState(new Date().toISOString().slice(0, 10));
  const [amount, setAmount] = useState("");
  const [paymentMode, setPaymentMode] = useState<SupplierPaymentMode>(
    defaultSide === "DEBIT" ? "RTGS_NEFT" : "ADJUSTMENT"
  );
  const [referenceNo, setReferenceNo] = useState("");
  const [description, setDescription] = useState("");
  const [remarks, setRemarks] = useState("");
  const [savedCount, setSavedCount] = useState(0);
  const amountInputRef = useRef<HTMLInputElement>(null);
  const addAnotherRef = useRef(false);

  const isDebit = entrySide === "DEBIT";
  const typeOptions = isDebit ? DEBIT_ENTRY_TYPES : CREDIT_ENTRY_TYPES;
  const numericAmount = Number(amount) || 0;

  const labelClass = `block text-xs font-semibold mb-1 ${
    isDebit ? "text-amber-950/85" : "text-blue-950/85"
  }`;

  const inputClass = `w-full h-10 px-3 bg-white border rounded-xl text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 ${
    isDebit
      ? "border-amber-300/80 hover:border-amber-400 focus:ring-amber-500/25 focus:border-amber-500"
      : "border-blue-300/80 hover:border-blue-400 focus:ring-blue-500/20 focus:border-blue-500"
  }`;

  const handleSideSwitch = (nextSide: SupplierEntrySide) => {
    setEntrySide(nextSide);
    setTxType(nextSide === "DEBIT" ? "PAYMENT_TO_OEM" : "ADJUSTMENT");
    if (nextSide === "CREDIT") setPaymentMode("ADJUSTMENT");
    else if (paymentMode === "ADJUSTMENT") setPaymentMode("RTGS_NEFT");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const keepOpen = addAnotherRef.current;
    addAnotherRef.current = false;
    if (numericAmount <= 0) return;
    const matchedDealer = subDealers.find((d) => d.subDealerId === subDealerId);
    const ok = await onSubmit({
      entryDate,
      txType,
      plantLocation,
      subDealerId: matchedDealer?.subDealerId,
      subDealerCode: matchedDealer?.dealerCode,
      subDealerName: matchedDealer?.dealerName,
      amount: numericAmount,
      direction: txType === "ADJUSTMENT" ? entrySide : undefined,
      description:
        description.trim() ||
        (matchedDealer
          ? `${entrySide === "DEBIT" ? "PAYMENT / DEBIT" : "BILL / CREDIT"} - ${matchedDealer.dealerName.toUpperCase()}`
          : txType === "PAYMENT_TO_OEM"
          ? `PAYMENT TO YAMAHA - ${plantLocation.toUpperCase()}`
          : txType === "CREDIT_NOTE"
          ? `OEM CREDIT NOTE - ${plantLocation.toUpperCase()}`
          : `OEM ${entrySide} ADJUSTMENT - ${plantLocation.toUpperCase()}`),
      referenceNo: referenceNo.trim() || undefined,
      paymentMode,
      remarks: remarks.trim() || undefined,
    });
    if (!ok) return;
    if (keepOpen) {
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

  return (
    <Modal
      isOpen={isOpen}
      title={isDebit ? "New OEM Debit Entry (Paid / Credit Note)" : "New OEM Credit Entry (Billed)"}
      maxWidthClass="max-w-2xl"
      panelClassName={
        isDebit
          ? "bg-[#FFFBEB] border-amber-300 shadow-amber-900/10"
          : "bg-[#EFF6FF] border-blue-300 shadow-blue-900/10"
      }
      headerClassName={
        isDebit
          ? "bg-amber-100/80 border-amber-200"
          : "bg-blue-100/80 border-blue-200"
      }
      bodyClassName={isDebit ? "bg-[#FFFBEB]" : "bg-[#EFF6FF]"}
      onClose={onClose}
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        {/* Separate Debit / Credit Entry Switcher */}
        <div
          role="tablist"
          aria-label="OEM ledger entry side"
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
            className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs sm:text-[13px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
              isDebit
                ? "bg-amber-500 text-white shadow-sm"
                : "text-amber-700 hover:bg-amber-50"
            }`}
          >
            <ArrowDownLeft className="w-4 h-4 shrink-0" />
            <span>Debit Entry (Paid)</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={!isDebit}
            onClick={() => handleSideSwitch("CREDIT")}
            className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs sm:text-[13px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
              !isDebit
                ? "bg-blue-600 text-white shadow-sm"
                : "text-blue-700 hover:bg-blue-50"
            }`}
          >
            <ArrowUpRight className="w-4 h-4 shrink-0" />
            <span>Credit Entry (Billed)</span>
          </button>
        </div>

        {savedCount > 0 && (
          <div
            className={`rounded-xl border px-3.5 py-2 flex items-center justify-between gap-2 text-xs font-semibold ${
              isDebit
                ? "border-amber-200 bg-amber-50 text-amber-900"
                : "border-blue-200 bg-blue-50 text-blue-900"
            }`}
          >
            <div className="flex items-center gap-2">
              <CheckCircle2
                className={`w-4 h-4 shrink-0 ${isDebit ? "text-amber-600" : "text-blue-600"}`}
              />
              <span>Saved {savedCount} OEM {savedCount === 1 ? "entry" : "entries"} — ready for next.</span>
            </div>
            <span
              className={`px-2 py-0.5 rounded-full bg-white border tabular-nums shrink-0 ${
                isDebit ? "border-amber-200 text-amber-700" : "border-blue-200 text-blue-700"
              }`}
            >
              #{savedCount + 1} Next
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="sm:col-span-2">
            <label className={labelClass}>
              Sub-Dealer / Account
            </label>
            <CustomDropdown
              value={subDealerId}
              onChange={setSubDealerId}
              searchable
              searchPlaceholder="Search sub-dealer name or code..."
              options={[
                { value: "", label: "India Yamaha Motors (OEM Account Only)" },
                ...subDealers.map((d) => ({
                  value: d.subDealerId,
                  label: `${d.dealerName} (${d.dealerCode})`,
                })),
              ]}
              placeholder="Select Sub-Dealer or OEM Account"
            />
          </div>
          <div>
            <label className={labelClass}>
              {isDebit ? "Debit Entry Type *" : "Credit Entry Type *"}
            </label>
            <CustomDropdown
              value={txType}
              onChange={(v) => setTxType(v as CreateSupplierLedgerEntryInput["txType"])}
              options={typeOptions}
            />
          </div>
          <div>
            <label className={labelClass}>
              Purchase Source / Plant *
            </label>
            <CustomDropdown
              value={plantLocation}
              onChange={(v) => setPlantLocation(v as SupplierLedgerPlant)}
              options={PLANT_OPTIONS}
              searchable
              searchPlaceholder="Search plant, branch, or sub-dealer..."
            />
          </div>

          <div>
            <label className={labelClass}>
              Entry Date *
            </label>
            <CustomDatePicker value={entryDate} onChange={setEntryDate} />
          </div>
          <div>
            <label
              className={`block text-xs font-semibold mb-1 ${
                isDebit ? "text-amber-700" : "text-blue-700"
              }`}
            >
              Amount (₹) — {isDebit ? "Debit (Paid)" : "Credit (Billed)"} *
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
          <div>
            <label className={labelClass}>
              Payment Mode
            </label>
            <CustomDropdown
              value={paymentMode}
              onChange={(v) => setPaymentMode(v as SupplierPaymentMode)}
              options={PAYMENT_MODES}
            />
          </div>
          <div>
            <label className={labelClass}>
              UTR / Credit Note Ref No
            </label>
            <input
              type="text"
              value={referenceNo}
              onChange={(e) => setReferenceNo(e.target.value)}
              placeholder="e.g. RTGS / UTR / CN-102"
              className={inputClass}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelClass}>
              Particulars / Description *
            </label>
            <input
              type="text"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={
                isDebit
                  ? "e.g. RTGS payment to India Yamaha Motors Surajpur"
                  : "e.g. OEM billing adjustment / charges"
              }
              className={inputClass}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelClass}>
              Remarks (Optional)
            </label>
            <input
              type="text"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Optional note..."
              className={inputClass}
            />
          </div>
        </div>

        <div
          className={`flex flex-wrap items-center justify-end gap-2 pt-3 border-t transition-colors duration-200 ${
            isDebit ? "border-amber-200" : "border-blue-200"
          }`}
        >
          <button
            type="button"
            onClick={onClose}
            className={`px-4 py-2 rounded-xl border bg-white text-xs font-semibold cursor-pointer transition-colors ${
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
            disabled={isSubmitting || numericAmount <= 0}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border text-xs font-semibold cursor-pointer disabled:opacity-50 ${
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
            disabled={isSubmitting || numericAmount <= 0}
            className={`px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer disabled:opacity-50 transition-colors ${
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
    </Modal>
  );
};
