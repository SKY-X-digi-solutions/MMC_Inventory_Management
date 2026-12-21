"use client";

import React, { useMemo, useState } from "react";
import { ArrowLeft, Plus, RotateCcw, Search, Wallet } from "lucide-react";
import toast from "react-hot-toast";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import { PricingModelRecord } from "@/features/pricing-models";
import type { SprintTransferRecord } from "@/features/transfers/transfers.schema";
import { SubDealerRecord } from "@/features/ybc-registry";
import { BUTTON_VARIANTS } from "@/shared/ui/buttonStyles";
import { ExportDropdown } from "@/shared/ui/ExportDropdown";
import { formatInr } from "@/shared/utils/currency";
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
import { LedgerEntryModal } from "./LedgerEntryModal";
import { RecordReturnModal } from "./RecordReturnModal";

interface DealerAccountDetailViewProps {
  summary: DealerAccountSummary;
  allDealers: SubDealerRecord[];
  entries: YbcLedgerEntryRecord[];
  transfers: SprintTransferRecord[];
  returns: VehicleReturnRecord[];
  vehicles: VehicleRecord[];
  pricingModels: PricingModelRecord[];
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

const QUICK_ENTRY_BTNS: { type: YbcLedgerTxType; style: string }[] = [
  { type: "PAYMENT_RECEIVED", style: "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100" },
  { type: "SPARES_BILLING", style: "bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100" },
  { type: "COUPON", style: "bg-violet-50 text-violet-700 border-violet-200 hover:bg-violet-100" },
  { type: "OFFER_AMOUNT", style: "bg-teal-50 text-teal-700 border-teal-200 hover:bg-teal-100" },
  { type: "SPECIAL_OFFER", style: "bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200 hover:bg-fuchsia-100" },
  { type: "DEALER_PAYOUT", style: "bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100" },
];

const today = () => new Date().toISOString().slice(0, 10);

function balanceText(v: number): string {
  if (v < 0) return "Dealer owes us";
  if (v > 0) return "Dealer advance";
  return "Settled";
}

export const DealerAccountDetailView: React.FC<DealerAccountDetailViewProps> = ({
  summary,
  allDealers,
  entries,
  transfers,
  returns,
  vehicles,
  pricingModels,
  isSubmitting,
  onBack,
  onSwitchDealer,
  onPostEntry,
  onRecordReturn,
  onMarkSold,
  onMarkRegistrationDone,
}) => {
  const [innerTab, setInnerTab] = useState<"ledger" | "stock">("ledger");
  const [entryModalType, setEntryModalType] = useState<YbcLedgerTxType | null>(null);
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
    () => vehicles.filter((v) => v.status === "WITH_DEALER" && v.currentSubDealerId === summary.subDealerId).length,
    [vehicles, summary.subDealerId]
  );

  const opening = toExcelBalance(summary.openingBalance);
  const closing = statement.closingBalance;

  return (
    <div className="space-y-4">
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer ${BUTTON_VARIANTS.secondary}`}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>YBC REPORT</span>
          </button>
          <div className="w-64">
            <CustomDropdown
              value={summary.subDealerId}
              onChange={onSwitchDealer}
              options={allDealers.map((d) => ({ value: d.subDealerId, label: `${d.dealerName} (${d.dealerCode})` }))}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ExportDropdown
            excelLabel="Dealer Ledger Excel (.xlsx)"
            pdfLabel="Dealer Ledger PDF (.pdf)"
            onExportExcel={() => {
              downloadDealerLedgerExcel(statement);
              toast.success("Downloaded dealer ledger Excel");
            }}
            onExportPdf={() =>
              void downloadDealerLedgerPdf(statement).then(() => toast.success("Downloaded dealer ledger PDF"))
            }
          />
          <button
            type="button"
            onClick={() => setIsReturnModalOpen(true)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer ${BUTTON_VARIANTS.secondary}`}
          >
            <RotateCcw className="w-3.5 h-3.5 text-cyan-700" />
            <span>Return Vehicle</span>
          </button>
          <button
            type="button"
            onClick={() => setEntryModalType("PAYMENT_RECEIVED")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${BUTTON_VARIANTS.primary}`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Next Entry</span>
          </button>
        </div>
      </div>

      {closing > 0 && (
        <div className="p-3.5 rounded-2xl border border-emerald-300 bg-emerald-50 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-900">
          <div className="flex items-center gap-2">
            <Wallet className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>
              <strong>{summary.dealerName}</strong> has an advance of <strong>₹{formatInr(closing)}</strong> with us.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setEntryModalType("DEALER_PAYOUT")}
            className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white font-semibold hover:bg-emerald-800 cursor-pointer"
          >
            Record Payout to YBC
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <div className="text-xs font-semibold text-slate-500">Opening Balance</div>
          <div className="text-lg font-bold text-slate-900 mt-1 tabular-nums">₹{formatInr(opening)}</div>
          <div className="text-[11px] text-slate-400">{balanceText(opening)}</div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-emerald-200">
          <div className="text-xs font-semibold text-emerald-700">Total Debit (Received)</div>
          <div className="text-lg font-bold text-emerald-700 mt-1 tabular-nums">₹{formatInr(statement.totalDebit)}</div>
          <div className="text-[11px] text-slate-400">Payments + Coupons + Offers + Returns</div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-blue-200">
          <div className="text-xs font-semibold text-blue-700">Total Credit (Billed)</div>
          <div className="text-lg font-bold text-blue-800 mt-1 tabular-nums">₹{formatInr(statement.totalCredit)}</div>
          <div className="text-[11px] text-slate-400">Vehicles + Spares + Payouts</div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <div className="text-xs font-semibold text-slate-500">Balance</div>
          <div
            className={`text-lg font-bold mt-1 tabular-nums ${
              closing < 0 ? "text-rose-700" : closing > 0 ? "text-emerald-700" : "text-slate-900"
            }`}
          >
            ₹{formatInr(closing)}
          </div>
          <div className="text-[11px] font-semibold text-slate-500">{balanceText(closing)}</div>
        </div>
      </div>

      <div className="bg-white p-3 rounded-2xl border border-slate-200 flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold text-slate-600 mr-1">Quick Add for {summary.dealerCode}:</span>
        {QUICK_ENTRY_BTNS.map((btn) => (
          <button
            key={btn.type}
            type="button"
            onClick={() => setEntryModalType(btn.type)}
            className={`px-2.5 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${btn.style}`}
          >
            + {LEDGER_TX_META[btn.type].label}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-3.5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200">
            <button
              type="button"
              onClick={() => setInnerTab("ledger")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                innerTab === "ledger" ? "bg-white text-blue-700 shadow-2xs" : "text-slate-600"
              }`}
            >
              Ledger ({statement.rows.length - 1} lines)
            </button>
            <button
              type="button"
              onClick={() => setInnerTab("stock")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                innerTab === "stock" ? "bg-white text-blue-700 shadow-2xs" : "text-slate-600"
              }`}
            >
              Stock &amp; Registration ({heldCount} Units)
            </button>
          </div>

          {innerTab === "ledger" && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="w-48">
                <CustomDropdown
                  value={typeFilter}
                  onChange={setTypeFilter}
                  options={[
                    { value: "ALL", label: "All Entry Types" },
                    ...Object.entries(LEDGER_TX_META).map(([k, v]) => ({ value: k, label: v.label })),
                  ]}
                />
              </div>
              <div className="relative w-56">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search chassis, bill no..."
                  className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-300 text-xs"
                />
              </div>
            </div>
          )}
        </div>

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

      {entryModalType && (
        <LedgerEntryModal
          key={`${summary.subDealerId}-${entryModalType}`}
          isOpen={Boolean(entryModalType)}
          dealers={allDealers}
          lockedSubDealerId={summary.subDealerId}
          defaultTxType={entryModalType}
          isSubmitting={isSubmitting}
          onClose={() => setEntryModalType(null)}
          onSubmit={onPostEntry}
        />
      )}

      {isReturnModalOpen && (
        <RecordReturnModal
          isOpen={isReturnModalOpen}
          dealers={allDealers}
          vehicles={vehicles}
          pricingModels={pricingModels}
          lockedSubDealerId={summary.subDealerId}
          isSubmitting={isSubmitting}
          onClose={() => setIsReturnModalOpen(false)}
          onSubmit={onRecordReturn}
        />
      )}
    </div>
  );
};
