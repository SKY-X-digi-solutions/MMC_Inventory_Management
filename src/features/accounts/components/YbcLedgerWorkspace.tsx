"use client";

import React, { useMemo, useRef, useState } from "react";
import { CheckCircle2, IndianRupee, Search, TrendingDown, TrendingUp, UserPlus } from "lucide-react";
import toast from "react-hot-toast";
import { DateRangeFilterPopover } from "@/components/ui/DateRangeFilterPopover";
import {
  YbcDealerEditorModal,
  YbcTabLoader,
  useYbcRegistry,
} from "@/features/ybc-registry";
import { ExportDropdown } from "@/shared/ui/ExportDropdown";
import { DASHBOARD_PAGE_ICONS, PageHeading } from "@/shared/ui/PageHeading";
import {
  FILTER_TAB_BUTTON,
  SEARCH_BAR_INPUT,
  SEARCH_BAR_WRAPPER,
} from "@/shared/ui/buttonStyles";
import { formatSignedInr, roundInr } from "@/shared/utils/currency";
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
import { YbcMasterReportTable } from "./YbcMasterReportTable";

interface YbcLedgerWorkspaceProps {
  vehicles: VehicleRecord[];
  onRefresh: () => void;
  isActive?: boolean;
}

type BalanceFilter = "ALL" | "OWES" | "ADVANCE" | "SETTLED";

const FILTER_TABS: { id: BalanceFilter; label: string }[] = [
  { id: "ALL", label: "All Accounts" },
  { id: "OWES", label: "Dealer Owes (−)" },
  { id: "ADVANCE", label: "Advance (+)" },
  { id: "SETTLED", label: "Settled (0)" },
];

export const YbcLedgerWorkspace: React.FC<YbcLedgerWorkspaceProps> = ({
  vehicles,
  onRefresh,
  isActive = true,
}) => {
  const {
    subDealers,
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
  const [isAllDates, setIsAllDates] = useState(true);
  const [activeDealerId, setActiveDealerId] = useState<string | null>(null);
  const [isAddDealerOpen, setIsAddDealerOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [balanceFilter, setBalanceFilter] = useState<BalanceFilter>("ALL");
  const rootRef = useRef<HTMLDivElement>(null);
  const { saveDealer, isSaving: isSavingDealer } = useYbcRegistry("ALL", true);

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

  const showLoader = isActive && isLoading;

  return (
    <div ref={rootRef} className="relative space-y-3" aria-busy={showLoader}>
      <div
        className={
          showLoader
            ? "workspace-loading-content space-y-3 pointer-events-none select-none"
            : "space-y-3"
        }
      >
      {/* Compact Heading Bar */}
      <div className="ybc-ledger-header-bar dashboard-page-header heading-bar-hover !min-h-0 bg-white px-3.5 py-2.5 sm:px-4 sm:py-2.5 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
        <PageHeading
          as="h1"
          icon={DASHBOARD_PAGE_ICONS["ybc-ledger"]}
          className="min-w-0"
          iconBoxClassName="w-[34px] h-[34px] rounded-[10px]"
          iconSizeClassName="w-[18px] h-[18px]"
          headingClassName="text-[17px] sm:text-[20px] font-semibold leading-snug text-slate-900 tracking-tight truncate"
        >
          Maruthi Motors YBC Account
        </PageHeading>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 w-full sm:w-auto shrink-0">
          <div className="w-full min-[420px]:w-auto shrink-0">
            <DateRangeFilterPopover
              isAllSelected={isAllDates}
              startDate={isAllDates || period.fromDate === "1900-01-01" ? "" : period.fromDate}
              endDate={isAllDates ? "" : period.asOfDate}
              onApplyRange={(preset, fromIso, toIso) => {
                const todayIso = defaultYbcReportPeriod().asOfDate;
                if (preset === "all") {
                  setIsAllDates(true);
                  setPeriod({ fromDate: "1900-01-01", asOfDate: todayIso });
                  return;
                }
                setIsAllDates(false);
                const nextFrom = fromIso || "1900-01-01";
                const nextTo = toIso || todayIso;
                setPeriod({
                  fromDate: nextFrom > nextTo ? nextTo : nextFrom,
                  asOfDate: nextTo,
                });
              }}
              matchingLabel={`${visibleRows.length} ${visibleRows.length === 1 ? "entry" : "entries"}`}
              popoverAlign="responsive"
              triggerClassName="!h-9 !min-h-[36px] !px-3 !py-0 !text-[13px]"
            />
          </div>
          <ExportDropdown
            disabled={report.rows.length === 0}
            excelLabel="YBC Account Workbook (.xlsx)"
            pdfLabel="YBC REPORT PDF (.pdf)"
            triggerClassName="flex-1 sm:flex-initial justify-center !h-9 !min-h-[36px] !px-3 !py-0 !text-[13px] !rounded-[10px]"
            onExportExcel={handleExportExcel}
            onExportPdf={handleExportPdf}
          />
          <button
            type="button"
            onClick={() => setIsAddDealerOpen(true)}
            className="flex-1 sm:flex-initial h-9 min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3 rounded-[10px] border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-[13px] font-semibold whitespace-nowrap cursor-pointer transition-colors shadow-2xs"
          >
            <UserPlus className="w-4 h-4 text-blue-600 shrink-0" />
            <span>Add Sub-Dealer</span>
          </button>
        </div>
      </div>

      {dbError && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
          Firestore error: {dbError}
        </div>
      )}

      {!isLoading && subDealers.length === 0 && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2">
          <span>
            No YBC sub-dealers found yet. Add a sub-dealer to view accounts and record ledger entries.
          </span>
          <button
            type="button"
            onClick={() => setIsAddDealerOpen(true)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Add Sub-Dealer</span>
          </button>
        </div>
      )}

      <div className="dashboard-kpi-grid grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        <div
          title={`Net Balance (TOTAL): ${formatSignedInr(report.totals.amount)}`}
          className={`group flex flex-col justify-between h-full min-h-[98px] text-left bg-white p-4 rounded-2xl border shadow-xs cursor-default select-none transition-[background-color,border-color,box-shadow] duration-200 hover:shadow-md active:shadow-md touch-manipulation ${
            report.totals.amount < 0
              ? "border-red-200 hover:border-red-500 hover:bg-red-50 active:border-red-600 active:bg-red-100"
              : report.totals.amount > 0
              ? "border-emerald-200 hover:border-emerald-500 hover:bg-emerald-50 active:border-emerald-600 active:bg-emerald-100"
              : "border-slate-200 hover:border-slate-400 hover:bg-slate-50 active:border-slate-500 active:bg-slate-100"
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="text-xs font-semibold uppercase leading-snug text-slate-500">
              Net Balance (Total)
            </div>
            <span
              className={`p-2 rounded-lg shrink-0 transition-colors duration-200 ${
                report.totals.amount < 0
                  ? "bg-red-50 text-red-600 group-hover:bg-red-600 group-hover:text-white"
                  : report.totals.amount > 0
                  ? "bg-emerald-50 text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white"
                  : "bg-slate-100 text-slate-500 group-hover:bg-slate-700 group-hover:text-white"
              }`}
            >
              <IndianRupee className="w-4 h-4" />
            </span>
          </div>
          <div
            className={`mt-2 text-lg sm:text-xl font-bold tabular-nums truncate ${
              report.totals.amount < 0
                ? "text-red-600"
                : report.totals.amount > 0
                ? "text-emerald-700"
                : "text-slate-900"
            }`}
          >
            {formatSignedInr(report.totals.amount)}
          </div>
        </div>

        <div
          title={`Dealers Owe Us (−): ${formatSignedInr(kpis.owes)}`}
          className="group flex flex-col justify-between h-full min-h-[98px] text-left bg-white p-4 rounded-2xl border border-red-200 shadow-xs cursor-default select-none transition-[background-color,border-color,box-shadow] duration-200 hover:border-red-500 hover:bg-red-50 hover:shadow-md active:border-red-600 active:bg-red-100 active:shadow-md touch-manipulation"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="text-xs font-semibold uppercase leading-snug text-red-700">
              Dealers Owe Us (−)
            </div>
            <span className="p-2 rounded-lg shrink-0 bg-red-50 text-red-600 transition-colors duration-200 group-hover:bg-red-600 group-hover:text-white">
              <TrendingDown className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2 text-lg sm:text-xl font-bold text-red-600 tabular-nums truncate">
            {formatSignedInr(kpis.owes)}
          </div>
        </div>

        <div
          title={`Dealer Advances (+): ${formatSignedInr(kpis.advance)}`}
          className="group flex flex-col justify-between h-full min-h-[98px] text-left bg-white p-4 rounded-2xl border border-emerald-200 shadow-xs cursor-default select-none transition-[background-color,border-color,box-shadow] duration-200 hover:border-emerald-500 hover:bg-emerald-50 hover:shadow-md active:border-emerald-600 active:bg-emerald-100 active:shadow-md touch-manipulation"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="text-xs font-semibold uppercase leading-snug text-emerald-700">
              Dealer Advances (+)
            </div>
            <span className="p-2 rounded-lg shrink-0 bg-emerald-50 text-emerald-600 transition-colors duration-200 group-hover:bg-emerald-600 group-hover:text-white">
              <TrendingUp className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2 text-lg sm:text-xl font-bold text-emerald-700 tabular-nums truncate">
            {formatSignedInr(kpis.advance)}
          </div>
        </div>

        <div
          title={`Closing Stock / Reg. Pending: ${report.totals.stock.stock} / ${report.totals.registration.closing}`}
          className="group flex flex-col justify-between h-full min-h-[98px] text-left bg-white p-4 rounded-2xl border border-blue-200 shadow-xs cursor-default select-none transition-[background-color,border-color,box-shadow] duration-200 hover:border-blue-500 hover:bg-blue-50 hover:shadow-md active:border-blue-600 active:bg-blue-100 active:shadow-md touch-manipulation"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="text-xs font-semibold uppercase leading-snug text-blue-700">
              Closing Stock / Reg. Pending
            </div>
            <span className="p-2 rounded-lg shrink-0 bg-blue-50 text-blue-600 transition-colors duration-200 group-hover:bg-blue-600 group-hover:text-white">
              <CheckCircle2 className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2 text-lg sm:text-xl font-bold text-blue-700 tabular-nums truncate">
            {report.totals.stock.stock}
            <span className="text-sm sm:text-base text-amber-700"> / {report.totals.registration.closing}</span>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-2.5 sm:p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3">
          <div className="grid grid-cols-2 gap-1.5 w-full sm:flex sm:flex-wrap sm:items-center sm:gap-2 sm:w-auto sm:max-w-full sm:shrink-0">
            {FILTER_TABS.map((tab) => {
              const active = balanceFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setBalanceFilter(tab.id)}
                  aria-pressed={active}
                  className={`${FILTER_TAB_BUTTON.base} ${
                    active ? FILTER_TAB_BUTTON.active : FILTER_TAB_BUTTON.inactive
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
          <div className={SEARCH_BAR_WRAPPER}>
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search dealer or LOC..."
              className={SEARCH_BAR_INPUT}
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

      {isAddDealerOpen && (
        <YbcDealerEditorModal
          key="ledger-add-ybc-dealer"
          isOpen={isAddDealerOpen}
          defaultBranchId="BR001"
          isSaving={isSavingDealer}
          onClose={() => setIsAddDealerOpen(false)}
          onSave={saveDealer}
        />
      )}
      </div>

      <YbcTabLoader
        containerRef={rootRef}
        isLoading={showLoader}
        label="Loading..."
      />
    </div>
  );
};
