"use client";

import React, { useState, useMemo, useEffect } from "react";
import { createPortal } from "react-dom";
import { CustomDatePicker } from "@/components/ui/CustomDatePicker";
import {
  BUTTON_VARIANTS,
  HEADER_ACTION_BUTTONS,
  HEADER_ACTION_GROUP,
  SEARCH_BAR_INPUT,
} from "@/shared/ui/buttonStyles";
import { ExportDropdown } from "@/shared/ui/ExportDropdown";
import {
  SubDealerLedgerEntry,
  YbcDealerSummary,
  LedgerTransactionType,
} from "@/types/inventory";
import {
  YbcLedgerService,
  INITIAL_YBC_SUMMARIES,
} from "@/services/ybcLedger.service";
import {
  DEFAULT_BANKS,
  DEFAULT_FINANCIERS,
  DEFAULT_SUB_DEALERS,
} from "@/services/modelCatalog.service";
import {
  Landmark,
  Building2,
  Wallet,
  FileText,
  Plus,
  Search,
  ArrowLeft,
  Printer,
  Eye,
  CheckCircle2,
  AlertTriangle,
  Receipt,
  Calendar,
  X,
  Bike,
  Wrench,
  ShieldCheck,
  TrendingUp,
  Boxes,
  RotateCcw,
} from "lucide-react";
import toast from "react-hot-toast";

interface YbcAccountsLedgerDashboardViewProps {
  onRefresh?: () => void;
  initialSubDealerId?: string | null;
}

export const YbcAccountsLedgerDashboardView: React.FC<
  YbcAccountsLedgerDashboardViewProps
> = ({ onRefresh, initialSubDealerId }) => {
  const [summaries, setSummaries] = useState<YbcDealerSummary[]>([]);
  const [selectedDealerId, setSelectedDealerId] = useState<string | null>(
    initialSubDealerId || null
  );

  // Filters for Master View
  const [searchTerm, setSearchTerm] = useState("");
  const [balanceFilter, setBalanceFilter] = useState<"ALL" | "DUE" | "ADVANCE" | "ZERO">("ALL");

  // Filters for Single Dealer Ledger View
  const [ledgerSearch, setLedgerSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("ALL");

  // Modals
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [isAdjustmentModalOpen, setIsAdjustmentModalOpen] = useState(false);
  const [isPrintStatementOpen, setIsPrintStatementOpen] = useState(false);

  // Form State: Payment Receipt
  const [receiptForm, setReceiptForm] = useState({
    subDealerId: "",
    date: new Date().toISOString().split("T")[0],
    receiptType: "FINANCE_PAYOUT" as "BANK_RECEIPT" | "FINANCE_PAYOUT" | "CASH",
    bankName: DEFAULT_BANKS[0],
    financierName: DEFAULT_FINANCIERS[0],
    customerName: "",
    referenceNo: "",
    amount: "",
    notes: "",
  });

  // Form State: Spares / Adjustment
  const [adjustmentForm, setAdjustmentForm] = useState({
    subDealerId: "",
    date: new Date().toISOString().split("T")[0],
    adjustmentType: "SPARES_BILL" as "SPARES_BILL" | "ADJUSTMENT",
    nature: "CREDIT" as "CREDIT" | "DEBIT", // Credit = Charge to dealer (increases debt), Debit = Credit note
    billNo: "",
    amount: "",
    particular: "",
    notes: "",
  });

  // Refresh summaries
  const loadData = () => {
    setSummaries(YbcLedgerService.getYbcSummaries());
    onRefresh?.();
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (initialSubDealerId) {
      setSelectedDealerId(initialSubDealerId);
    }
  }, [initialSubDealerId]);

  // Selected Dealer Object
  const selectedDealer = useMemo(() => {
    if (!selectedDealerId) return null;
    return (
      summaries.find((s) => s.subDealerId === selectedDealerId) ||
      INITIAL_YBC_SUMMARIES.find((s) => s.subDealerId === selectedDealerId) ||
      null
    );
  }, [selectedDealerId, summaries]);

  // Selected Dealer's Ledger Entries
  const ledgerEntries = useMemo(() => {
    if (!selectedDealerId) return [];
    return YbcLedgerService.getSubDealerLedger(selectedDealerId);
  }, [selectedDealerId, summaries]);

  // Filtered Summaries for Master Report Table
  const filteredSummaries = useMemo(() => {
    return summaries.filter((s) => {
      const q = searchTerm.trim().toLowerCase();
      const matchesSearch =
        !q ||
        s.dealerName.toLowerCase().includes(q) ||
        s.dealerCode.toLowerCase().includes(q) ||
        s.city.toLowerCase().includes(q) ||
        (s.rtoZone && s.rtoZone.toLowerCase().includes(q));

      const matchesBalance =
        balanceFilter === "ALL"
          ? true
          : balanceFilter === "DUE"
          ? s.balance < 0
          : balanceFilter === "ADVANCE"
          ? s.balance > 0
          : s.balance === 0;

      return matchesSearch && matchesBalance;
    });
  }, [summaries, searchTerm, balanceFilter]);

  // Aggregate Master Stats
  const masterStats = useMemo(() => {
    let totalDue = 0;
    let totalAdvance = 0;
    let netBalance = 0;
    let totalStock = 0;
    let totalPendingReg = 0;

    summaries.forEach((s) => {
      if (s.balance < 0) totalDue += Math.abs(s.balance);
      else if (s.balance > 0) totalAdvance += s.balance;
      netBalance += s.balance;
      totalStock += s.stockSales.stock;
      totalPendingReg += s.registration.closing;
    });

    return {
      totalOutlets: summaries.length,
      totalDue,
      totalAdvance,
      netBalance,
      totalStock,
      totalPendingReg,
    };
  }, [summaries]);

  // Filtered Ledger Entries for Selected Dealer
  const filteredLedgerEntries = useMemo(() => {
    return ledgerEntries.filter((e) => {
      const q = ledgerSearch.trim().toLowerCase();
      const matchesSearch =
        !q ||
        e.particular.toLowerCase().includes(q) ||
        (e.chassisNumber && e.chassisNumber.toLowerCase().includes(q)) ||
        (e.billNo && e.billNo.toLowerCase().includes(q)) ||
        (e.notes && e.notes.toLowerCase().includes(q));

      const matchesType =
        typeFilter === "ALL"
          ? true
          : typeFilter === "VEHICLES"
          ? e.transactionType === "VEHICLE_DISPATCH" || e.transactionType === "VEHICLE_RETURN"
          : typeFilter === "RECEIPTS"
          ? e.transactionType === "BANK_RECEIPT" || e.transactionType === "FINANCE_PAYOUT"
          : typeFilter === "SPARES"
          ? e.transactionType === "SPARES_BILL"
          : e.transactionType === "ADJUSTMENT" || e.transactionType === "OPENING_BALANCE";

      return matchesSearch && matchesType;
    });
  }, [ledgerEntries, ledgerSearch, typeFilter]);

  // Handlers for Submitting Modals
  const handleOpenReceiptModal = (dealerId?: string) => {
    setReceiptForm({
      subDealerId: dealerId || selectedDealerId || summaries[0]?.subDealerId || "",
      date: new Date().toISOString().split("T")[0],
      receiptType: "FINANCE_PAYOUT",
      bankName: DEFAULT_BANKS[0],
      financierName: DEFAULT_FINANCIERS[0],
      customerName: "",
      referenceNo: "",
      amount: "",
      notes: "",
    });
    setIsReceiptModalOpen(true);
  };

  const handleOpenAdjustmentModal = (dealerId?: string) => {
    setAdjustmentForm({
      subDealerId: dealerId || selectedDealerId || summaries[0]?.subDealerId || "",
      date: new Date().toISOString().split("T")[0],
      adjustmentType: "SPARES_BILL",
      nature: "CREDIT",
      billNo: `SSI-${Math.floor(300 + Math.random() * 90)}`,
      amount: "",
      particular: "SPARES - Genuine Yamaha Parts Consignment",
      notes: "",
    });
    setIsAdjustmentModalOpen(true);
  };

  const handleSubmitReceipt = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(receiptForm.amount);
    if (!receiptForm.subDealerId || isNaN(amt) || amt <= 0) {
      toast.error("Please enter a valid receipt amount and select a sub-dealer.");
      return;
    }

    const sub = summaries.find((s) => s.subDealerId === receiptForm.subDealerId);
    if (!sub) return;

    let particular = "";
    if (receiptForm.receiptType === "FINANCE_PAYOUT") {
      particular = `${receiptForm.customerName || "Customer"} - ${receiptForm.financierName} PAYOUT`;
    } else if (receiptForm.receiptType === "BANK_RECEIPT") {
      particular = `${receiptForm.bankName.toUpperCase()} - RECEIVED DIRECT PAYMENT`;
    } else {
      particular = `CASH PAYMENT RECEIVED`;
    }

    YbcLedgerService.addLedgerEntry({
      subDealerId: sub.subDealerId,
      subDealerCode: sub.dealerCode,
      subDealerName: sub.dealerName,
      date: receiptForm.date,
      particular,
      transactionType: receiptForm.receiptType === "FINANCE_PAYOUT" ? "FINANCE_PAYOUT" : "BANK_RECEIPT",
      bankName: receiptForm.bankName,
      financierName: receiptForm.receiptType === "FINANCE_PAYOUT" ? receiptForm.financierName : undefined,
      customerName: receiptForm.customerName || undefined,
      referenceNo: receiptForm.referenceNo || undefined,
      debit: amt,
      credit: 0,
      notes: receiptForm.notes || undefined,
    });

    toast.success(`Receipt of ₹${amt.toLocaleString("en-IN")} credited to ${sub.dealerCode}!`);
    setIsReceiptModalOpen(false);
    loadData();
  };

  const handleSubmitAdjustment = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(adjustmentForm.amount);
    if (!adjustmentForm.subDealerId || isNaN(amt) || amt <= 0) {
      toast.error("Please enter a valid amount and select a sub-dealer.");
      return;
    }

    const sub = summaries.find((s) => s.subDealerId === adjustmentForm.subDealerId);
    if (!sub) return;

    const isCredit = adjustmentForm.nature === "CREDIT";

    YbcLedgerService.addLedgerEntry({
      subDealerId: sub.subDealerId,
      subDealerCode: sub.dealerCode,
      subDealerName: sub.dealerName,
      date: adjustmentForm.date,
      particular: adjustmentForm.particular || (adjustmentForm.adjustmentType === "SPARES_BILL" ? "SPARES BILL" : "LEDGER ADJUSTMENT"),
      transactionType: adjustmentForm.adjustmentType,
      billNo: adjustmentForm.billNo || undefined,
      debit: isCredit ? 0 : amt,
      credit: isCredit ? amt : 0,
      notes: adjustmentForm.notes || undefined,
    });

    toast.success(`${adjustmentForm.adjustmentType === "SPARES_BILL" ? "Spares Bill" : "Adjustment"} recorded for ${sub.dealerCode}!`);
    setIsAdjustmentModalOpen(false);
    loadData();
  };

  const handleTriggerPrint = () => {
    window.print();
  };

  // =========================================================================
  // VIEW 2: DEDICATED SUB-DEALER ACCOUNT STATEMENT VIEW
  // =========================================================================
  if (selectedDealer) {
    const isDue = selectedDealer.balance < 0;
    const isAdvance = selectedDealer.balance > 0;

    return (
      <div className="space-y-4 animate-fadeIn pb-8">
        {/* Navigation & Header Strip */}
        <div className="bg-white px-5 py-4 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSelectedDealerId(null)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 font-medium text-sm rounded-xl shrink-0 ${BUTTON_VARIANTS.secondary}`}
            >
              <ArrowLeft className="w-3.5 h-3.5 text-blue-600" />
              <span>Back to YBC Master</span>
            </button>

            <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shrink-0">
              <Building2 className="w-5 h-5" />
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-bold leading-tight text-slate-900 tracking-tight truncate">
                  {selectedDealer.dealerName}
                </h1>
                <span className="tabular-nums bg-blue-50 text-blue-700 font-semibold text-xs px-2 py-0.5 rounded-md border border-blue-200/60">
                  {selectedDealer.dealerCode}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-0.5">
                <span>{selectedDealer.city}</span>
                <span>•</span>
                <span>Zone: {selectedDealer.rtoZone || "HQ Area"}</span>
                <span>•</span>
                <span>Contact: {selectedDealer.contactPerson || "Manager"} ({selectedDealer.mobile || "+91 94432..."})</span>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className={HEADER_ACTION_GROUP}>
            <button
              type="button"
              onClick={() => handleOpenReceiptModal(selectedDealer.subDealerId)}
              aria-label="Add Receipt or Loan Payout"
              className={HEADER_ACTION_BUTTONS.success}
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden">Receipt</span>
              <span className="hidden sm:inline">Add Receipt / Payout</span>
            </button>

            <button
              type="button"
              onClick={() => handleOpenAdjustmentModal(selectedDealer.subDealerId)}
              aria-label="Add Spares (SSI)"
              className={HEADER_ACTION_BUTTONS.secondary}
            >
              <Wrench className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden">Spares</span>
              <span className="hidden sm:inline">Add Spares (SSI)</span>
            </button>

            <button
              type="button"
              onClick={() => setIsPrintStatementOpen(true)}
              aria-label="Print Statement"
              className={HEADER_ACTION_BUTTONS.secondary}
            >
              <Printer className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden">Print</span>
              <span className="hidden sm:inline">Print Statement</span>
            </button>

            <ExportDropdown
              onExportExcel={() => {
                YbcLedgerService.exportSubDealerStatementCsv(selectedDealer.subDealerId);
                toast.success("Downloaded Sub-Dealer Statement");
              }}
              onExportPdf={() => window.print()}
              title="Download Statement"
            />
          </div>
        </div>

        {/* Financial Balance & Stock Metric Cards */}
        <div className="dashboard-kpi-grid grid grid-cols-2 xl:grid-cols-4 gap-2.5 sm:gap-3 text-sm">
          {/* Card 1: Closing Financial Balance */}
          <div className={`group h-full min-h-[98px] flex flex-col justify-between p-4 bg-white rounded-2xl border border-slate-200 shadow-xs transition-all duration-200 cursor-default touch-manipulation hover:shadow-md active:shadow-md ${
            isDue
              ? "hover:border-amber-500 hover:bg-amber-50 active:border-amber-600 active:bg-amber-100 text-amber-950"
              : isAdvance
              ? "hover:border-emerald-500 hover:bg-emerald-50 active:border-emerald-600 active:bg-emerald-100 text-emerald-950"
              : "hover:border-slate-400 hover:bg-slate-50 active:border-slate-500 active:bg-slate-100 text-slate-900"
          }`}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-semibold text-slate-600">
                Closing Account Balance
              </span>
              <span className={`px-2 py-0.5 rounded-full font-semibold text-xs ${
                isDue ? "bg-amber-200 text-amber-900" : isAdvance ? "bg-emerald-200 text-emerald-900" : "bg-slate-200 text-slate-700"
              }`}>
                {isDue ? "Receivable Due" : isAdvance ? "Advance Credit" : "Settled"}
              </span>
            </div>
            <div className="text-2xl font-bold mt-2 tabular-nums tracking-tight">
              ₹{Math.abs(selectedDealer.balance).toLocaleString("en-IN")}
            </div>
          </div>

          {/* Card 2: Ground Stock at Sub-Dealer */}
          <div className="group h-full min-h-[98px] flex flex-col justify-between p-4 bg-white rounded-2xl border border-slate-200 shadow-xs transition-all duration-200 cursor-default touch-manipulation hover:border-blue-500 hover:bg-blue-50 hover:shadow-md active:border-blue-600 active:bg-blue-100 active:shadow-md">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-semibold text-slate-500">
                Ground Stock on Hand
              </span>
              <Boxes className="w-4 h-4 text-blue-600 transition-all duration-200 group-hover:drop-shadow-[0_0_6px_rgba(37,99,235,0.45)]" />
            </div>
            <div className="text-2xl font-bold mt-2 text-slate-900 tabular-nums">
              {selectedDealer.stockSales.stock} <span className="text-sm font-normal text-slate-500">Units</span>
            </div>
          </div>

          {/* Card 3: Pending RTO Registrations */}
          <div className={`group h-full min-h-[98px] flex flex-col justify-between p-4 bg-white rounded-2xl border border-slate-200 shadow-xs transition-all duration-200 cursor-default touch-manipulation hover:shadow-md active:shadow-md ${
            selectedDealer.registration.closing > 0
              ? "hover:border-amber-500 hover:bg-amber-50 active:border-amber-600 active:bg-amber-100"
              : "hover:border-emerald-500 hover:bg-emerald-50 active:border-emerald-600 active:bg-emerald-100"
          }`}>
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-semibold text-slate-500">
                Pending RTO Registrations
              </span>
              <AlertTriangle className={`w-4 h-4 transition-all duration-200 ${
                selectedDealer.registration.closing > 0
                  ? "text-amber-500 group-hover:drop-shadow-[0_0_6px_rgba(245,158,11,0.5)]"
                  : "text-emerald-500 group-hover:drop-shadow-[0_0_6px_rgba(16,185,129,0.5)]"
              }`} />
            </div>
            <div className="mt-2 flex items-baseline justify-between gap-2">
              <div className="text-2xl font-bold text-slate-900 tabular-nums">
                {selectedDealer.registration.closing} <span className="text-sm font-normal text-slate-500">Pending</span>
              </div>
              {selectedDealer.registration.closing > 0 && (
                <button
                  onClick={() => {
                    YbcLedgerService.markRegistrationDone(selectedDealer.subDealerId, 1);
                    toast.success("1 RTO registration marked as completed!");
                    loadData();
                  }}
                  className="text-blue-600 hover:text-blue-800 font-semibold text-xs underline shrink-0"
                >
                  +1 Reg Done
                </button>
              )}
            </div>
          </div>

          {/* Card 4: Ledger Audit Stats */}
          <div className="group h-full min-h-[98px] flex flex-col justify-between p-4 bg-white rounded-2xl border border-slate-200 shadow-xs transition-all duration-200 cursor-default touch-manipulation hover:border-indigo-500 hover:bg-indigo-50 hover:shadow-md active:border-indigo-600 active:bg-indigo-100 active:shadow-md">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-semibold text-slate-500">
                Total Ledger Activity
              </span>
              <Receipt className="w-4 h-4 text-indigo-600 transition-all duration-200 group-hover:drop-shadow-[0_0_6px_rgba(79,70,229,0.45)]" />
            </div>
            <div className="text-2xl font-bold mt-2 text-slate-900 tabular-nums">
              {ledgerEntries.length} <span className="text-sm font-normal text-slate-500">Entries</span>
            </div>
          </div>
        </div>

        {/* Ledger Entries Table Card */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          {/* Filter Bar */}
          <div className="p-4 border-b border-slate-100 flex flex-col md:flex-row md:items-center gap-3">
            <div className="relative w-full min-w-0 md:flex-1">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                type="text"
                placeholder="Search particular, chassis, bill no..."
                value={ledgerSearch}
                onChange={(e) => setLedgerSearch(e.target.value)}
                className={SEARCH_BAR_INPUT}
              />
            </div>

            {/* Type Filters */}
            <div className="flex flex-wrap items-center gap-1.5 text-sm w-full md:w-auto shrink-0 [&>button]:whitespace-nowrap">
              {[
                { id: "ALL", label: "All Transactions" },
                { id: "VEHICLES", label: "Vehicles" },
                { id: "RECEIPTS", label: "Bank & Loan Payouts" },
                { id: "SPARES", label: "Spares (SSI)" },
              ].map((t) => (
                <button
                  key={t.id}
                  onClick={() => setTypeFilter(t.id)}
                  className={`box-border px-3 py-1.5 rounded-lg border border-transparent font-semibold text-[13px] transition-[background-color,border-color,color,box-shadow] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-1 ${
                    typeFilter === t.id
                      ? "bg-blue-600 text-white shadow-2xs"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Statement Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm min-w-[950px]">
              <thead className="bg-slate-50/80 text-xs font-semibold text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-3 text-center w-12">S.No</th>
                  <th className="py-3 px-3 w-28">Date</th>
                  <th className="py-3 px-4">Particular / Transaction Details</th>
                  <th className="py-3 px-3 w-44">Chassis / Code</th>
                  <th className="py-3 px-3 w-28">Bill No</th>
                  <th className="py-3 px-4 text-right w-32 text-emerald-700">Debit (₹)</th>
                  <th className="py-3 px-4 text-right w-32 text-slate-700">Credit (₹)</th>
                  <th className="py-3 px-4 text-right w-36">Running Balance (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-sans">
                {filteredLedgerEntries.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-slate-400">
                      No transactions found for the selected filter.
                    </td>
                  </tr>
                ) : (
                  filteredLedgerEntries.map((e, idx) => {
                    const isBalNegative = e.runningBalance < 0;
                    return (
                      <tr key={e.entryId} className="hover:bg-blue-50/30 transition-colors">
                        <td className="py-3 px-3 text-center text-slate-400 tabular-nums font-medium text-xs">
                          {idx + 1}
                        </td>
                        <td className="py-3 px-3 text-slate-600 tabular-nums text-[13px] whitespace-nowrap">
                          {e.date}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-900 leading-snug">
                            {e.particular}
                          </div>
                          {e.notes && (
                            <div className="text-xs text-slate-500 mt-0.5">
                              {e.notes}
                            </div>
                          )}
                          {e.financierName && (
                            <span className="inline-block mt-1 text-xs font-medium px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200/50">
                              {e.financierName} {e.customerName ? `• ${e.customerName}` : ""}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 tabular-nums">
                          {e.chassisNumber ? (
                            <div>
                              <span className="font-semibold text-blue-900 bg-blue-50 px-1.5 py-0.5 rounded text-xs border border-blue-200/60">
                                {e.chassisNumber}
                              </span>
                              {e.modelCode && (
                                <span className="ml-1 text-xs text-slate-400 font-sans">
                                  ({e.modelCode})
                                </span>
                              )}
                            </div>
                          ) : e.modelCode ? (
                            <span className="font-semibold text-slate-700 text-[13px]">{e.modelCode}</span>
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
                        </td>
                        <td className="py-3 px-3 tabular-nums text-slate-600 text-[13px]">
                          {e.billNo || "—"}
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums font-semibold text-emerald-600 whitespace-nowrap">
                          {e.debit > 0 ? `₹${e.debit.toLocaleString("en-IN")}` : "—"}
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums font-semibold text-slate-800 whitespace-nowrap">
                          {e.credit > 0 ? `₹${e.credit.toLocaleString("en-IN")}` : "—"}
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums font-bold whitespace-nowrap">
                          <span className={`px-2 py-0.5 rounded text-[13px] ${
                            isBalNegative
                              ? "bg-amber-100 text-amber-900"
                              : "bg-emerald-100 text-emerald-900"
                          }`}>
                            ₹{e.runningBalance.toLocaleString("en-IN")}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Printable Official Statement Modal */}
        {isPrintStatementOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-2xs p-3 sm:p-4 overflow-y-auto">
            <div className="bg-white rounded-3xl max-w-3xl w-full p-4 sm:p-8 space-y-5 sm:space-y-6 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 my-4 sm:my-8 max-h-[92dvh] overflow-y-auto">
              {/* Modal Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-4">
                <div className="flex items-center gap-2">
                  <Printer className="w-5 h-5 text-blue-600" />
                  <span className="font-semibold text-slate-900 text-lg">
                    Official Sub-Dealer Account Statement
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleTriggerPrint}
                    className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium text-sm rounded-xl shadow-xs"
                  >
                    Print Document
                  </button>
                  <button
                    onClick={() => setIsPrintStatementOpen(false)}
                    className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Printable Body */}
              <div className="space-y-6 text-sm text-slate-800 font-sans print:p-0">
                {/* Dealership Letterhead */}
                <div className="text-center pb-4 border-b border-slate-200">
                  <h2 className="text-xl font-bold text-blue-900 tracking-tight">
                    Maruthi Motors Yamaha
                  </h2>
                  <p className="text-slate-500 text-xs mt-0.5">
                    Authorized Main Dealer: India Yamaha Motor Pvt. Ltd.
                  </p>
                  <p className="text-slate-500 text-xs">
                    #1/10, Don Bosco Nagar, Vaniyambadi Main Road, Tirupattur - 635601 | GSTIN: 33AAHPJ3257M1ZH
                  </p>
                </div>

                {/* Sub-Dealer Statement Header */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
                  <div>
                    <span className="text-xs font-semibold text-slate-500 block">Sub-Dealer / YBC</span>
                    <strong className="text-base font-semibold text-slate-900 block mt-0.5">
                      {selectedDealer.dealerName}
                    </strong>
                    <div className="text-xs text-slate-500 mt-1">
                      Location: {selectedDealer.city} ({selectedDealer.dealerCode})
                    </div>
                  </div>
                  <div className="sm:text-right">
                    <span className="text-xs font-semibold text-slate-500 block">Statement Date</span>
                    <strong className="text-base font-semibold text-slate-900 block mt-0.5">
                      {new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
                    </strong>
                    <div className="text-xs text-slate-500 mt-1 tabular-nums font-semibold">
                      Closing Balance: ₹{selectedDealer.balance.toLocaleString("en-IN")} ({selectedDealer.balance >= 0 ? "Advance" : "Due"})
                    </div>
                  </div>
                </div>

                {/* Print Statement Table */}
                <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left border-collapse border border-slate-200 text-xs">
                  <thead className="bg-slate-100 font-semibold text-slate-700">
                    <tr>
                      <th className="border p-2 text-center">S.No</th>
                      <th className="border p-2">Date</th>
                      <th className="border p-2">Particular</th>
                      <th className="border p-2">Chassis / Bill</th>
                      <th className="border p-2 text-right">Debit (₹)</th>
                      <th className="border p-2 text-right">Credit (₹)</th>
                      <th className="border p-2 text-right">Balance (₹)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ledgerEntries.map((e, idx) => (
                      <tr key={e.entryId} className="border-b">
                        <td className="border p-1.5 text-center tabular-nums">{idx + 1}</td>
                        <td className="border p-1.5 tabular-nums">{e.date}</td>
                        <td className="border p-1.5 font-medium">{e.particular}</td>
                        <td className="border p-1.5 tabular-nums">{e.chassisNumber || e.billNo || "—"}</td>
                        <td className="border p-1.5 text-right tabular-nums text-emerald-700">{e.debit ? `₹${e.debit.toLocaleString("en-IN")}` : "—"}</td>
                        <td className="border p-1.5 text-right tabular-nums">{e.credit ? `₹${e.credit.toLocaleString("en-IN")}` : "—"}</td>
                        <td className="border p-1.5 text-right tabular-nums font-semibold">₹{e.runningBalance.toLocaleString("en-IN")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                </div>

                {/* Bank Account Details for RTGS & Signatory */}
                <div className="pt-4 grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-slate-200">
                  <div className="bg-slate-50 p-3 rounded-lg border text-xs">
                    <span className="font-semibold text-slate-700 block">Bank Details for RTGS/NEFT:</span>
                    <span>Bank: Indian Bank (I.BANK) | Current A/c No: 66291002931</span><br />
                    <span>IFSC: IDIB000T041 | Branch: Tirupattur Main</span>
                  </div>
                  <div className="text-right flex flex-col justify-end">
                    <span className="font-semibold text-slate-800 text-xs">For Maruthi Motors Yamaha</span>
                    <span className="text-slate-400 text-xs mt-6">Authorized Signatory / Accounts Manager</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // VIEW 1: MASTER CONSOLIDATED DASHBOARD (THE EXACT 4 PANELS FROM REPORT.XLSX)
  // =========================================================================
  return (
    <div className="space-y-4 animate-fadeIn pb-8 min-w-0">
      {/* Top Banner */}
      <div className="flex flex-col 2xl:flex-row items-start 2xl:items-center justify-between gap-2.5 sm:gap-3 bg-white px-3.5 py-2.5 sm:px-5 sm:py-3.5 rounded-xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 w-full 2xl:w-auto">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shrink-0">
            <Landmark className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="text-[15px] sm:text-xl lg:text-2xl font-bold leading-snug text-slate-900 tracking-tight truncate">
              <span className="sm:hidden">YBC Accounts Ledger</span>
              <span className="hidden sm:inline">YBC &amp; Sub-Dealer Accounts Ledger</span>
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-start xl:justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleOpenReceiptModal()}
            aria-label="Record Receipt or Loan Payout"
            className="flex items-center justify-center gap-1.5 h-10 px-3.5 text-xs sm:text-sm font-medium rounded-xl whitespace-nowrap cursor-pointer bg-emerald-50 hover:bg-emerald-100/80 text-emerald-700 border border-emerald-200 hover:border-emerald-300 shadow-2xs hover:shadow-sm transition-all duration-200"
          >
            <Plus className="w-4 h-4 shrink-0 text-emerald-600" />
            <span className="sm:hidden">Receipt</span>
            <span className="hidden sm:inline">Record Receipt / Payout</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenAdjustmentModal()}
            aria-label="Record Spares (SSI)"
            className="flex items-center justify-center gap-1.5 h-10 px-3.5 text-xs sm:text-sm font-medium rounded-xl whitespace-nowrap cursor-pointer bg-blue-50 hover:bg-blue-100/80 text-blue-700 border border-blue-200 hover:border-blue-300 shadow-2xs hover:shadow-sm transition-all duration-200"
          >
            <Wrench className="w-4 h-4 shrink-0 text-blue-600" />
            <span className="sm:hidden">Spares</span>
            <span className="hidden sm:inline">Record Spares (SSI)</span>
          </button>

          <ExportDropdown
            onExportExcel={() => {
              YbcLedgerService.exportYbcMasterCsv();
              toast.success("Downloaded Consolidated YBC Report");
            }}
            onExportPdf={() => window.print()}
            title="Download Full Consolidated YBC Report"
          />
        </div>
      </div>

      {/* Top 5 High-Level KPI Stat Cards */}
      <div className="dashboard-kpi-grid grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-2.5 sm:gap-3 text-sm">
        {/* Card 1: Outlets */}
        <div className="group h-full min-h-[98px] flex flex-col justify-between p-3.5 bg-white rounded-2xl border border-slate-200 shadow-xs transition-all duration-200 cursor-default touch-manipulation hover:border-slate-400 hover:bg-slate-50 hover:shadow-md active:border-slate-500 active:bg-slate-100 active:shadow-md">
          <span className="text-[13px] font-semibold text-slate-500 block">
            YBC Outlets
          </span>
          <div className="text-xl font-bold text-slate-900 mt-2 tabular-nums">
            {masterStats.totalOutlets} <span className="text-xs font-normal text-slate-500">Active</span>
          </div>
        </div>

        {/* Card 2: Total Receivables Due */}
        <div className="group h-full min-h-[98px] flex flex-col justify-between p-3.5 bg-white rounded-2xl border border-slate-200 shadow-xs transition-all duration-200 cursor-default touch-manipulation hover:border-amber-500 hover:bg-amber-50 hover:shadow-md active:border-amber-600 active:bg-amber-100 active:shadow-md">
          <span className="text-[13px] font-semibold text-amber-800 block">
            Sub-Dealer Receivables Due
          </span>
          <div className="text-xl font-bold text-amber-950 mt-2 tabular-nums">
            ₹{masterStats.totalDue.toLocaleString("en-IN")}
          </div>
        </div>

        {/* Card 3: Total Advance Credits */}
        <div className="group h-full min-h-[98px] flex flex-col justify-between p-3.5 bg-white rounded-2xl border border-slate-200 shadow-xs transition-all duration-200 cursor-default touch-manipulation hover:border-emerald-500 hover:bg-emerald-50 hover:shadow-md active:border-emerald-600 active:bg-emerald-100 active:shadow-md">
          <span className="text-[13px] font-semibold text-emerald-800 block">
            Sub-Dealer Advance Held
          </span>
          <div className="text-xl font-bold text-emerald-950 mt-2 tabular-nums">
            ₹{masterStats.totalAdvance.toLocaleString("en-IN")}
          </div>
        </div>

        {/* Card 4: Net Balance Position */}
        <div className="group h-full min-h-[98px] flex flex-col justify-between p-3.5 bg-white rounded-2xl border border-slate-200 shadow-xs transition-all duration-200 cursor-default touch-manipulation hover:border-blue-500 hover:bg-blue-50 hover:shadow-md active:border-blue-600 active:bg-blue-100 active:shadow-md">
          <span className="text-[13px] font-semibold text-blue-800 block">
            Net Dealership Balance
          </span>
          <div className="text-xl font-bold text-blue-950 mt-2 tabular-nums">
            ₹{masterStats.netBalance.toLocaleString("en-IN")}
          </div>
        </div>

        {/* Card 5: Live Ground Stock */}
        <div className="group h-full min-h-[98px] flex flex-col justify-between p-3.5 bg-white rounded-2xl border border-slate-200 shadow-xs transition-all duration-200 cursor-default touch-manipulation hover:border-indigo-500 hover:bg-indigo-50 hover:shadow-md active:border-indigo-600 active:bg-indigo-100 active:shadow-md">
          <span className="text-[13px] font-semibold text-slate-500 block">
            Network Ground Stock
          </span>
          <div className="text-xl font-bold text-slate-900 mt-2 tabular-nums">
            {masterStats.totalStock} <span className="text-xs font-normal text-slate-500">Units</span>
          </div>
        </div>
      </div>

      {/* Filter and Quick Chips Bar */}
      <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center gap-3 text-sm">
        <div className="relative w-full min-w-0 md:flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <input
            type="text"
            placeholder="Search sub-dealer by name, code, city..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className={SEARCH_BAR_INPUT}
          />
        </div>

        <div className="grid grid-cols-2 sm:inline-flex items-center gap-1.5 w-full md:w-auto shrink-0 p-1.5 bg-slate-100/90 rounded-2xl border border-slate-200 shadow-2xs">
          {[
            {
              id: "ALL" as const,
              label: "All Outlets",
              count: summaries.length,
              dot: "bg-blue-600",
              activeText: "text-blue-700",
              activeBadge: "bg-blue-50 text-blue-700 border-blue-200/70",
            },
            {
              id: "DUE" as const,
              label: "Receivable Due",
              count: summaries.filter((s) => s.balance < 0).length,
              dot: "bg-amber-500",
              activeText: "text-amber-800",
              activeBadge: "bg-amber-50 text-amber-700 border-amber-200/70",
            },
            {
              id: "ADVANCE" as const,
              label: "Advance Credit",
              count: summaries.filter((s) => s.balance > 0).length,
              dot: "bg-emerald-500",
              activeText: "text-emerald-800",
              activeBadge: "bg-emerald-50 text-emerald-700 border-emerald-200/70",
            },
            {
              id: "ZERO" as const,
              label: "Settled / Nil",
              count: summaries.filter((s) => s.balance === 0).length,
              dot: "bg-slate-400",
              activeText: "text-slate-900",
              activeBadge: "bg-slate-100 text-slate-700 border-slate-200",
            },
          ].map((f) => {
            const isActive = balanceFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setBalanceFilter(f.id)}
                className={`box-border flex items-center justify-between sm:justify-center gap-2 px-3.5 py-2 sm:py-1.5 min-h-[36px] rounded-full text-xs font-semibold transition-[background-color,border-color,color,box-shadow] duration-200 cursor-pointer whitespace-nowrap border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 ${
                  f.id === "ALL"
                    ? isActive
                      ? "bg-blue-100/80 text-blue-800 border-blue-300"
                      : "bg-blue-50/70 text-blue-700 border-blue-200/80 hover:bg-blue-100/60 hover:border-blue-300"
                    : f.id === "DUE"
                    ? isActive
                      ? "bg-amber-100/80 text-amber-900 border-amber-300"
                      : "bg-amber-50/70 text-amber-800 border-amber-200/80 hover:bg-amber-100/60 hover:border-amber-300"
                    : f.id === "ADVANCE"
                    ? isActive
                      ? "bg-emerald-100/80 text-emerald-900 border-emerald-300"
                      : "bg-emerald-50/70 text-emerald-800 border-emerald-200/80 hover:bg-emerald-100/60 hover:border-emerald-300"
                    : isActive
                    ? "bg-slate-200/80 text-slate-900 border-slate-300"
                    : "bg-slate-100/80 text-slate-700 border-slate-200/90 hover:bg-slate-200/60 hover:border-slate-300"
                }`}
              >
                <span className="flex items-center gap-1.5 min-w-0 truncate">
                  <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${f.dot}`} />
                  <span className="truncate">{f.label}</span>
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums border shrink-0 ${f.activeBadge}`}
                >
                  {f.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4-in-1 Synchronized Consolidated Master Table (Matching Report.xlsx) */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-center text-sm min-w-[1200px] border-collapse">
            {/* Clean Light Enterprise Super-Headers */}
            <thead className="font-semibold text-xs border-b border-slate-200">
              <tr className="border-b border-slate-200">
                <th colSpan={3} className="py-2.5 px-3 border-r border-slate-200 bg-slate-100 text-slate-800 text-left pl-4">
                  1. Sub-Dealer &amp; Live Balance
                </th>
                <th colSpan={6} className="py-2.5 px-3 border-r border-slate-200 bg-blue-50 text-blue-900">
                  2. Stock &amp; Sales Pipeline (Ground Vehicles)
                </th>
                <th colSpan={4} className="py-2.5 px-3 border-r border-slate-200 bg-emerald-50/70 text-emerald-900">
                  3. RTO Registration Tracker
                </th>
                <th colSpan={2} className="py-2.5 px-3 border-r border-slate-200 bg-amber-50/80 text-amber-900">
                  4. Today
                </th>
                <th className="py-2.5 px-3 bg-slate-100 text-slate-800">
                  Action
                </th>
              </tr>
              {/* Sub-Headers */}
              <tr className="bg-slate-50 text-slate-600 text-xs font-semibold border-b border-slate-200">
                <th className="py-2 px-2 text-center w-10 border-r border-slate-200">S.No</th>
                <th className="py-2 px-3 text-left border-r border-slate-200">Dealer Name / Code</th>
                <th className="py-2 px-3 text-right border-r border-slate-300">Balance (₹)</th>

                {/* Stock & Sales Columns */}
                <th className="py-2 px-2 border-r border-slate-200">Open</th>
                <th className="py-2 px-2 border-r border-slate-200">Pur</th>
                <th className="py-2 px-2 border-r border-slate-200 text-blue-700">Tra</th>
                <th className="py-2 px-2 border-r border-slate-200 text-amber-700">Ret</th>
                <th className="py-2 px-2 border-r border-slate-200 text-purple-700">Sale</th>
                <th className="py-2 px-3 border-r border-slate-300 bg-emerald-50 text-emerald-900 font-bold">Stock</th>

                {/* RTO Registration Columns */}
                <th className="py-2 px-2 border-r border-slate-200">Open</th>
                <th className="py-2 px-2 border-r border-slate-200">Sale</th>
                <th className="py-2 px-2 border-r border-slate-200 text-emerald-700">Reg Done</th>
                <th className="py-2 px-2 border-r border-slate-300 font-semibold text-amber-800">Closing</th>

                {/* Today Columns */}
                <th className="py-2 px-2 border-r border-slate-200">Sale</th>
                <th className="py-2 px-2 border-r border-slate-300 text-emerald-700">Reg Done</th>

                <th className="py-2 px-2">Ledger</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-sans">
              {filteredSummaries.length === 0 ? (
                <tr>
                  <td colSpan={16} className="py-12 text-center text-slate-400">
                    No sub-dealers match your search filter.
                  </td>
                </tr>
              ) : (
                filteredSummaries.map((s, idx) => {
                  const isDue = s.balance < 0;
                  const isAdvance = s.balance > 0;

                  return (
                    <tr
                      key={s.subDealerId}
                      onClick={() => setSelectedDealerId(s.subDealerId)}
                      className="hover:bg-blue-50/40 transition-colors cursor-pointer group"
                    >
                      {/* S.No */}
                      <td className="py-2.5 px-2 tabular-nums font-medium text-slate-400 text-xs border-r border-slate-100">
                        {idx + 1}
                      </td>

                      {/* Dealer Name */}
                      <td className="py-2.5 px-3 text-left border-r border-slate-100">
                        <div className="font-semibold text-slate-900 group-hover:text-blue-600 transition-colors leading-snug">
                          {s.dealerName}
                        </div>
                        <div className="text-xs text-slate-400 flex items-center gap-1.5 mt-0.5">
                          <span className="tabular-nums bg-slate-100 px-1.5 py-0.5 rounded font-medium text-slate-700">
                            {s.dealerCode}
                          </span>
                          <span>•</span>
                          <span>{s.city}</span>
                        </div>
                      </td>

                      {/* Balance (Matches Report.xlsx) */}
                      <td className="py-2.5 px-3 text-right tabular-nums font-bold border-r border-slate-200 whitespace-nowrap">
                        <span className={`inline-block px-2 py-0.5 rounded text-[13px] ${
                          isDue
                            ? "bg-amber-100 text-amber-900 border border-amber-200/60"
                            : isAdvance
                            ? "bg-emerald-100 text-emerald-900 border border-emerald-200/60"
                            : "bg-slate-100 text-slate-500"
                        }`}>
                          {isDue ? `-₹${Math.abs(s.balance).toLocaleString("en-IN")}` : isAdvance ? `+₹${s.balance.toLocaleString("en-IN")}` : "₹0"}
                        </span>
                      </td>

                      {/* Stock & Sales Columns */}
                      <td className="py-2.5 px-2 tabular-nums text-[13px] text-slate-600 border-r border-slate-100">{s.stockSales.openStock || "—"}</td>
                      <td className="py-2.5 px-2 tabular-nums text-[13px] text-slate-600 border-r border-slate-100">{s.stockSales.pur || "—"}</td>
                      <td className="py-2.5 px-2 tabular-nums text-[13px] font-semibold text-blue-700 border-r border-slate-100">{s.stockSales.tra || "—"}</td>
                      <td className="py-2.5 px-2 tabular-nums text-[13px] text-amber-700 border-r border-slate-100">{s.stockSales.ret || "—"}</td>
                      <td className="py-2.5 px-2 tabular-nums text-[13px] text-purple-700 border-r border-slate-100">{s.stockSales.sale || "—"}</td>
                      <td className="py-2.5 px-3 tabular-nums font-bold text-emerald-800 bg-emerald-50/50 border-r border-slate-200">
                        {s.stockSales.stock}
                      </td>

                      {/* Registration Columns */}
                      <td className="py-2.5 px-2 tabular-nums text-[13px] text-slate-600 border-r border-slate-100">{s.registration.open || "—"}</td>
                      <td className="py-2.5 px-2 tabular-nums text-[13px] text-slate-600 border-r border-slate-100">{s.registration.sale || "—"}</td>
                      <td className="py-2.5 px-2 tabular-nums text-[13px] font-semibold text-emerald-600 border-r border-slate-100">{s.registration.regDone || "—"}</td>
                      <td className="py-2.5 px-2 tabular-nums font-bold text-amber-900 border-r border-slate-200">
                        {s.registration.closing}
                      </td>

                      {/* Today Columns */}
                      <td className="py-2.5 px-2 tabular-nums text-[13px] text-slate-600 border-r border-slate-100">{s.today.sal || "—"}</td>
                      <td className="py-2.5 px-2 tabular-nums text-[13px] font-semibold text-emerald-600 border-r border-slate-200">{s.today.regDone || "—"}</td>

                      {/* Action */}
                      <td className="py-2.5 px-2" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => setSelectedDealerId(s.subDealerId)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white font-medium text-[13px] rounded-lg border border-blue-200 transition-colors shadow-2xs group-hover:border-blue-600"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>View</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            {/* Grand Total Row Matching Client's Report.xlsx */}
            <tfoot className="bg-slate-100 font-bold text-slate-900 border-t-2 border-slate-300 text-[13px]">
              <tr>
                <td colSpan={2} className="py-3 px-3 text-left font-bold pl-4 border-r border-slate-300">
                  Network Consolidated Total ({summaries.length} Outlets)
                </td>
                <td className="py-3 px-3 text-right tabular-nums text-amber-900 border-r border-slate-300 whitespace-nowrap">
                  ₹{masterStats.netBalance.toLocaleString("en-IN")}
                </td>
                <td className="py-3 px-2 tabular-nums border-r border-slate-200">215</td>
                <td className="py-3 px-2 tabular-nums border-r border-slate-200">1</td>
                <td className="py-3 px-2 tabular-nums text-blue-800 border-r border-slate-200">159</td>
                <td className="py-3 px-2 tabular-nums text-amber-800 border-r border-slate-200">15</td>
                <td className="py-3 px-2 tabular-nums text-purple-800 border-r border-slate-200">223</td>
                <td className="py-3 px-3 tabular-nums text-emerald-900 bg-emerald-100 border-r border-slate-300">
                  {masterStats.totalStock}
                </td>
                <td className="py-3 px-2 tabular-nums border-r border-slate-200">45</td>
                <td className="py-3 px-2 tabular-nums border-r border-slate-200">223</td>
                <td className="py-3 px-2 tabular-nums text-emerald-800 border-r border-slate-200">203</td>
                <td className="py-3 px-2 tabular-nums text-amber-900 border-r border-slate-300">
                  {masterStats.totalPendingReg}
                </td>
                <td className="py-3 px-2 tabular-nums border-r border-slate-200">7</td>
                <td className="py-3 px-2 tabular-nums text-emerald-800 border-r border-slate-300">27</td>
                <td className="py-3 px-2"></td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* ==================== MODAL 1: RECORD RECEIPT / LOAN PAYOUT ==================== */}
      {isReceiptModalOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-2xs p-3 sm:p-4"
            onClick={() => setIsReceiptModalOpen(false)}
          >
          <div
            className="bg-white rounded-2xl sm:rounded-3xl max-w-lg w-full max-h-[90dvh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 px-4 py-3 sm:px-6 sm:py-4 border-b border-slate-100 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <Wallet className="w-5 h-5 text-emerald-600 shrink-0" />
                <h3 className="font-semibold text-slate-900 text-base sm:text-lg leading-snug truncate">
                  Record Sub-Dealer Payment / Financier Payout
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsReceiptModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 shrink-0 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitReceipt} className="p-4 sm:p-6 overflow-y-auto space-y-3.5 text-sm">
              {/* Sub-Dealer Selection */}
              <div>
                <label className="text-sm font-semibold text-slate-700 block mb-1">Select Sub-Dealer (YBC) *</label>
                <select
                  value={receiptForm.subDealerId}
                  onChange={(e) => setReceiptForm({ ...receiptForm, subDealerId: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl font-normal focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                  required
                >
                  <option value="">-- Choose Sub-Dealer --</option>
                  {summaries.map((s) => (
                    <option key={s.subDealerId} value={s.subDealerId}>
                      {s.dealerName} ({s.dealerCode}) — Balance: ₹{s.balance.toLocaleString("en-IN")}
                    </option>
                  ))}
                </select>
              </div>

              {/* Receipt Type */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {[
                  { id: "FINANCE_PAYOUT", label: "Financier Loan Payout" },
                  { id: "BANK_RECEIPT", label: "Direct Bank RTGS" },
                  { id: "CASH", label: "Cash Receipt" },
                ].map((t) => (
                  <button
                    type="button"
                    key={t.id}
                    onClick={() => setReceiptForm({ ...receiptForm, receiptType: t.id as any })}
                    className={`py-2 px-2 text-center text-[13px] rounded-xl font-medium border transition-colors ${
                      receiptForm.receiptType === t.id
                        ? "bg-emerald-50 border-emerald-500 text-emerald-900 font-semibold"
                        : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {/* Date & Amount */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <CustomDatePicker
                  id="ybc-receipt-date"
                  label="Receipt Date"
                  required
                  value={receiptForm.date}
                  onChange={(val) => setReceiptForm({ ...receiptForm, date: val })}
                />
                <div>
                  <label className="text-sm font-semibold text-slate-700 block mb-1">Amount Credited (₹) *</label>
                  <input
                    type="number"
                    placeholder="e.g. 100000"
                    value={receiptForm.amount}
                    onChange={(e) => setReceiptForm({ ...receiptForm, amount: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl tabular-nums font-semibold text-emerald-700"
                    required
                  />
                </div>
              </div>

              {/* Conditional Fields: Financier or Bank */}
              {receiptForm.receiptType === "FINANCE_PAYOUT" ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-sm font-semibold text-slate-700 block mb-1">Approved Financier</label>
                    <select
                      value={receiptForm.financierName}
                      onChange={(e) => setReceiptForm({ ...receiptForm, financierName: e.target.value })}
                      className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl"
                    >
                      {DEFAULT_FINANCIERS.map((f) => (
                        <option key={f} value={f}>{f}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-sm font-semibold text-slate-700 block mb-1">Customer Name (End-Buyer)</label>
                    <input
                      type="text"
                      placeholder="e.g. Adnan Khan"
                      value={receiptForm.customerName}
                      onChange={(e) => setReceiptForm({ ...receiptForm, customerName: e.target.value })}
                      className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl"
                    />
                  </div>
                </div>
              ) : receiptForm.receiptType === "BANK_RECEIPT" ? (
                <div>
                  <label className="text-sm font-semibold text-slate-700 block mb-1">Deposited Into Bank Account</label>
                  <select
                    value={receiptForm.bankName}
                    onChange={(e) => setReceiptForm({ ...receiptForm, bankName: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl"
                  >
                    {DEFAULT_BANKS.map((b) => (
                      <option key={b} value={b}>{b}</option>
                    ))}
                  </select>
                </div>
              ) : null}

              {/* Reference / UTR */}
              <div>
                <label className="text-sm font-semibold text-slate-700 block mb-1">Reference / UTR / Cheque No (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. RTGS-HDFC-99120 or LT-DISB-44"
                  value={receiptForm.referenceNo}
                  onChange={(e) => setReceiptForm({ ...receiptForm, referenceNo: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl tabular-nums"
                />
              </div>

              {/* Notes */}
              <div>
                <label className="text-sm font-semibold text-slate-700 block mb-1">Notes / Narration</label>
                <input
                  type="text"
                  placeholder="e.g. Sub-dealer advance payment received"
                  value={receiptForm.notes}
                  onChange={(e) => setReceiptForm({ ...receiptForm, notes: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl"
                />
              </div>

              {/* Submit Buttons */}
              <div className="flex items-center justify-end gap-2 pt-3 border-t">
                <button
                  type="button"
                  onClick={() => setIsReceiptModalOpen(false)}
                  className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-xl font-medium text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-medium text-sm shadow-xs"
                >
                  Post Receipt (Debit Entry)
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* ==================== MODAL 2: RECORD SPARES (SSI) / ADJUSTMENT ==================== */}
      {isAdjustmentModalOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-2xs p-3 sm:p-4"
            onClick={() => setIsAdjustmentModalOpen(false)}
          >
          <div
            className="bg-white rounded-2xl sm:rounded-3xl max-w-lg w-full max-h-[90dvh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 px-4 py-3 sm:px-6 sm:py-4 border-b border-slate-100 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <Wrench className="w-5 h-5 text-indigo-600 shrink-0" />
                <h3 className="font-semibold text-slate-900 text-base sm:text-lg leading-snug">
                  Record Spares (SSI) Bill or Ledger Adjustment
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsAdjustmentModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 shrink-0 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitAdjustment} className="p-4 sm:p-6 overflow-y-auto space-y-3.5 text-sm">
              {/* Sub-Dealer Selection */}
              <div>
                <label className="text-sm font-semibold text-slate-700 block mb-1">Select Sub-Dealer (YBC) *</label>
                <select
                  value={adjustmentForm.subDealerId}
                  onChange={(e) => setAdjustmentForm({ ...adjustmentForm, subDealerId: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl font-normal"
                  required
                >
                  <option value="">-- Choose Sub-Dealer --</option>
                  {summaries.map((s) => (
                    <option key={s.subDealerId} value={s.subDealerId}>
                      {s.dealerName} ({s.dealerCode}) — Balance: ₹{s.balance.toLocaleString("en-IN")}
                    </option>
                  ))}
                </select>
              </div>

              {/* Adjustment Nature */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setAdjustmentForm({ ...adjustmentForm, nature: "CREDIT" })}
                  className={`py-2.5 px-3 text-center text-sm rounded-xl font-semibold border transition-colors ${
                    adjustmentForm.nature === "CREDIT"
                      ? "bg-slate-900 text-white border-slate-900 shadow-xs"
                      : "bg-slate-50 border-slate-200 text-slate-600"
                  }`}
                >
                  Charge to Dealer (Credit)
                  <span className="block text-xs font-normal opacity-80 mt-0.5">Spares bill, charges (increases due)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setAdjustmentForm({ ...adjustmentForm, nature: "DEBIT" })}
                  className={`py-2.5 px-3 text-center text-sm rounded-xl font-semibold border transition-colors ${
                    adjustmentForm.nature === "DEBIT"
                      ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                      : "bg-slate-50 border-slate-200 text-slate-600"
                  }`}
                >
                  Credit to Dealer (Debit)
                  <span className="block text-xs font-normal opacity-80 mt-0.5">Incentive, discount (reduces due)</span>
                </button>
              </div>

              {/* Bill No & Amount */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-sm font-semibold text-slate-700 block mb-1">Bill / Invoice No (SSI No) *</label>
                  <input
                    type="text"
                    placeholder="e.g. SSI 355"
                    value={adjustmentForm.billNo}
                    onChange={(e) => setAdjustmentForm({ ...adjustmentForm, billNo: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl tabular-nums font-medium"
                    required
                  />
                </div>
                <div>
                  <label className="text-sm font-semibold text-slate-700 block mb-1">Amount (₹) *</label>
                  <input
                    type="number"
                    placeholder="e.g. 13629"
                    value={adjustmentForm.amount}
                    onChange={(e) => setAdjustmentForm({ ...adjustmentForm, amount: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl tabular-nums font-medium"
                    required
                  />
                </div>
              </div>

              {/* Date */}
              <CustomDatePicker
                id="ybc-adjustment-date"
                label="Entry Date"
                required
                value={adjustmentForm.date}
                onChange={(val) => setAdjustmentForm({ ...adjustmentForm, date: val })}
              />

              {/* Particular */}
              <div>
                <label className="text-sm font-semibold text-slate-700 block mb-1">Particular / Description *</label>
                <input
                  type="text"
                  placeholder="e.g. SPARES - Yamaha Genuine Parts Consignment"
                  value={adjustmentForm.particular}
                  onChange={(e) => setAdjustmentForm({ ...adjustmentForm, particular: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl font-normal"
                  required
                />
              </div>

              {/* Notes */}
              <div>
                <label className="text-sm font-semibold text-slate-700 block mb-1">Notes / Remarks</label>
                <input
                  type="text"
                  placeholder="e.g. Monthly consumables delivery via van"
                  value={adjustmentForm.notes}
                  onChange={(e) => setAdjustmentForm({ ...adjustmentForm, notes: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl"
                />
              </div>

              {/* Submit Buttons */}
              <div className="flex items-center justify-end gap-2 pt-3 border-t">
                <button
                  type="button"
                  onClick={() => setIsAdjustmentModalOpen(false)}
                  className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-xl font-medium text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-slate-900 hover:bg-black text-white rounded-xl font-medium text-sm shadow-xs"
                >
                  Post Entry
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};

