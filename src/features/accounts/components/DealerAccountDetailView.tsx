"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Gift,
  IndianRupee,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Ticket,
  TrendingDown,
  TrendingUp,
  Wallet,
  Wrench,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import type { SprintTransferRecord } from "@/features/transfers/transfers.schema";
import { SubDealerRecord } from "@/features/ybc-registry";
import {
  BUTTON_VARIANTS,
  FILTER_TAB_BUTTON,
  SEARCH_BAR_INPUT_CLEARABLE,
  SEARCH_BAR_WRAPPER,
} from "@/shared/ui/buttonStyles";
import { ExportDropdown } from "@/shared/ui/ExportDropdown";
import { formatInr, formatSignedInr } from "@/shared/utils/currency";
import { VehicleRecord } from "@/types/inventory";
import { downloadDealerLedgerExcel, downloadDealerLedgerPdf } from "../accounts.export";
import {
  CreateLedgerEntryInput,
  DealerAccountSummary,
  RecordVehicleReturnInput,
  VehicleReturnRecord,
  YbcLedgerEntryRecord,
  YbcLedgerTxType,
} from "../accounts.schema";
import { LEDGER_TX_META } from "../accounts.service";
import { buildDealerStatement, toExcelBalance } from "../ybcStatement.service";
import { DealerLedgerTable } from "./DealerLedgerTable";
import { DealerStockFolderPanel } from "./DealerStockFolderPanel";
import { LedgerEntryModal, LedgerEntrySide } from "./LedgerEntryModal";
import { RecordReturnModal } from "./RecordReturnModal";

interface DealerAccountDetailViewProps {
  summary: DealerAccountSummary;
  allDealers: SubDealerRecord[];
  entries: YbcLedgerEntryRecord[];
  transfers: SprintTransferRecord[];
  returns: VehicleReturnRecord[];
  vehicles: VehicleRecord[];
  isSubmitting: boolean;
  onBack: () => void;
  onSwitchDealer: (subDealerId: string) => void;
  onPostEntry: (input: CreateLedgerEntryInput) => Promise<boolean>;
  onRecordReturn: (input: RecordVehicleReturnInput) => Promise<boolean>;
  onMarkSold: (params: {
    vehicleId: string;
    subDealerId: string;
    saleDate: string;
    customerNote?: string;
  }) => Promise<boolean>;
  onMarkRegistrationDone: (params: {
    vehicleIds: string[];
    doneDate: string;
    holderLabel: string;
    scopeId: string;
  }) => Promise<boolean>;
}

const QUICK_ENTRY_BTNS: {
  type: YbcLedgerTxType;
  side: LedgerEntrySide;
  icon: React.ComponentType<{ className?: string }>;
  style: string;
  iconWrap: string;
}[] = [
  {
    type: "PAYMENT_RECEIVED",
    side: "DEBIT",
    icon: IndianRupee,
    style:
      "bg-amber-50/90 text-amber-900 border-amber-200 hover:bg-amber-100/90 hover:border-amber-300 active:bg-amber-100",
    iconWrap: "bg-amber-100 text-amber-700",
  },
  {
    type: "COUPON",
    side: "DEBIT",
    icon: Ticket,
    style:
      "bg-amber-50/90 text-amber-900 border-amber-200 hover:bg-amber-100/90 hover:border-amber-300 active:bg-amber-100",
    iconWrap: "bg-amber-100 text-amber-700",
  },
  {
    type: "OFFER_AMOUNT",
    side: "DEBIT",
    icon: Gift,
    style:
      "bg-amber-50/90 text-amber-900 border-amber-200 hover:bg-amber-100/90 hover:border-amber-300 active:bg-amber-100",
    iconWrap: "bg-amber-100 text-amber-700",
  },
  {
    type: "SPECIAL_OFFER",
    side: "DEBIT",
    icon: Sparkles,
    style:
      "bg-amber-50/90 text-amber-900 border-amber-200 hover:bg-amber-100/90 hover:border-amber-300 active:bg-amber-100",
    iconWrap: "bg-amber-100 text-amber-700",
  },
  {
    type: "SPARES_BILLING",
    side: "CREDIT",
    icon: Wrench,
    style:
      "bg-blue-50/90 text-blue-900 border-blue-200 hover:bg-blue-100/90 hover:border-blue-300 active:bg-blue-100",
    iconWrap: "bg-blue-100 text-blue-700",
  },
  {
    type: "DEALER_PAYOUT",
    side: "CREDIT",
    icon: ArrowUpRight,
    style:
      "bg-blue-50/90 text-blue-900 border-blue-200 hover:bg-blue-100/90 hover:border-blue-300 active:bg-blue-100",
    iconWrap: "bg-blue-100 text-blue-700",
  },
];

const today = () => new Date().toISOString().slice(0, 10);

export const DealerAccountDetailView: React.FC<DealerAccountDetailViewProps> = ({
  summary,
  allDealers,
  entries,
  transfers,
  returns,
  vehicles,
  isSubmitting,
  onBack,
  onSwitchDealer,
  onPostEntry,
  onRecordReturn,
  onMarkSold,
  onMarkRegistrationDone,
}) => {
  const [innerTab, setInnerTab] = useState<"ledger" | "stock">("ledger");
  const [entryModal, setEntryModal] = useState<{
    side: LedgerEntrySide;
    txType: YbcLedgerTxType;
  } | null>(null);
  const [isReturnModalOpen, setIsReturnModalOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("ALL");

  const statement = useMemo(
    () =>
      buildDealerStatement({
        subDealerId: summary.subDealerId,
        dealerCode: summary.dealerCode,
        dealerName: summary.dealerName,
        city: summary.city,
        openingBalance: summary.openingBalance,
        entries,
        transfers,
        returns,
      }),
    [summary, entries, transfers, returns]
  );

  const filteredRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return statement.rows.filter((r) => {
      if (typeFilter !== "ALL" && r.txType !== typeFilter && r.txType !== "OPENING") return false;
      if (!q) return true;
      return (
        r.particular.toLowerCase().includes(q) ||
        r.billNo.toLowerCase().includes(q) ||
        r.modelCode.toLowerCase().includes(q)
      );
    });
  }, [statement.rows, searchTerm, typeFilter]);

  const heldCount = useMemo(
    () =>
      vehicles.filter(
        (v) => v.status === "WITH_DEALER" && v.currentSubDealerId === summary.subDealerId
      ).length,
    [vehicles, summary.subDealerId]
  );

  const opening = toExcelBalance(summary.openingBalance);
  const closing = statement.closingBalance;
  const isAdvance = closing > 0;
  const isDue = closing < 0;

  return (
    <div key={summary.subDealerId} className="ybc-panel-enter space-y-3.5 sm:space-y-4">
      {/* 1. Header Bar */}
      <div className="ybc-dealer-detail-header bg-white px-3 py-2.5 sm:px-4 sm:py-3 rounded-2xl border border-slate-200 shadow-xs flex flex-col lg:flex-row lg:items-center gap-2 sm:gap-2.5 lg:gap-3">
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 lg:flex-1">
          <button
            type="button"
            onClick={onBack}
            className={`ybc-dealer-back-btn h-10 px-2.5 sm:px-3.5 rounded-[10px] inline-flex items-center gap-1 sm:gap-1.5 text-[11.5px] sm:text-[13px] font-semibold whitespace-nowrap shrink-0 cursor-pointer ${BUTTON_VARIANTS.primary}`}
          >
            <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span>YBC Report</span>
          </button>
          <div className="flex-1 min-w-0">
            <CustomDropdown
              value={summary.subDealerId}
              onChange={onSwitchDealer}
              placement="down"
              options={allDealers.map((d) => ({
                value: d.subDealerId,
                label: `${d.dealerName} (${d.dealerCode})`,
              }))}
            />
          </div>
        </div>

        <div className="ybc-dealer-detail-actions flex flex-wrap sm:flex-nowrap items-center gap-1.5 sm:gap-2 shrink-0 justify-end">
          <ExportDropdown
            excelLabel="Dealer Ledger Excel (.xlsx)"
            pdfLabel="Dealer Ledger PDF (.pdf)"
            triggerClassName="h-10 px-3.5 rounded-[10px] text-[13px] font-semibold"
            onExportExcel={() => {
              downloadDealerLedgerExcel(statement);
              toast.success("Downloaded dealer ledger Excel");
            }}
            onExportPdf={() =>
              void downloadDealerLedgerPdf(statement).then(() =>
                toast.success("Downloaded dealer ledger PDF")
              )
            }
          />
          <button
            type="button"
            onClick={() => setIsReturnModalOpen(true)}
            className={`h-10 px-3.5 rounded-[10px] inline-flex items-center justify-center gap-1.5 text-[13px] font-semibold whitespace-nowrap cursor-pointer ${BUTTON_VARIANTS.secondary}`}
          >
            <RotateCcw className="w-4 h-4 text-cyan-700 shrink-0" />
            <span>Return Vehicle</span>
          </button>
          <button
            type="button"
            onClick={() => setEntryModal({ side: "DEBIT", txType: "PAYMENT_RECEIVED" })}
            className="h-10 px-3.5 rounded-[10px] inline-flex items-center justify-center gap-1.5 text-[13px] font-semibold whitespace-nowrap cursor-pointer bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-white shadow-xs transition-colors"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Debit Entry</span>
          </button>
          <button
            type="button"
            onClick={() => setEntryModal({ side: "CREDIT", txType: "SPARES_BILLING" })}
            className="h-10 px-3.5 rounded-[10px] inline-flex items-center justify-center gap-1.5 text-[13px] font-semibold whitespace-nowrap cursor-pointer bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white shadow-xs transition-colors"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Credit Entry</span>
          </button>
        </div>
      </div>

      {/* 2. Balance Notification Bar (Green for Advance / Red for Due) */}
      {(isAdvance || isDue) && (
        <div
          className={`px-4 py-3 rounded-2xl border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 text-[13px] ${
            isAdvance
              ? "border-emerald-200 bg-emerald-50/90 text-emerald-950"
              : "border-rose-200 bg-rose-50/90 text-rose-950"
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className={`w-8 h-8 rounded-[10px] inline-flex items-center justify-center shrink-0 ${
                isAdvance
                  ? "bg-emerald-100 text-emerald-700"
                  : "bg-rose-100 text-rose-700"
              }`}
            >
              <Wallet className="w-4 h-4" />
            </span>
            <span className="leading-snug">
              <strong className="font-semibold">{summary.dealerName}</strong>{" "}
              {isAdvance ? "has an advance of " : "owes a balance of "}
              <strong
                className={`font-bold tabular-nums ${
                  isAdvance ? "text-emerald-700" : "text-red-600"
                }`}
              >
                {formatSignedInr(closing)}
              </strong>
              {isAdvance ? " with us." : " to us."}
            </span>
          </div>
          <button
            type="button"
            onClick={() =>
              setEntryModal(
                isAdvance
                  ? { side: "CREDIT", txType: "DEALER_PAYOUT" }
                  : { side: "DEBIT", txType: "PAYMENT_RECEIVED" }
              )
            }
            className={`h-9 px-3.5 rounded-[10px] text-[13px] font-semibold text-white whitespace-nowrap shrink-0 w-full sm:w-auto text-center self-stretch sm:self-auto transition-colors duration-150 cursor-pointer ${
              isAdvance
                ? "bg-blue-600 hover:bg-blue-700 active:bg-blue-800"
                : "bg-amber-500 hover:bg-amber-600 active:bg-amber-700"
            }`}
          >
            {isAdvance ? "Record Credit Payout" : "Record Debit Payment"}
          </button>
        </div>
      )}

      {/* 3. KPI Cards */}
      <div className="dashboard-kpi-grid grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        <div className="group flex flex-col justify-between h-full min-h-[98px] text-left bg-white p-4 rounded-2xl border border-slate-200 shadow-xs cursor-default select-none transition-[background-color,border-color,box-shadow] duration-200 hover:border-slate-400 hover:bg-slate-50 hover:shadow-md active:border-slate-500 active:bg-slate-100 active:shadow-md touch-manipulation">
          <div className="flex items-start justify-between gap-2">
            <div className="text-xs font-semibold uppercase leading-snug text-slate-500">
              Opening Balance
            </div>
            <span className="p-2 rounded-lg shrink-0 bg-slate-100 text-slate-500 transition-colors duration-200 group-hover:bg-slate-700 group-hover:text-white">
              <IndianRupee className="w-4 h-4" />
            </span>
          </div>
          <div
            className={`mt-2 text-lg sm:text-xl font-bold tabular-nums truncate ${
              opening < 0 ? "text-red-600" : opening > 0 ? "text-emerald-700" : "text-slate-900"
            }`}
          >
            {formatSignedInr(opening)}
          </div>
        </div>

        <div className="group flex flex-col justify-between h-full min-h-[98px] text-left bg-white p-4 rounded-2xl border border-amber-200 shadow-xs cursor-default select-none transition-[background-color,border-color,box-shadow] duration-200 hover:border-amber-500 hover:bg-amber-50 hover:shadow-md active:border-amber-600 active:bg-amber-100 active:shadow-md touch-manipulation">
          <div className="flex items-start justify-between gap-2">
            <div className="text-xs font-semibold uppercase leading-snug text-amber-700">
              Total Debit (Received)
            </div>
            <span className="p-2 rounded-lg shrink-0 bg-amber-50 text-amber-600 transition-colors duration-200 group-hover:bg-amber-500 group-hover:text-white">
              <TrendingUp className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2 text-lg sm:text-xl font-bold text-amber-600 tabular-nums truncate">
            ₹{formatInr(statement.totalDebit)}
          </div>
        </div>

        <div className="group flex flex-col justify-between h-full min-h-[98px] text-left bg-white p-4 rounded-2xl border border-blue-200 shadow-xs cursor-default select-none transition-[background-color,border-color,box-shadow] duration-200 hover:border-blue-500 hover:bg-blue-50 hover:shadow-md active:border-blue-600 active:bg-blue-100 active:shadow-md touch-manipulation">
          <div className="flex items-start justify-between gap-2">
            <div className="text-xs font-semibold uppercase leading-snug text-blue-700">
              Total Credit (Billed)
            </div>
            <span className="p-2 rounded-lg shrink-0 bg-blue-50 text-blue-600 transition-colors duration-200 group-hover:bg-blue-600 group-hover:text-white">
              <TrendingDown className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2 text-lg sm:text-xl font-bold text-blue-800 tabular-nums truncate">
            ₹{formatInr(statement.totalCredit)}
          </div>
        </div>

        <div
          className={`group flex flex-col justify-between h-full min-h-[98px] text-left bg-white p-4 rounded-2xl border shadow-xs cursor-default select-none transition-[background-color,border-color,box-shadow] duration-200 hover:shadow-md active:shadow-md touch-manipulation ${
            isDue
              ? "border-red-200 hover:border-red-500 hover:bg-red-50 active:border-red-600 active:bg-red-100"
              : isAdvance
              ? "border-emerald-200 hover:border-emerald-500 hover:bg-emerald-50 active:border-emerald-600 active:bg-emerald-100"
              : "border-slate-200 hover:border-slate-400 hover:bg-slate-50 active:border-slate-500 active:bg-slate-100"
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="text-xs font-semibold uppercase leading-snug text-slate-500">
              Balance
            </div>
            <span
              className={`p-2 rounded-lg shrink-0 transition-colors duration-200 ${
                isDue
                  ? "bg-red-50 text-red-600 group-hover:bg-red-600 group-hover:text-white"
                  : isAdvance
                  ? "bg-emerald-50 text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white"
                  : "bg-slate-100 text-slate-500 group-hover:bg-slate-700 group-hover:text-white"
              }`}
            >
              <Wallet className="w-4 h-4" />
            </span>
          </div>
          <div
            className={`mt-2 text-lg sm:text-xl font-bold tabular-nums truncate ${
              isDue ? "text-red-600" : isAdvance ? "text-emerald-700" : "text-slate-900"
            }`}
          >
            {formatSignedInr(closing)}
          </div>
        </div>
      </div>

      {/* 4. Quick Add Section (2×3 mobile, 3×2 iPad, 6×1 desktop) */}
      <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200 shadow-xs space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[12.5px] font-semibold text-slate-700 tracking-tight">
            Quick Add for <span className="text-slate-900">{summary.dealerCode}</span>
          </span>
        </div>
        <div className="ybc-quick-add-grid grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2">
          {QUICK_ENTRY_BTNS.map((btn) => {
            const Icon = btn.icon;
            return (
              <button
                key={btn.type}
                type="button"
                onClick={() => setEntryModal({ side: btn.side, txType: btn.type })}
                className={`box-border h-full min-h-[42px] px-2.5 py-2 rounded-[10px] border flex items-center justify-start gap-2 text-left text-[12px] font-semibold leading-tight transition-[background-color,border-color,color,box-shadow] duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 ${
                  btn.side === "DEBIT"
                    ? "focus-visible:ring-amber-500"
                    : "focus-visible:ring-blue-600"
                } ${btn.style}`}
              >
                <span
                  className={`w-6 h-6 rounded-lg inline-flex items-center justify-center shrink-0 ${btn.iconWrap}`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </span>
                <span className="min-w-0">{LEDGER_TX_META[btn.type].label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 5 & 6. Filter/Search Section + Table Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs">
        <div className="ybc-dealer-filter-bar relative z-20 p-3.5 sm:p-4 border-b border-slate-100 rounded-t-2xl flex flex-col md:flex-row md:items-center gap-2.5 sm:gap-3">
          <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setInnerTab("ledger")}
              className={`${FILTER_TAB_BUTTON.base} sm:h-10 sm:min-h-[40px] ${
                innerTab === "ledger" ? FILTER_TAB_BUTTON.active : FILTER_TAB_BUTTON.inactive
              }`}
            >
              Ledger ({statement.rows.length - 1} lines)
            </button>
            <button
              type="button"
              onClick={() => setInnerTab("stock")}
              className={`${FILTER_TAB_BUTTON.base} sm:h-10 sm:min-h-[40px] ${
                innerTab === "stock" ? FILTER_TAB_BUTTON.active : FILTER_TAB_BUTTON.inactive
              }`}
            >
              Stock &amp; Registration ({heldCount} Units)
            </button>
          </div>

          {innerTab === "ledger" && (
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1 min-w-0">
              <div className="w-full sm:w-48 shrink-0">
                <CustomDropdown
                  value={typeFilter}
                  onChange={setTypeFilter}
                  placement="down"
                  options={[
                    { value: "ALL", label: "All Entry Types" },
                    ...Object.entries(LEDGER_TX_META).map(([k, v]) => ({
                      value: k,
                      label: v.label,
                    })),
                  ]}
                />
              </div>
              <div className={SEARCH_BAR_WRAPPER}>
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search chassis, bill no, particular..."
                  className={SEARCH_BAR_INPUT_CLEARABLE}
                />
                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => setSearchTerm("")}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="overflow-hidden rounded-b-2xl">
          {innerTab === "ledger" ? (
            <DealerLedgerTable statement={statement} rows={filteredRows} />
          ) : (
            <DealerStockFolderPanel
              dealerName={summary.dealerName}
              subDealerId={summary.subDealerId}
              vehicles={vehicles}
              isSubmitting={isSubmitting}
              onMarkSold={(vehicleId) =>
                void onMarkSold({ vehicleId, subDealerId: summary.subDealerId, saleDate: today() })
              }
              onReturn={() => setIsReturnModalOpen(true)}
              onMarkRegistrationDone={(vehicleIds) =>
                void onMarkRegistrationDone({
                  vehicleIds,
                  doneDate: today(),
                  holderLabel: `${summary.dealerName} (${summary.dealerCode})`,
                  scopeId: summary.parentBranchId,
                })
              }
            />
          )}
        </div>
      </div>

      {entryModal && (
        <LedgerEntryModal
          key={`${summary.subDealerId}-${entryModal.side}-${entryModal.txType}`}
          isOpen={Boolean(entryModal)}
          dealers={allDealers}
          lockedSubDealerId={summary.subDealerId}
          defaultSide={entryModal.side}
          defaultTxType={entryModal.txType}
          isSubmitting={isSubmitting}
          onClose={() => setEntryModal(null)}
          onSubmit={onPostEntry}
        />
      )}

      {isReturnModalOpen && (
        <RecordReturnModal
          isOpen={isReturnModalOpen}
          dealers={allDealers}
          vehicles={vehicles}
          lockedSubDealerId={summary.subDealerId}
          isSubmitting={isSubmitting}
          onClose={() => setIsReturnModalOpen(false)}
          onSubmit={onRecordReturn}
        />
      )}
    </div>
  );
};
