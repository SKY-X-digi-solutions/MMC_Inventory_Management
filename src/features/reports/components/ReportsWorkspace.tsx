"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRightLeft,
  BookOpen,
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock3,
  FileSpreadsheet,
  IndianRupee,
  Landmark,
  Layers3,
  PackageCheck,
  Receipt,
  RotateCcw,
  Search,
  TrendingDown,
  TrendingUp,
  Warehouse,
} from "lucide-react";
import toast from "react-hot-toast";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import { DateRangeFilterPopover } from "@/components/ui/DateRangeFilterPopover";
import { getLocalDealershipBranches } from "@/core/config";
import {
  DealerLedgerTable,
  LEDGER_TX_META,
  buildDealerStatement,
} from "@/features/accounts";
import {
  BUTTON_VARIANTS,
  FILTER_TAB_BUTTON,
  HEADER_TAB_BUTTON,
  HEADER_TAB_GROUP,
  SEARCH_BAR_INPUT,
  SEARCH_BAR_WRAPPER,
} from "@/shared/ui/buttonStyles";
import { ScopedContentLoader } from "@/shared/ui/ScopedContentLoader";
import { ExportDropdown } from "@/shared/ui/ExportDropdown";
import { DASHBOARD_PAGE_ICONS, PageHeading } from "@/shared/ui/PageHeading";
import { PaginationBar } from "@/shared/ui/PaginationBar";
import { formatInr, formatSignedInr } from "@/shared/utils/currency";
import { VehicleRecord } from "@/types/inventory";
import {
  ModelReportExportContext,
  downloadDealerLedgerExcel,
  downloadDealerLedgerPdf,
  downloadReturnsRegisterExcel,
  downloadReturnsRegisterPdf,
  downloadTransfersRegisterExcel,
  downloadTransfersRegisterPdf,
  downloadYbcAccountWorkbook,
  downloadYbcReportPdf,
  exportDailyEodCsv,
  exportDailyEodExcel,
  exportDailyEodMetricExcel,
  exportDailyEodMetricPdf,
  exportDailyEodPdf,
  exportDailyUploadCsv,
  exportDailyUploadPdf,
  exportDealerLedgerCsv,
  exportMasterAllReportsWorkbook,
  exportModelReportCsv,
  exportModelReportExcel,
  exportModelReportPdf,
  exportModelWiseStockCsv,
  exportModelWiseStockPdf,
  exportColorMasterCsv,
  exportColorMasterPdf,
  exportOverallAgingValuationExcel,
  exportPurchaseGstCsv,
  exportPurchaseGstExcel,
  exportPurchaseGstPdf,
  exportReturnsCsv,
  exportStockAgingCsv,
  exportStockAgingExcel,
  exportStockAgingPdf,
  exportStockTrackerExcel,
  exportSupplierLedgerCsv,
  exportSupplierLedgerExcel,
  exportSupplierLedgerPdf,
  exportTransfersCsv,
  exportVehicleValuationReportExcel,
  exportYbcMasterCsv,
} from "../reports.export";
import {
  DailyEodMetricKey,
  ReportTabId,
  StockAgingModelRow,
  StockReportSubView,
} from "../reports.schema";
import { matchesModelFilter, normalizeModelFilterKey } from "../reports.service";
import { useReports } from "../useReports";
import { MarginReportsPanel } from "./MarginReportsPanel";
import { ReportPreviewTables } from "./ReportPreviewTables";
import {
  DEFAULT_MARGIN_CATALOG_2026_12_08,
  MARGIN_EFFECTIVE_DATE,
  computeMarginRow,
  exportInvMarginPricePdf,
  exportInvMarginWorkbookExcel,
} from "../marginReports.service";
import { StockTrackerTables } from "./StockTrackerTables";
import { YbcMasterReportTable } from "@/features/accounts/components/YbcMasterReportTable";
import "../reports.ipad.css";

interface ReportsWorkspaceProps {
  vehicles: VehicleRecord[];
  selectedBranch: string;
}

const STOCK_SUB_VIEWS: { id: StockReportSubView; label: string }[] = [
  { id: "model-wise", label: "Model Wise Stock" },
  { id: "model-colour", label: "Model Colour Master" },
  { id: "daily-upload", label: "Daily Stock Upload" },
  { id: "aging", label: "Aging & Valuation" },
];

const REPORT_TABS: { id: ReportTabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "stock-aging", label: "Stock & Aging", icon: Warehouse },
  { id: "margin-price", label: "Margin & Price List", icon: IndianRupee },
  { id: "purchase-gst", label: "Purchase & GST", icon: FileSpreadsheet },
  { id: "purchase-ledger", label: "Purchase Ledger", icon: BookOpen },
  { id: "transfers", label: "Stock Transfers", icon: ArrowRightLeft },
  { id: "returns", label: "Vehicle Returns", icon: RotateCcw },
  { id: "ybc-accounts", label: "YBC Accounts", icon: Landmark },
  { id: "daily-eod", label: "Daily EOD Summary", icon: CalendarClock },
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
    modelCode,
    setModelCode,
    modelOptions,
    searchTerm,
    setSearchTerm,
    filteredVehicles,
    stockRows,
    chassisAgingRows,
    stockTracker,
    purchaseReport,
    supplierLedgerReport,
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

  const [stockSubView, setStockSubView] = useState<StockReportSubView>("model-wise");
  const [activeSubDealerId, setActiveSubDealerId] = useState<string | null>(null);
  const [ledgerSearch, setLedgerSearch] = useState("");
  const [ledgerTypeFilter, setLedgerTypeFilter] = useState("ALL");

  const localBranches = getLocalDealershipBranches();
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setCurrentPage(1);
  }, [activeReport, stockSubView, datePreset, customStart, customEnd, branchId, modelCode, searchTerm]);

  const totalReportItems = useMemo(() => {
    switch (activeReport) {
      case "stock-aging":
        if (stockSubView === "model-wise") return stockTracker.modelWiseRows.length;
        if (stockSubView === "model-colour") return stockTracker.colorMasterRows.length;
        if (stockSubView === "daily-upload") return stockTracker.uploadRows.length;
        return stockRows.length;
      case "margin-price":
        return DEFAULT_MARGIN_CATALOG_2026_12_08.length;
      case "purchase-gst":
        return purchaseReport.vouchers.length;
      case "purchase-ledger":
        return supplierLedgerReport.rows.length;
      case "transfers":
        return transferReport.transfers.length;
      case "returns":
        return returnReport.returns.length;
      case "ybc-accounts":
        return ybcMaster.rows.length;
      case "daily-eod":
        return eodReport.rows.length;
    }
  }, [
    activeReport,
    stockSubView,
    stockTracker.modelWiseRows.length,
    stockTracker.colorMasterRows.length,
    stockTracker.uploadRows.length,
    stockRows.length,
    purchaseReport.vouchers.length,
    supplierLedgerReport.rows.length,
    transferReport.transfers.length,
    returnReport.returns.length,
    ybcMaster.rows.length,
    eodReport.rows.length,
  ]);

  const totalPages = Math.max(1, Math.ceil(totalReportItems / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const pageStart = (safePage - 1) * pageSize;
  const pageEnd = pageStart + pageSize;

  const pagedStockRows = useMemo(
    () => stockRows.slice(pageStart, pageEnd),
    [stockRows, pageStart, pageEnd]
  );
  const pagedTrackerUploadRows = useMemo(
    () => stockTracker.uploadRows.slice(pageStart, pageEnd),
    [stockTracker.uploadRows, pageStart, pageEnd]
  );
  const pagedPurchaseReport = useMemo(
    () => ({ ...purchaseReport, vouchers: purchaseReport.vouchers.slice(pageStart, pageEnd) }),
    [purchaseReport, pageStart, pageEnd]
  );
  const pagedSupplierLedgerRows = useMemo(
    () => supplierLedgerReport.rows.slice(pageStart, pageEnd),
    [supplierLedgerReport.rows, pageStart, pageEnd]
  );
  const pagedTransferReport = useMemo(
    () => ({ ...transferReport, transfers: transferReport.transfers.slice(pageStart, pageEnd) }),
    [transferReport, pageStart, pageEnd]
  );
  const pagedReturnReport = useMemo(
    () => ({ ...returnReport, returns: returnReport.returns.slice(pageStart, pageEnd) }),
    [returnReport, pageStart, pageEnd]
  );
  const pagedYbcRows = useMemo(
    () => ybcMaster.rows.slice(pageStart, pageEnd),
    [ybcMaster.rows, pageStart, pageEnd]
  );
  const pagedEodReport = useMemo(
    () => ({ ...eodReport, rows: eodReport.rows.slice(pageStart, pageEnd) }),
    [eodReport, pageStart, pageEnd]
  );

  const closingStockVehicles = useMemo(
    () =>
      vehicles.filter(
        (v) =>
          (branchId === "ALL" || v.branchId === branchId) &&
          matchesModelFilter(modelCode, v.modelCode, v.modelName) &&
          (v.status === "AVAILABLE" || v.status === "WITH_DEALER")
      ),
    [vehicles, branchId, modelCode]
  );

  const eodExportContext = useMemo(
    () => ({
      dateLabel: eodReport.dateLabel,
      purchaseReport,
      transferReport,
      returnReport,
      ybcReport,
      closingStockVehicles,
    }),
    [eodReport.dateLabel, purchaseReport, transferReport, returnReport, ybcReport, closingStockVehicles]
  );

  const handleDownloadEodExcel = (metricKey: DailyEodMetricKey) => {
    const ok = exportDailyEodMetricExcel(metricKey, eodExportContext);
    if (ok) toast.success("Downloaded Excel (.xlsx) report");
    else toast.error("No records available for this metric");
  };

  const handleDownloadEodPdf = async (metricKey: DailyEodMetricKey) => {
    const ok = await exportDailyEodMetricPdf(metricKey, eodExportContext);
    if (ok) toast.success("Downloaded PDF report");
    else toast.error("No records available for this metric");
  };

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

  const selectedModelMeta = useMemo(
    () => modelOptions.find((m) => m.value === modelCode) || null,
    [modelOptions, modelCode]
  );

  const selectedBranchLabel = useMemo(() => {
    if (branchId === "ALL") return "All Branches";
    const found = localBranches.find((b) => b.branchId === branchId);
    return found ? `${found.branchName} (${found.branchCode})` : branchId;
  }, [branchId, localBranches]);

  const buildModelExportContext = (
    targetRow?: StockAgingModelRow
  ): ModelReportExportContext => {
    if (targetRow) {
      const targetKey = normalizeModelFilterKey(targetRow.modelCode, targetRow.modelName);
      const rowVehicles = filteredVehicles.filter(
        (v) =>
          matchesModelFilter(targetKey, v.modelCode, v.modelName) &&
          (v.branchName || v.branchId || "Tirupattur") === targetRow.branchName
      );
      return {
        modelKey: targetKey,
        modelCode: targetRow.modelCode,
        modelName: targetRow.modelName,
        scopeLabel: targetRow.branchName,
        stockRows: [targetRow],
        vehicles: rowVehicles,
        purchaseReport,
        transferReport,
        returnReport,
      };
    }

    return {
      modelKey: modelCode,
      modelCode: selectedModelMeta?.subLabel || modelCode,
      modelName: selectedModelMeta?.label || modelCode,
      scopeLabel: selectedBranchLabel,
      stockRows,
      vehicles: filteredVehicles,
      purchaseReport,
      transferReport,
      returnReport,
    };
  };

  const handleDownloadModelCsv = (row: StockAgingModelRow) => {
    exportModelReportCsv(buildModelExportContext(row));
    toast.success(`Downloaded ${row.modelName} CSV report`);
  };

  const handleDownloadModelExcel = (row: StockAgingModelRow) => {
    exportModelReportExcel(buildModelExportContext(row));
    toast.success(`Downloaded ${row.modelName} Excel (.xlsx) report`);
  };

  const handleDownloadModelPdf = async (row: StockAgingModelRow) => {
    await exportModelReportPdf(buildModelExportContext(row));
    toast.success(`Downloaded ${row.modelName} PDF report`);
  };

  const handleExportActiveCsv = () => {
    switch (activeReport) {
      case "stock-aging":
        if (stockSubView === "model-wise") {
          exportModelWiseStockCsv(stockTracker);
        } else if (stockSubView === "model-colour") {
          exportColorMasterCsv(stockTracker);
        } else if (stockSubView === "daily-upload") {
          exportDailyUploadCsv(stockTracker);
        } else if (modelCode !== "ALL") {
          exportModelReportCsv(buildModelExportContext());
        } else {
          exportStockAgingCsv(stockRows);
        }
        break;
      case "margin-price":
        exportInvMarginWorkbookExcel(DEFAULT_MARGIN_CATALOG_2026_12_08.map(computeMarginRow), MARGIN_EFFECTIVE_DATE);
        return;
      case "purchase-gst":
        exportPurchaseGstCsv(purchaseReport);
        break;
      case "purchase-ledger":
        exportSupplierLedgerCsv(supplierLedgerReport.rows);
        break;
      case "transfers":
        exportTransfersCsv(transferReport.transfers);
        break;
      case "returns":
        exportReturnsCsv(returnReport.returns);
        break;
      case "ybc-accounts":
        if (activeDealerStatement) {
          exportDealerLedgerCsv(activeDealerStatement);
        } else {
          exportYbcMasterCsv(ybcMaster);
        }
        break;
      case "daily-eod":
        exportDailyEodCsv(eodReport);
        break;
    }
    toast.success("Downloaded CSV report");
  };

  const handleExportActiveExcel = () => {
    switch (activeReport) {
      case "stock-aging":
        if (stockSubView !== "aging") {
          exportStockTrackerExcel(stockTracker, stockRows);
        } else if (modelCode !== "ALL") {
          exportModelReportExcel(buildModelExportContext());
        } else {
          exportStockAgingExcel(stockRows);
        }
        break;
      case "margin-price":
        exportInvMarginWorkbookExcel(DEFAULT_MARGIN_CATALOG_2026_12_08.map(computeMarginRow), MARGIN_EFFECTIVE_DATE);
        break;
      case "purchase-gst":
        exportPurchaseGstExcel(purchaseReport);
        break;
      case "purchase-ledger":
        exportSupplierLedgerExcel(supplierLedgerReport.rows, supplierLedgerReport.summary);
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
    const modelNote =
      modelCode !== "ALL"
        ? `Model: ${selectedModelMeta?.label || modelCode}`
        : undefined;
    switch (activeReport) {
      case "stock-aging":
        if (stockSubView === "model-wise") {
          await exportModelWiseStockPdf(stockTracker);
        } else if (stockSubView === "model-colour") {
          await exportColorMasterPdf(stockTracker);
        } else if (stockSubView === "daily-upload") {
          await exportDailyUploadPdf(stockTracker);
        } else if (modelCode !== "ALL") {
          await exportModelReportPdf(buildModelExportContext());
        } else {
          await exportStockAgingPdf(stockRows);
        }
        break;
      case "margin-price":
        exportInvMarginPricePdf(DEFAULT_MARGIN_CATALOG_2026_12_08.map(computeMarginRow), MARGIN_EFFECTIVE_DATE);
        break;
      case "purchase-gst":
        await exportPurchaseGstPdf(purchaseReport, modelNote);
        break;
      case "purchase-ledger":
        await exportSupplierLedgerPdf(supplierLedgerReport.rows, supplierLedgerReport.summary);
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

  type KpiTone = "slate" | "blue" | "emerald" | "amber" | "rose" | "cyan";
  const KPI_TONE_STYLES: Record<
    KpiTone,
    { card: string; label: string; value: string; iconWrap: string }
  > = {
    slate: {
      card: "border-slate-200 hover:border-slate-400 hover:bg-slate-50 active:border-slate-500 active:bg-slate-100",
      label: "text-slate-500",
      value: "text-slate-900",
      iconWrap: "bg-slate-100 text-slate-500 group-hover:bg-slate-700 group-hover:text-white group-active:bg-slate-700 group-active:text-white",
    },
    blue: {
      card: "border-blue-200 hover:border-blue-500 hover:bg-blue-50 active:border-blue-600 active:bg-blue-100",
      label: "text-blue-700",
      value: "text-blue-700",
      iconWrap: "bg-blue-50 text-blue-600 group-hover:bg-blue-600 group-hover:text-white group-active:bg-blue-600 group-active:text-white",
    },
    emerald: {
      card: "border-emerald-200 hover:border-emerald-500 hover:bg-emerald-50 active:border-emerald-600 active:bg-emerald-100",
      label: "text-emerald-700",
      value: "text-emerald-700",
      iconWrap: "bg-emerald-50 text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white group-active:bg-emerald-600 group-active:text-white",
    },
    amber: {
      card: "border-amber-200 hover:border-amber-500 hover:bg-amber-50 active:border-amber-600 active:bg-amber-100",
      label: "text-amber-700",
      value: "text-amber-700",
      iconWrap: "bg-amber-50 text-amber-600 group-hover:bg-amber-500 group-hover:text-white group-active:bg-amber-500 group-active:text-white",
    },
    rose: {
      card: "border-rose-200 hover:border-rose-500 hover:bg-rose-50 active:border-rose-600 active:bg-rose-100",
      label: "text-rose-700",
      value: "text-rose-700",
      iconWrap: "bg-rose-50 text-rose-600 group-hover:bg-rose-600 group-hover:text-white group-active:bg-rose-600 group-active:text-white",
    },
    cyan: {
      card: "border-cyan-200 hover:border-cyan-500 hover:bg-cyan-50 active:border-cyan-600 active:bg-cyan-100",
      label: "text-cyan-700",
      value: "text-cyan-700",
      iconWrap: "bg-cyan-50 text-cyan-600 group-hover:bg-cyan-600 group-hover:text-white group-active:bg-cyan-600 group-active:text-white",
    },
  };

  const kpiCards: {
    label: string;
    value: string;
    tone: KpiTone;
    icon: React.ComponentType<{ className?: string }>;
  }[] = (() => {
    switch (activeReport) {
      case "stock-aging": {
        const avail = stockRows.reduce((s, r) => s + r.available, 0);
        const slow = stockRows.reduce((s, r) => s + r.ageAbove1y, 0);
        const val = stockRows.reduce((s, r) => s + r.stockValue, 0);
        const dealer = stockRows.reduce((s, r) => s + r.withDealer, 0);
        return [
          { label: "Available Stock", value: `${avail} Units`, tone: "emerald", icon: PackageCheck },
          { label: "With YBC Dealers", value: `${dealer} Units`, tone: "blue", icon: Building2 },
          { label: "Above 1 Year Stock", value: `${slow} Units`, tone: "rose", icon: AlertTriangle },
          { label: "Active Stock Valuation", value: `₹${formatInr(val)}`, tone: "slate", icon: IndianRupee },
        ];
      }
      case "margin-price":
        return [
          { label: "Total Models", value: `${DEFAULT_MARGIN_CATALOG_2026_12_08.length} Models`, tone: "slate", icon: Layers3 },
          { label: "Effective Date", value: MARGIN_EFFECTIVE_DATE, tone: "blue", icon: CalendarClock },
          { label: "Sub-Dealer Margin", value: "YBC 70% / KND 50%", tone: "emerald", icon: TrendingUp },
          { label: "Exports", value: "3 PDFs + Excel", tone: "amber", icon: FileSpreadsheet },
        ];
      case "purchase-gst":
        return [
          { label: "Vouchers / Units", value: `${purchaseReport.totalVouchers} / ${purchaseReport.totalUnits} u`, tone: "slate", icon: Layers3 },
          { label: "Gross Taxable", value: `₹${formatInr(purchaseReport.grossTaxable)}`, tone: "blue", icon: Receipt },
          { label: "Total GST + CESS", value: `₹${formatInr(purchaseReport.totalGst + purchaseReport.totalCess)}`, tone: "amber", icon: FileSpreadsheet },
          { label: "Grand Net Spend", value: `₹${formatInr(purchaseReport.grandNetSpend)}`, tone: "emerald", icon: IndianRupee },
        ];
      case "purchase-ledger": {
        const s = supplierLedgerReport.summary;
        return [
          { label: "Total Purchased (Credit)", value: `₹${formatInr(s.totalPurchased)}`, tone: "blue", icon: TrendingDown },
          { label: "Total Paid (Debit)", value: `₹${formatInr(s.totalPaid)}`, tone: "amber", icon: TrendingUp },
          { label: "Net Payable Balance", value: formatSignedInr(s.netBalance), tone: s.netBalance < 0 ? "rose" : "emerald", icon: IndianRupee },
          { label: "Vehicles / Vouchers", value: `${s.vehicleCount} / ${s.voucherCount}`, tone: "slate", icon: Layers3 },
        ];
      }
      case "transfers":
        return [
          { label: "Total Challans", value: `${transferReport.totalChallans}`, tone: "slate", icon: Layers3 },
          { label: "In-Transit / Completed", value: `${transferReport.inTransitChallans} / ${transferReport.completedChallans}`, tone: "amber", icon: Clock3 },
          { label: "Units Moved (Branch / YBC)", value: `${transferReport.internalBranchUnits + transferReport.remoteTvmUnits} / ${transferReport.dealerUnits}`, tone: "blue", icon: ArrowRightLeft },
          { label: "Total Dispatch Value", value: `₹${formatInr(transferReport.totalValue)}`, tone: "emerald", icon: IndianRupee },
        ];
      case "returns":
        return [
          { label: "Return Notes", value: `${returnReport.totalNotes}`, tone: "slate", icon: Layers3 },
          { label: "Total Returned Units", value: `${returnReport.totalUnits}`, tone: "blue", icon: RotateCcw },
          { label: "Sub-Dealer / Branch", value: `${returnReport.dealerUnits} / ${returnReport.branchUnits}`, tone: "cyan", icon: Building2 },
          { label: "YBC Credit Reversed", value: `₹${formatInr(returnReport.totalCreditReversed)}`, tone: "emerald", icon: IndianRupee },
        ];
      case "ybc-accounts": {
        if (activeDealerStatement) {
          const opening = activeDealerStatement.rows[0]?.balance ?? 0;
          const closing = activeDealerStatement.closingBalance;
          return [
            { label: "Opening Balance", value: formatSignedInr(opening), tone: opening < 0 ? "rose" : opening > 0 ? "emerald" : "slate", icon: IndianRupee },
            { label: "Total Debit (Received)", value: `₹${formatInr(activeDealerStatement.totalDebit)}`, tone: "amber", icon: TrendingUp },
            { label: "Total Credit (Billed)", value: `₹${formatInr(activeDealerStatement.totalCredit)}`, tone: "blue", icon: TrendingDown },
            { label: "Closing Balance", value: formatSignedInr(closing), tone: closing < 0 ? "rose" : closing > 0 ? "emerald" : "slate", icon: CheckCircle2 },
          ];
        }
        const owes = ybcMaster.rows.reduce((s, r) => s + Math.min(0, r.amount || 0), 0);
        const adv = ybcMaster.rows.reduce((s, r) => s + Math.max(0, r.amount || 0), 0);
        return [
          { label: "Net Balance (TOTAL)", value: formatSignedInr(ybcMaster.totals.amount), tone: ybcMaster.totals.amount < 0 ? "rose" : "emerald", icon: IndianRupee },
          { label: "Dealers Owe Us (−)", value: formatSignedInr(owes), tone: "rose", icon: TrendingDown },
          { label: "Dealer Advances (+)", value: formatSignedInr(adv), tone: "emerald", icon: TrendingUp },
          { label: "Closing Stock / Reg. Pending", value: `${ybcMaster.totals.stock.stock} / ${ybcMaster.totals.registration.closing}`, tone: "slate", icon: CheckCircle2 },
        ];
      }
      case "daily-eod":
        return [
          { label: "Inwarded Units", value: `${eodReport.inwardUnits}`, tone: "blue", icon: PackageCheck },
          { label: "Dispatched / Returned", value: `${eodReport.transferUnits} / ${eodReport.returnUnits}`, tone: "amber", icon: ArrowRightLeft },
          { label: "YBC Payments Received", value: `₹${formatInr(eodReport.paymentsReceived)}`, tone: "emerald", icon: IndianRupee },
          { label: "Closing Available Stock", value: `${eodReport.closingAvailableStock} Units`, tone: "slate", icon: Warehouse },
        ];
    }
  })();

  return (
    <div ref={rootRef} className="relative space-y-3 sm:space-y-4" aria-busy={isLoading}>
      <div
        className={`space-y-3 sm:space-y-4 transition-[filter] duration-200 ${
          isLoading ? "workspace-loading-content pointer-events-none select-none" : ""
        }`}
      >
      {/* Header */}
      <div className="dashboard-page-header mobile-single-row-header bg-white min-h-0 sm:min-h-[72px] px-3 py-2.5 sm:px-5 sm:py-3.5 rounded-2xl border border-slate-200 shadow-xs flex flex-row items-center justify-between gap-2 sm:gap-3">
        <PageHeading
          icon={DASHBOARD_PAGE_ICONS.reports}
          headingClassName="text-[14px] sm:text-xl lg:text-2xl font-bold text-slate-900 tracking-tight leading-tight truncate"
        >
          <span className="sm:hidden">Inventory Reports</span>
          <span className="hidden sm:inline">Inventory Reports &amp; Exports</span>
        </PageHeading>

        <div data-dashboard-actions className="flex flex-nowrap items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              const scopedVehicles =
                branchId === "ALL"
                  ? vehicles
                  : vehicles.filter((v) => v.branchId === branchId);
              const label =
                branchId === "ALL"
                  ? "All Branches"
                  : localBranches.find((b) => b.branchId === branchId)?.branchName || branchId;
              exportVehicleValuationReportExcel(scopedVehicles, label);
              toast.success("Downloaded Vehicle Valuation Report (.xlsx)");
            }}
            className="hidden sm:inline-flex items-center gap-1.5 h-10 px-3 rounded-xl border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-semibold cursor-pointer whitespace-nowrap"
            title="Download Vehicle Valuation Report (Branch, Model, Color, Qty, Unit Cost, Value)"
          >
            <FileSpreadsheet className="w-4 h-4 shrink-0" />
            <span>Valuation Report</span>
          </button>
          <button
            type="button"
            onClick={() => {
              exportOverallAgingValuationExcel(stockRows, chassisAgingRows);
              toast.success("Downloaded Overall Aging & Valuation Report (.xlsx)");
            }}
            className="hidden sm:inline-flex items-center gap-1.5 h-10 px-3 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold cursor-pointer whitespace-nowrap"
            title="Download Overall Stock Aging & Valuation Workbook (Summary + Branch + Chassis Detail)"
          >
            <FileSpreadsheet className="w-4 h-4 shrink-0" />
            <span>Aging &amp; Val Report</span>
          </button>
          <button
            type="button"
            onClick={() => {
              exportMasterAllReportsWorkbook({
                stockRows,
                purchaseReport,
                transferReport,
                returnReport,
                ybcReport,
                eodReport,
              });
              toast.success("Downloaded Master Overall Report Workbook (.xlsx)");
            }}
            className="hidden md:inline-flex items-center gap-1.5 h-10 px-3 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-800 text-xs font-semibold cursor-pointer whitespace-nowrap"
            title="Download All 6 Reports in One Overall Excel Workbook"
          >
            <FileSpreadsheet className="w-4 h-4 shrink-0" />
            <span>Overall Report</span>
          </button>
          <ExportDropdown
            csvLabel={
              activeDealerStatement
                ? "Dealer Ledger CSV (.csv)"
                : activeReport === "stock-aging" && stockSubView === "model-wise"
                ? "Model Wise Stock CSV (.csv)"
                : activeReport === "stock-aging" && stockSubView === "model-colour"
                ? "Model Colour Master CSV (.csv)"
                : activeReport === "stock-aging" && stockSubView === "daily-upload"
                ? "Daily Stock Upload CSV (.csv)"
                : modelCode !== "ALL" && activeReport === "stock-aging"
                ? "Model Report CSV (.csv)"
                : "Export Active CSV (.csv)"
            }
            excelLabel={
              activeDealerStatement
                ? "Dealer Ledger Excel (.xlsx)"
                : activeReport === "stock-aging" && stockSubView !== "aging"
                ? "Stock Tracker Workbook (.xlsx)"
                : modelCode !== "ALL" && activeReport === "stock-aging"
                ? "Model Full Workbook (.xlsx)"
                : "Export Active Excel (.xlsx)"
            }
            pdfLabel={
              activeDealerStatement
                ? "Dealer Ledger PDF (.pdf)"
                : activeReport === "stock-aging" && stockSubView === "model-wise"
                ? "Model Wise Stock PDF (.pdf)"
                : activeReport === "stock-aging" && stockSubView === "model-colour"
                ? "Model Colour Master PDF (.pdf)"
                : activeReport === "stock-aging" && stockSubView === "daily-upload"
                ? "Daily Stock Upload PDF (.pdf)"
                : modelCode !== "ALL" && activeReport === "stock-aging"
                ? "Model Report PDF (.pdf)"
                : "Export Active PDF (.pdf)"
            }
            onExportCsv={handleExportActiveCsv}
            onExportExcel={handleExportActiveExcel}
            onExportPdf={() => void handleExportActivePdf()}
          />
        </div>
      </div>

      {dbError && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
          Firestore error: {dbError}
        </div>
      )}

      {/* 6 Report Tabs */}
      <div className="bg-white p-1.5 rounded-2xl border border-slate-200 shadow-2xs">
        <div className={`${HEADER_TAB_GROUP} mobile-tab-grid-3 reports-ipad-tabs`}>
          {REPORT_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeReport === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSelectReportTab(tab.id)}
                aria-pressed={active}
                className={`${HEADER_TAB_BUTTON.base} ${
                  active ? HEADER_TAB_BUTTON.active : HEADER_TAB_BUTTON.inactive
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Filters Bar */}
      <div className="reports-ipad-filters bg-white p-3 sm:p-3.5 rounded-2xl border border-slate-200 shadow-2xs flex flex-col lg:flex-row lg:items-center gap-2.5 sm:gap-3">
        <div className="reports-ipad-filter-controls grid grid-cols-1 sm:grid-cols-3 lg:flex lg:flex-row lg:items-center gap-2 sm:gap-2.5 lg:gap-3 w-full lg:w-auto shrink-0">
          <div className="reports-ipad-date-wrap w-full lg:w-auto shrink-0">
            <DateRangeFilterPopover
              isAllSelected={datePreset === "ALL"}
              startDate={customStart}
              endDate={customEnd}
              fullWidth
              placement="down"
              triggerClassName="h-10 lg:w-auto"
              onApplyRange={(preset, fromIso, toIso) => {
                if (preset === "all") {
                  setDatePreset("ALL");
                  setCustomStart("");
                  setCustomEnd("");
                } else {
                  setDatePreset("CUSTOM");
                  setCustomStart(fromIso);
                  setCustomEnd(toIso);
                }
              }}
              matchingLabel={`${totalReportItems} ${totalReportItems === 1 ? "entry" : "entries"}`}
              popoverAlign="left"
            />
          </div>

          <div className="reports-ipad-branch-wrap w-full lg:w-44 xl:w-48 shrink-0">
            <CustomDropdown
              value={branchId}
              onChange={setBranchId}
              placement="down"
              options={[
                { value: "ALL", label: "All Branches" },
                ...localBranches.map((b) => ({
                  value: b.branchId,
                  label: `${b.branchName} (${b.branchCode})`,
                })),
              ]}
            />
          </div>

          <div className="reports-ipad-model-wrap w-full lg:w-48 xl:w-56 shrink-0">
            <CustomDropdown
              value={modelCode}
              onChange={setModelCode}
              placement="down"
              placeholder="All Models"
              searchPlaceholder="Search model or code..."
              options={[
                { value: "ALL", label: "All Models" },
                ...modelOptions,
              ]}
            />
          </div>
        </div>

        {!activeDealerStatement && (
          <div className="relative w-full min-w-0 lg:flex-1 lg:min-w-[160px] reports-ipad-search-wrap">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search model, voucher, dealer..."
              className={`app-form-control ${SEARCH_BAR_INPUT}`}
            />
          </div>
        )}
      </div>

      {/* Live KPI Cards */}
      <div className="dashboard-kpi-grid reports-ipad-kpi-grid grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        {kpiCards.map((c) => {
          const tone = KPI_TONE_STYLES[c.tone];
          const Icon = c.icon;
          return (
            <div
              key={c.label}
              title={`${c.label}: ${c.value}`}
              className={`group flex flex-col justify-between h-full min-h-[98px] text-left bg-white p-4 rounded-2xl border shadow-xs cursor-default select-none transition-all duration-200 hover:shadow-md active:shadow-md touch-manipulation ${tone.card}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className={`reports-ipad-kpi-label text-xs font-semibold uppercase leading-snug ${tone.label}`}>
                  {c.label}
                </div>
                <span className={`reports-ipad-kpi-icon p-2 rounded-lg shrink-0 transition-colors duration-200 ${tone.iconWrap}`}>
                  <Icon className="w-4 h-4" />
                </span>
              </div>
              <div className={`reports-ipad-kpi-value text-lg sm:text-xl font-bold mt-1 tabular-nums truncate ${tone.value}`}>
                {c.value}
              </div>
            </div>
          );
        })}
      </div>

      {/* Active Report Table */}
      <div
        className={`reports-ipad-table-wrap bg-white rounded-2xl border border-slate-200 shadow-xs min-w-0 ${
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

                <div className="flex flex-col sm:flex-row sm:items-center gap-2 flex-1 min-w-0 lg:justify-end">
                  <div className="w-full sm:w-48 shrink-0">
                    <CustomDropdown
                      value={ledgerTypeFilter}
                      onChange={setLedgerTypeFilter}
                      options={[
                        { value: "ALL", label: "All Entry Types" },
                        ...Object.entries(LEDGER_TX_META).map(([k, v]) => ({ value: k, label: v.label })),
                      ]}
                    />
                  </div>
                  <div className={SEARCH_BAR_WRAPPER}>
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={ledgerSearch}
                      onChange={(e) => setLedgerSearch(e.target.value)}
                      placeholder="Search particular, chassis, bill no..."
                      className={`app-form-control ${SEARCH_BAR_INPUT}`}
                    />
                  </div>
                </div>
              </div>
              <DealerLedgerTable statement={activeDealerStatement} rows={filteredDealerRows} />
            </div>
          ) : (
            <div className="p-2 sm:p-3 space-y-3">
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
                rows={pagedYbcRows}
                totals={ybcMaster.totals}
                serialOffset={pageStart}
                onOpenDealer={handleOpenSubDealer}
              />
            </div>
          )
        ) : activeReport === "stock-aging" ? (
          <div>
            <div className="p-3 sm:px-4 border-b border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-1.5 sm:gap-2 w-full sm:w-auto">
                {STOCK_SUB_VIEWS.map((sv) => {
                  const active = stockSubView === sv.id;
                  return (
                    <button
                      key={sv.id}
                      type="button"
                      onClick={() => setStockSubView(sv.id)}
                      aria-pressed={active}
                      className={`${FILTER_TAB_BUTTON.base} ${
                        active ? FILTER_TAB_BUTTON.active : FILTER_TAB_BUTTON.inactive
                      }`}
                    >
                      <span>{sv.label}</span>
                    </button>
                  );
                })}
              </div>
              <div className="text-xs font-medium text-slate-600 flex items-center gap-2">
                <span>
                  <strong className="text-slate-900">{stockTracker.grandTotal}</strong> active units across{" "}
                  <strong className="text-slate-900">{stockTracker.locations.length}</strong> locations
                </span>
                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => setSearchTerm("")}
                    className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 hover:bg-blue-100 font-semibold cursor-pointer"
                  >
                    Reset filter
                  </button>
                )}
              </div>
            </div>

            {stockSubView === "aging" ? (
              <ReportPreviewTables
                activeReport={activeReport}
                stockRows={pagedStockRows}
                purchaseReport={pagedPurchaseReport}
                supplierLedgerRows={pagedSupplierLedgerRows}
                transferReport={pagedTransferReport}
                returnReport={pagedReturnReport}
                ybcReport={ybcReport}
                eodReport={pagedEodReport}
                pageOffset={pageStart}
                onDownloadModelCsv={handleDownloadModelCsv}
                onDownloadModelExcel={handleDownloadModelExcel}
                onDownloadModelPdf={(row) => void handleDownloadModelPdf(row)}
                onDownloadEodExcel={handleDownloadEodExcel}
                onDownloadEodPdf={(metricKey) => void handleDownloadEodPdf(metricKey)}
              />
            ) : (
              <div className="p-2 sm:p-3">
                <StockTrackerTables
                  subView={stockSubView}
                  report={stockTracker}
                  pagedUploadRows={pagedTrackerUploadRows}
                  onSelectModel={(modelName) => {
                    setSearchTerm(modelName);
                    setStockSubView("model-colour");
                  }}
                />
              </div>
            )}
          </div>
        ) : activeReport === "margin-price" ? (
          <MarginReportsPanel externalSearch={searchTerm} />
        ) : (
          <ReportPreviewTables
            activeReport={activeReport}
            stockRows={pagedStockRows}
            purchaseReport={pagedPurchaseReport}
            supplierLedgerRows={pagedSupplierLedgerRows}
            transferReport={pagedTransferReport}
            returnReport={pagedReturnReport}
            ybcReport={ybcReport}
            eodReport={pagedEodReport}
            pageOffset={pageStart}
            onDownloadModelCsv={handleDownloadModelCsv}
            onDownloadModelExcel={handleDownloadModelExcel}
            onDownloadModelPdf={(row) => void handleDownloadModelPdf(row)}
            onDownloadEodExcel={handleDownloadEodExcel}
            onDownloadEodPdf={(metricKey) => void handleDownloadEodPdf(metricKey)}
          />
        )}
        {!activeDealerStatement &&
          activeReport !== "margin-price" &&
          !(activeReport === "stock-aging" && (stockSubView === "model-wise" || stockSubView === "model-colour")) && (
          <PaginationBar
            currentPage={safePage}
            totalPages={totalPages}
            pageSize={pageSize}
            pageSizeOptions={[5, 10, 20, 50]}
            totalItems={totalReportItems}
            itemLabel="entries"
            onPageChange={setCurrentPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setCurrentPage(1);
            }}
          />
        )}
      </div>
      </div>

      <ScopedContentLoader
        containerRef={rootRef}
        isLoading={isLoading}
        label="Compiling live reports..."
      />
    </div>
  );
};

