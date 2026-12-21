"use client";

import React, { useMemo, useState } from "react";
import { Plus, Search } from "lucide-react";
import toast from "react-hot-toast";
import { CustomDatePicker } from "@/components/ui/CustomDatePicker";
import { CircleSegmentLoader } from "@/shared/ui/CircleSegmentLoader";
import { ExportDropdown } from "@/shared/ui/ExportDropdown";
import { BUTTON_VARIANTS } from "@/shared/ui/buttonStyles";
import { formatInr, roundInr } from "@/shared/utils/currency";
import { VehicleRecord } from "@/types/inventory";
import { downloadYbcAccountWorkbook, downloadYbcReportPdf } from "../accounts.export";
import { useAccounts } from "../useAccounts";
import {
  buildYbcMasterReport,
  computeYbcReportTotals,
  defaultYbcReportPeriod,
} from "../ybcReport.service";
import { YbcMasterReport } from "../ybcReport.schema";
import { buildAllDealerStatements } from "../ybcStatement.service";
import { DealerAccountDetailView } from "./DealerAccountDetailView";
import { LedgerEntryModal } from "./LedgerEntryModal";
import { YbcMasterReportTable } from "./YbcMasterReportTable";

interface YbcLedgerWorkspaceProps {
  vehicles: VehicleRecord[];
  onRefresh: () => void;
}

type BalanceFilter = "ALL" | "OWES" | "ADVANCE" | "SETTLED";

const FILTER_TABS: { id: BalanceFilter; label: string }[] = [
  { id: "ALL", label: "All Accounts" },
  { id: "OWES", label: "Dealer Owes (−)" },
  { id: "ADVANCE", label: "Advance (+)" },
  { id: "SETTLED", label: "Settled (0)" },
];

export const YbcLedgerWorkspace: React.FC<YbcLedgerWorkspaceProps> = ({ vehicles, onRefresh }) => {
  const {
    subDealers,
    pricingModels,
    ledgerEntries,
    transfers,
    returns,
    summaries,
    isLoading,
    isSubmitting,
    dbError,
    recordReturn,
    postLedgerEntry,
    markDealerVehicleSold,
    markRegistrationDone,
  } = useAccounts(vehicles, onRefresh);

  const [period, setPeriod] = useState(() => defaultYbcReportPeriod());
  const [activeDealerId, setActiveDealerId] = useState<string | null>(null);
  const [isQuickModalOpen, setIsQuickModalOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [balanceFilter, setBalanceFilter] = useState<BalanceFilter>("ALL");

  const report = useMemo(
    () =>
      buildYbcMasterReport({
        dealers: subDealers,
        entries: ledgerEntries,
        vehicles,
        transfers,
        returns,
        period,
      }),
    [subDealers, ledgerEntries, vehicles, transfers, returns, period]
  );

  const visibleRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return report.rows.filter((r) => {
      if (balanceFilter !== "ALL") {
        if (r.amount === null) return false;
        if (balanceFilter === "OWES" && !(r.amount < -0.5)) return false;
        if (balanceFilter === "ADVANCE" && !(r.amount > 0.5)) return false;
        if (balanceFilter === "SETTLED" && Math.abs(r.amount) > 0.5) return false;
      }
      return !q || r.name.toLowerCase().includes(q) || r.loc.toLowerCase().includes(q);
    });
  }, [report.rows, searchTerm, balanceFilter]);

  const visibleTotals = useMemo(() => computeYbcReportTotals(visibleRows), [visibleRows]);

  const kpis = useMemo(() => {
    const amounts = report.rows.map((r) => r.amount || 0);
    return {
      owes: roundInr(amounts.filter((a) => a < 0).reduce((s, a) => s + a, 0)),
      advance: roundInr(amounts.filter((a) => a > 0).reduce((s, a) => s + a, 0)),
    };
  }, [report.rows]);

  const activeSummary = useMemo(
    () => summaries.find((s) => s.subDealerId === activeDealerId) || null,
    [summaries, activeDealerId]
  );

  const handleExportExcel = () => {
    const ids = new Set(visibleRows.map((r) => r.subDealerId).filter(Boolean));
    const visibleReport: YbcMasterReport = { ...report, rows: visibleRows, totals: visibleTotals };
    const statements = buildAllDealerStatements({
      dealers: subDealers.filter((d) => ids.has(d.subDealerId)),
      entries: ledgerEntries,
      transfers,
      returns,
      asOfDate: period.asOfDate,
    });
    downloadYbcAccountWorkbook(visibleReport, statements);
    toast.success("Downloaded YBC Account workbook (REPORT + dealer ledgers)");
  };

  const handleExportPdf = () =>
    void downloadYbcReportPdf({ ...report, rows: visibleRows, totals: visibleTotals }).then(() =>
      toast.success("Downloaded YBC Account REPORT PDF")
    );

  if (activeSummary) {
    return (
      <DealerAccountDetailView
        summary={activeSummary}
        allDealers={subDealers}
        entries={ledgerEntries.filter((e) => e.subDealerId === activeSummary.subDealerId)}
        transfers={transfers}
        returns={returns}
        vehicles={vehicles}
        pricingModels={pricingModels}
        isSubmitting={isSubmitting}
        onBack={() => setActiveDealerId(null)}
        onSwitchDealer={setActiveDealerId}
        onPostEntry={postLedgerEntry}
        onRecordReturn={recordReturn}
        onMarkSold={markDealerVehicleSold}
        onMarkRegistrationDone={markRegistrationDone}
      />
    );
  }

  return (
    <div className="relative space-y-4">
      <div className="bg-white px-4 py-3.5 sm:px-5 sm:py-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-slate-900">MARUTHI MOTORS YBC ACCOUNT</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Same layout as the YBC account Excel. Negative amount = dealer owes us. Click a dealer to open its ledger.
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-2 shrink-0">
          <div className="w-40">
            <label className="block text-[11px] font-semibold text-slate-500 mb-0.5">Period From</label>
            <CustomDatePicker
              value={period.fromDate}
              onChange={(v) => v && setPeriod((p) => ({ ...p, fromDate: v > p.asOfDate ? p.asOfDate : v }))}
            />
          </div>
          <div className="w-40">
            <label className="block text-[11px] font-semibold text-slate-500 mb-0.5">As of (Today)</label>
            <CustomDatePicker
              value={period.asOfDate}
              onChange={(v) => v && setPeriod((p) => ({ fromDate: p.fromDate > v ? v : p.fromDate, asOfDate: v }))}
            />
          </div>
          <ExportDropdown
            disabled={report.rows.length === 0}
            excelLabel="YBC Account Workbook (.xlsx)"
            pdfLabel="YBC REPORT PDF (.pdf)"
            onExportExcel={handleExportExcel}
            onExportPdf={handleExportPdf}
          />
          <button
            type="button"
            onClick={() => setIsQuickModalOpen(true)}
            disabled={subDealers.length === 0}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer ${BUTTON_VARIANTS.primary}`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Ledger Entry</span>
          </button>
        </div>
      </div>

      {dbError && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
          Firestore error: {dbError}
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <div className="text-xs font-semibold text-slate-500">Net Balance (TOTAL)</div>
          <div className={`text-xl font-bold mt-1 tabular-nums ${report.totals.amount < 0 ? "text-rose-700" : "text-emerald-700"}`}>
            ₹{formatInr(report.totals.amount)}
          </div>
          <div className="text-[11px] text-slate-400">{subDealers.length} dealer accounts</div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-rose-200">
          <div className="text-xs font-semibold text-rose-700">Dealers Owe Us (−)</div>
          <div className="text-xl font-bold text-rose-700 mt-1 tabular-nums">₹{formatInr(kpis.owes)}</div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-emerald-200">
          <div className="text-xs font-semibold text-emerald-700">Dealer Advances (+)</div>
          <div className="text-xl font-bold text-emerald-700 mt-1 tabular-nums">₹{formatInr(kpis.advance)}</div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-blue-200">
          <div className="text-xs font-semibold text-blue-700">Closing Stock / Reg. Pending</div>
          <div className="text-2xl font-bold text-blue-700 mt-1 tabular-nums">
            {report.totals.stock.stock}
            <span className="text-base text-amber-700"> / {report.totals.registration.closing}</span>
          </div>
          <div className="text-[11px] text-slate-400">Units in stock / awaiting RTO</div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-3.5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200/80">
            {FILTER_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setBalanceFilter(tab.id)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  balanceFilter === tab.id ? "bg-white text-blue-700 shadow-2xs" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search dealer or LOC..."
              className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-300 text-sm"
            />
          </div>
        </div>

        <div className="p-3">
          <YbcMasterReportTable
            report={report}
            rows={visibleRows}
            totals={visibleTotals}
            onOpenDealer={setActiveDealerId}
          />
        </div>
      </div>

      {isQuickModalOpen && (
        <LedgerEntryModal
          isOpen={isQuickModalOpen}
          dealers={subDealers}
          isSubmitting={isSubmitting}
          onClose={() => setIsQuickModalOpen(false)}
          onSubmit={postLedgerEntry}
        />
      )}

      {isLoading && (
        <div className="absolute inset-0 z-50 bg-white/40">
          <CircleSegmentLoader fillContainer label="Loading YBC ledger..." />
        </div>
      )}
    </div>
  );
};
