"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRightLeft,
  CalendarClock,
  Download,
  FileSpreadsheet,
  Landmark,
  RotateCcw,
  Search,
  Warehouse,
} from "lucide-react";
import toast from "react-hot-toast";
import { CustomDatePicker } from "@/components/ui/CustomDatePicker";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import { getLocalDealershipBranches } from "@/core/config";
import {
  DealerLedgerTable,
  LEDGER_TX_META,
  buildDealerStatement,
} from "@/features/accounts";
import { BUTTON_VARIANTS } from "@/shared/ui/buttonStyles";
import { CircleSegmentLoader } from "@/shared/ui/CircleSegmentLoader";
import { ExportDropdown } from "@/shared/ui/ExportDropdown";
import { formatInr } from "@/shared/utils/currency";
import { VehicleRecord } from "@/types/inventory";
import {
  downloadDealerLedgerExcel,
  downloadDealerLedgerPdf,
  downloadReturnsRegisterExcel,
  downloadReturnsRegisterPdf,
  downloadTransfersRegisterExcel,
  downloadTransfersRegisterPdf,
  downloadYbcAccountWorkbook,
  downloadYbcReportPdf,
  exportDailyEodExcel,
  exportDailyEodPdf,
  exportMasterAllReportsWorkbook,
  exportPurchaseGstExcel,
  exportPurchaseGstPdf,
  exportStockAgingExcel,
  exportStockAgingPdf,
} from "../reports.export";
import { DatePreset, ReportTabId } from "../reports.schema";
import { useReports } from "../useReports";
import { ReportPreviewTables } from "./ReportPreviewTables";
import { YbcMasterReportTable } from "@/features/accounts/components/YbcMasterReportTable";

interface ReportsWorkspaceProps {
  vehicles: VehicleRecord[];
  selectedBranch: string;
}

const REPORT_TABS: { id: ReportTabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "stock-aging", label: "Stock & Aging", icon: Warehouse },
  { id: "purchase-gst", label: "Purchase & GST", icon: FileSpreadsheet },
  { id: "transfers", label: "Stock Transfers", icon: ArrowRightLeft },
  { id: "returns", label: "Vehicle Returns", icon: RotateCcw },
  { id: "ybc-accounts", label: "YBC Accounts", icon: Landmark },
  { id: "daily-eod", label: "Daily EOD Summary", icon: CalendarClock },
];

const DATE_PRESETS: { id: DatePreset; label: string }[] = [
  { id: "ALL", label: "All Time" },
  { id: "TODAY", label: "Today" },
  { id: "7D", label: "Last 7 Days" },
  { id: "THIS_MONTH", label: "This Month" },
  { id: "CUSTOM", label: "Custom" },
];

export const ReportsWorkspace: React.FC<ReportsWorkspaceProps> = ({
  vehicles,
  selectedBranch,
}) => {
  const {
    activeReport,
    setActiveReport,
    datePreset,
    setDatePreset,
    customStart,
    setCustomStart,
    customEnd,
    setCustomEnd,
    branchId,
    setBranchId,
    searchTerm,
    setSearchTerm,
    stockRows,
    purchaseReport,
    transferReport,
    returnReport,
    ybcReport,
    ybcMaster,
    ybcDealers,
    ledgerEntries,
    liveTransfers,
    returns,
    buildYbcStatements,
    eodReport,
    isLoading,
    dbError,
  } = useReports(vehicles, selectedBranch);

  const [activeSubDealerId, setActiveSubDealerId] = useState<string | null>(null);
  const [ledgerSearch, setLedgerSearch] = useState("");
  const [ledgerTypeFilter, setLedgerTypeFilter] = useState("ALL");

  const localBranches = getLocalDealershipBranches();

  const activeSubDealer = useMemo(() => {
    if (activeReport !== "ybc-accounts" || !activeSubDealerId) return null;
    return ybcDealers.find((d) => d.subDealerId === activeSubDealerId) || null;
  }, [activeReport, activeSubDealerId, ybcDealers]);

  const activeDealerStatement = useMemo(() => {
    if (!activeSubDealer) return null;
    return buildDealerStatement({
      subDealerId: activeSubDealer.subDealerId,
      dealerCode: activeSubDealer.dealerCode,
      dealerName: activeSubDealer.dealerName,
      city: activeSubDealer.city,
      openingBalance: activeSubDealer.openingBalance || 0,
      entries: ledgerEntries.filter((e) => e.subDealerId === activeSubDealer.subDealerId),
      transfers: liveTransfers,
      returns,
      asOfDate: ybcMaster.period.asOfDate,
    });
  }, [activeSubDealer, ledgerEntries, liveTransfers, returns, ybcMaster.period.asOfDate]);

  const filteredDealerRows = useMemo(() => {
    if (!activeDealerStatement) return [];
    const q = ledgerSearch.trim().toLowerCase();
    return activeDealerStatement.rows.filter((r) => {
      if (ledgerTypeFilter !== "ALL" && r.txType !== ledgerTypeFilter && r.txType !== "OPENING") {
        return false;
      }
      if (!q) return true;
      return (
        r.particular.toLowerCase().includes(q) ||
        r.billNo.toLowerCase().includes(q) ||
        r.modelCode.toLowerCase().includes(q)
      );
    });
  }, [activeDealerStatement, ledgerSearch, ledgerTypeFilter]);

  const handleOpenSubDealer = (subDealerId: string) => {
    setActiveSubDealerId(subDealerId || null);
    setLedgerSearch("");
    setLedgerTypeFilter("ALL");
  };

  const handleSelectReportTab = (tab: ReportTabId) => {
    setActiveReport(tab);
    if (tab !== "ybc-accounts") {
      setActiveSubDealerId(null);
    }
  };

  const handleExportActiveExcel = () => {
    switch (activeReport) {
      case "stock-aging":
        exportStockAgingExcel(stockRows);
        break;
      case "purchase-gst":
        exportPurchaseGstExcel(purchaseReport);
        break;
      case "transfers":
        downloadTransfersRegisterExcel(transferReport.transfers);
        break;
      case "returns":
        downloadReturnsRegisterExcel(returnReport.returns);
        break;
      case "ybc-accounts":
        if (activeDealerStatement) {
          downloadDealerLedgerExcel(activeDealerStatement);
        } else {
          downloadYbcAccountWorkbook(ybcMaster, buildYbcStatements());
        }
        break;
      case "daily-eod":
        exportDailyEodExcel(eodReport);
        break;
    }
    toast.success("Downloaded Excel (.xlsx) report");
  };

  const handleExportActivePdf = async () => {
    switch (activeReport) {
      case "stock-aging":
        await exportStockAgingPdf(stockRows);
        break;
      case "purchase-gst":
        await exportPurchaseGstPdf(purchaseReport);
        break;
      case "transfers":
        await downloadTransfersRegisterPdf(transferReport.transfers);
        break;
      case "returns":
        await downloadReturnsRegisterPdf(returnReport.returns);
        break;
      case "ybc-accounts":
        if (activeDealerStatement) {
          await downloadDealerLedgerPdf(activeDealerStatement);
        } else {
          await downloadYbcReportPdf(ybcMaster);
        }
        break;
      case "daily-eod":
        await exportDailyEodPdf(eodReport);
        break;
    }
    toast.success("Downloaded PDF report");
  };

  const handleMasterDownload = () => {
    exportMasterAllReportsWorkbook({
      stockRows,
      purchaseReport,
      transferReport,
      returnReport,
      ybcReport,
      eodReport,
    });
    toast.success("Downloaded All-in-One 6-Sheet Master Excel (.xlsx)");
  };

  const kpiCards = (() => {
    switch (activeReport) {
      case "stock-aging": {
        const avail = stockRows.reduce((s, r) => s + r.available, 0);
        const slow = stockRows.reduce((s, r) => s + r.age60Plus, 0);
        const val = stockRows.reduce((s, r) => s + r.stockValue, 0);
        const dealer = stockRows.reduce((s, r) => s + r.withDealer, 0);
        return [
          { label: "Available Stock", value: `${avail} Units`, cls: "text-emerald-700" },
          { label: "With YBC Dealers", value: `${dealer} Units`, cls: "text-blue-700" },
          { label: "Slow Moving (60+ Days)", value: `${slow} Units`, cls: "text-rose-700" },
          { label: "Active Stock Valuation", value: `₹${formatInr(val)}`, cls: "text-slate-900" },
        ];
      }
      case "purchase-gst":
        return [
          { label: "Vouchers / Units", value: `${purchaseReport.totalVouchers} / ${purchaseReport.totalUnits} u`, cls: "text-slate-900" },
          { label: "Gross Taxable", value: `₹${formatInr(purchaseReport.grossTaxable)}`, cls: "text-blue-700" },
          { label: "Total GST + CESS", value: `₹${formatInr(purchaseReport.totalGst + purchaseReport.totalCess)}`, cls: "text-amber-700" },
          { label: "Grand Net Spend", value: `₹${formatInr(purchaseReport.grandNetSpend)}`, cls: "text-emerald-700" },
        ];
      case "transfers":
        return [
          { label: "Total Challans", value: `${transferReport.totalChallans}`, cls: "text-slate-900" },
          { label: "In-Transit / Completed", value: `${transferReport.inTransitChallans} / ${transferReport.completedChallans}`, cls: "text-amber-700" },
          { label: "Units Moved (Branch / YBC)", value: `${transferReport.internalBranchUnits + transferReport.remoteTvmUnits} / ${transferReport.dealerUnits}`, cls: "text-blue-700" },
          { label: "Total Dispatch Value", value: `₹${formatInr(transferReport.totalValue)}`, cls: "text-emerald-700" },
        ];
      case "returns":
        return [
          { label: "Return Notes", value: `${returnReport.totalNotes}`, cls: "text-slate-900" },
          { label: "Total Returned Units", value: `${returnReport.totalUnits}`, cls: "text-blue-700" },
          { label: "Sub-Dealer / Branch", value: `${returnReport.dealerUnits} / ${returnReport.branchUnits}`, cls: "text-cyan-700" },
          { label: "YBC Credit Reversed", value: `₹${formatInr(returnReport.totalCreditReversed)}`, cls: "text-emerald-700" },
        ];
      case "ybc-accounts": {
        if (activeDealerStatement) {
          const opening = activeDealerStatement.rows[0]?.balance ?? 0;
          const closing = activeDealerStatement.closingBalance;
          return [
            { label: "Opening Balance", value: `₹${formatInr(opening)}`, cls: opening < 0 ? "text-rose-700" : opening > 0 ? "text-emerald-700" : "text-slate-900" },
            { label: "Total Debit (Received)", value: `₹${formatInr(activeDealerStatement.totalDebit)}`, cls: "text-emerald-700" },
            { label: "Total Credit (Billed)", value: `₹${formatInr(activeDealerStatement.totalCredit)}`, cls: "text-blue-800" },
            { label: "Closing Balance", value: `₹${formatInr(closing)}`, cls: closing < 0 ? "text-rose-700" : closing > 0 ? "text-emerald-700" : "text-slate-900" },
          ];
        }
        const owes = ybcMaster.rows.reduce((s, r) => s + Math.min(0, r.amount || 0), 0);
        const adv = ybcMaster.rows.reduce((s, r) => s + Math.max(0, r.amount || 0), 0);
        return [
          { label: "Net Balance (TOTAL)", value: `₹${formatInr(ybcMaster.totals.amount)}`, cls: ybcMaster.totals.amount < 0 ? "text-rose-700" : "text-emerald-700" },
          { label: "Dealers Owe Us (−)", value: `₹${formatInr(owes)}`, cls: "text-rose-700" },
          { label: "Dealer Advances (+)", value: `₹${formatInr(adv)}`, cls: "text-emerald-700" },
          { label: "Closing Stock / Reg. Pending", value: `${ybcMaster.totals.stock.stock} / ${ybcMaster.totals.registration.closing}`, cls: "text-slate-900" },
        ];
      }
      case "daily-eod":
        return [
          { label: "Inwarded Units", value: `${eodReport.inwardUnits}`, cls: "text-blue-700" },
          { label: "Dispatched / Returned", value: `${eodReport.transferUnits} / ${eodReport.returnUnits}`, cls: "text-amber-700" },
          { label: "YBC Payments Received", value: `₹${formatInr(eodReport.paymentsReceived)}`, cls: "text-emerald-700" },
          { label: "Closing Available Stock", value: `${eodReport.closingAvailableStock} Units`, cls: "text-slate-900" },
        ];
    }
  })();

  return (
    <div className="relative space-y-4">
      {/* Header */}
      <div className="bg-white px-4 py-3.5 sm:px-5 sm:py-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl lg:text-2xl font-bold text-slate-900 tracking-tight">
            Inventory Reports &amp; Exports
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Live Firestore management reports with direct programmatic PDF &amp; multi-sheet Excel exports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <ExportDropdown
            excelLabel={activeDealerStatement ? "Dealer Ledger Excel (.xlsx)" : "Export Active Excel (.xlsx)"}
            pdfLabel={activeDealerStatement ? "Dealer Ledger PDF (.pdf)" : "Export Active PDF (.pdf)"}
            onExportExcel={handleExportActiveExcel}
            onExportPdf={() => void handleExportActivePdf()}
          />
          <button
            type="button"
            onClick={handleMasterDownload}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer ${BUTTON_VARIANTS.primary}`}
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>Download 6-Sheet Master Excel</span>
          </button>
        </div>
      </div>

      {dbError && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
          Firestore error: {dbError}
        </div>
      )}

      {/* 6 Report Tabs */}
      <div className="bg-white p-2 rounded-2xl border border-slate-200 shadow-2xs flex flex-wrap items-center gap-1.5">
        {REPORT_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeReport === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleSelectReportTab(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                active
                  ? "bg-blue-600 text-white shadow-xs"
                  : "bg-slate-50 text-slate-700 hover:bg-slate-100"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Filters Bar */}
      <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200">
            {DATE_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setDatePreset(p.id)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  datePreset === p.id ? "bg-white text-blue-700 shadow-2xs" : "text-slate-600"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {datePreset === "CUSTOM" && (
            <div className="flex items-center gap-2">
              <div className="w-36">
                <CustomDatePicker value={customStart} onChange={setCustomStart} placeholder="Start Date" />
              </div>
              <span className="text-xs text-slate-400">to</span>
              <div className="w-36">
                <CustomDatePicker value={customEnd} onChange={setCustomEnd} placeholder="End Date" />
              </div>
            </div>
          )}

          <div className="w-48">
            <CustomDropdown
              value={branchId}
              onChange={setBranchId}
              options={[
                { value: "ALL", label: "All Branches" },
                ...localBranches.map((b) => ({
                  value: b.branchId,
                  label: `${b.branchName} (${b.branchCode})`,
                })),
              ]}
            />
          </div>
        </div>

        {!activeDealerStatement && (
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search model, voucher, dealer..."
              className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-300 text-xs sm:text-sm"
            />
          </div>
        )}
      </div>

      {/* Live KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {kpiCards.map((c) => (
          <div key={c.label} className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
            <div className="text-xs font-semibold text-slate-500">{c.label}</div>
            <div className={`text-lg sm:text-xl font-bold mt-1 tabular-nums ${c.cls}`}>
              {c.value}
            </div>
          </div>
        ))}
      </div>

      {/* Active Report Table */}
      <div
        className={`bg-white rounded-2xl border border-slate-200 shadow-xs ${
          activeReport === "ybc-accounts" ? "" : "overflow-hidden"
        }`}
      >
        {activeReport === "ybc-accounts" ? (
          activeDealerStatement ? (
            <div>
              <div className="p-3.5 border-b border-slate-200 rounded-t-2xl flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-slate-50/60">
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleOpenSubDealer("")}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer ${BUTTON_VARIANTS.secondary}`}
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>YBC REPORT</span>
                  </button>
                  <div className="w-64">
                    <CustomDropdown
                      value={activeDealerStatement.subDealerId}
                      onChange={handleOpenSubDealer}
                      placeholder="Select sub-dealer..."
                      searchPlaceholder="Search sub-dealer..."
                      options={ybcDealers.map((d) => ({
                        value: d.subDealerId,
                        label: d.dealerName,
                        subLabel: d.dealerCode,
                      }))}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="w-48">
                    <CustomDropdown
                      value={ledgerTypeFilter}
                      onChange={setLedgerTypeFilter}
                      options={[
                        { value: "ALL", label: "All Entry Types" },
                        ...Object.entries(LEDGER_TX_META).map(([k, v]) => ({ value: k, label: v.label })),
                      ]}
                    />
                  </div>
                  <div className="relative w-full sm:w-56">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={ledgerSearch}
                      onChange={(e) => setLedgerSearch(e.target.value)}
                      placeholder="Search particular, chassis, bill no..."
                      className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-300 text-xs bg-white"
                    />
                  </div>
                </div>
              </div>
              <DealerLedgerTable statement={activeDealerStatement} rows={filteredDealerRows} />
            </div>
          ) : (
            <div className="p-3 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-1">
                <p className="text-xs text-slate-600">
                  Click any blue dealer name or select a sub-dealer to view its ledger report.
                </p>
                <div className="w-full sm:w-64">
                  <CustomDropdown
                    value=""
                    onChange={handleOpenSubDealer}
                    placeholder="Open sub-dealer ledger..."
                    searchPlaceholder="Search sub-dealer..."
                    menuAlign="right"
                    options={ybcDealers.map((d) => ({
                      value: d.subDealerId,
                      label: d.dealerName,
                      subLabel: d.dealerCode,
                    }))}
                  />
                </div>
              </div>
              <YbcMasterReportTable
                report={ybcMaster}
                rows={ybcMaster.rows}
                totals={ybcMaster.totals}
                onOpenDealer={handleOpenSubDealer}
              />
            </div>
          )
        ) : (
          <ReportPreviewTables
            activeReport={activeReport}
            stockRows={stockRows}
            purchaseReport={purchaseReport}
            transferReport={transferReport}
            returnReport={returnReport}
            ybcReport={ybcReport}
            eodReport={eodReport}
          />
        )}
      </div>

      {isLoading && (
        <div className="absolute inset-0 z-50 bg-white/40">
          <CircleSegmentLoader fillContainer label="Compiling live reports..." />
        </div>
      )}
    </div>
  );
};

