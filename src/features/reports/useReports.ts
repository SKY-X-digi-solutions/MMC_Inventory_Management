"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { FIREBASE_DATABASE_ID } from "@/core/db/firebase-client";
import {
  buildAllDealerStatements,
  buildYbcMasterReport,
  computeSupplierLedgerRowsAndSummary,
  computeYbcReportTotals,
  defaultYbcReportPeriod,
  useAccounts,
  useSupplierLedger,
} from "@/features/accounts";
import {
  PurchaseVouchersRepo,
  SprintVoucherRecord,
} from "@/features/purchase-vouchers";
import { SprintTransferRecord, TransfersRepo } from "@/features/transfers";
import { roundInr } from "@/shared/utils/currency";
import { VehicleRecord } from "@/types/inventory";
import { DatePreset, ReportFilterState, ReportTabId } from "./reports.schema";
import {
  collectReportModelOptions,
  computeChassisAgingDetails,
  computeDailyEodReport,
  computePurchaseGstReport,
  computeReturnsReport,
  computeStockAgingReport,
  computeTransfersReport,
  computeYbcAccountsReport,
  filterReportVehicles,
  matchesModelFilter,
  resolveDateRange,
} from "./reports.service";
import { buildStockTrackerReport } from "./stockTracker.service";

export function useReports(vehicles: VehicleRecord[], initialBranch: string) {
  const {
    returns,
    ledgerEntries,
    subDealers,
    transfers: liveTransfers,
    summaries: dealerSummaries,
    isLoading: accountsLoading,
    dbError: accountsError,
  } = useAccounts(vehicles);

  const {
    entries: supplierLedgerEntries,
    isLoading: supplierLedgerLoading,
    dbError: supplierLedgerError,
  } = useSupplierLedger("ALL", true);

  const [vouchers, setVouchers] = useState<SprintVoucherRecord[]>([]);
  const [transfers, setTransfers] = useState<SprintTransferRecord[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [dbError, setDbError] = useState<string | null>(null);

  const [activeReport, setActiveReport] = useState<ReportTabId>("stock-aging");
  const [datePreset, setDatePreset] = useState<DatePreset>("ALL");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [branchId, setBranchId] = useState(initialBranch || "ALL");
  const [modelCode, setModelCode] = useState("ALL");
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    let active = true;
    setIsLoadingData(true);
    Promise.all([
      PurchaseVouchersRepo.listVouchers("ALL"),
      TransfersRepo.listTransfers("ALL"),
    ])
      .then(([vList, tList]) => {
        if (!active) return;
        setVouchers(vList);
        setTransfers(tList);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setDbError(err instanceof Error ? err.message : "Failed to load report data.");
      })
      .finally(() => {
        if (active) setIsLoadingData(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const modelOptions = useMemo(
    () => collectReportModelOptions({ vehicles, vouchers, transfers, returns }),
    [vehicles, vouchers, transfers, returns]
  );

  const filter: ReportFilterState = useMemo(() => {
    const { startDate, endDate } = resolveDateRange(datePreset, customStart, customEnd);
    return { datePreset, startDate, endDate, branchId, modelCode, searchTerm };
  }, [datePreset, customStart, customEnd, branchId, modelCode, searchTerm]);

  const filteredVehicles = useMemo(
    () => filterReportVehicles(vehicles, filter),
    [vehicles, filter]
  );

  const stockRows = useMemo(
    () => computeStockAgingReport(vehicles, filter, vouchers),
    [vehicles, filter, vouchers]
  );
  const chassisAgingRows = useMemo(
    () => computeChassisAgingDetails(vehicles, filter, vouchers),
    [vehicles, filter, vouchers]
  );
  const stockTracker = useMemo(
    () => buildStockTrackerReport({ vehicles, subDealers, filter }),
    [vehicles, subDealers, filter]
  );
  const purchaseReport = useMemo(
    () => computePurchaseGstReport(vouchers, filter),
    [vouchers, filter]
  );
  const supplierLedgerReport = useMemo(() => {
    const q = filter.searchTerm.trim().toLowerCase();
    const hasModelFilter = filter.modelCode !== "ALL";
    const filtered = supplierLedgerEntries.reduce<typeof supplierLedgerEntries>((acc, e) => {
      if (filter.branchId !== "ALL" && e.branchId !== filter.branchId) return acc;
      const d = (e.entryDate || "").slice(0, 10);
      if (filter.startDate && d < filter.startDate) return acc;
      if (filter.endDate && d > filter.endDate) return acc;

      let scopedEntry = e;
      if (hasModelFilter) {
        if (e.chassisItems && e.chassisItems.length > 0) {
          const matchingItems = e.chassisItems.filter((c) =>
            matchesModelFilter(filter.modelCode, c.modelCode, c.modelName)
          );
          if (matchingItems.length === 0) return acc;
          if (matchingItems.length < e.chassisItems.length) {
            const sumNet = roundInr(matchingItems.reduce((s, c) => s + (Number(c.netAmount) || 0), 0));
            scopedEntry = {
              ...e,
              chassisItems: matchingItems,
              quantity: matchingItems.length,
              grossAmount: roundInr(matchingItems.reduce((s, c) => s + (Number(c.grossAmount) || 0), 0)),
              gstAmount: roundInr(matchingItems.reduce((s, c) => s + (Number(c.gstAmount) || 0), 0)),
              cessAmount: roundInr(matchingItems.reduce((s, c) => s + (Number(c.cessAmount) || 0), 0)),
              netAmount: sumNet,
              credit: e.credit > 0 ? sumNet : 0,
            };
          }
        } else if (!matchesModelFilter(filter.modelCode, e.modelCode, e.modelName)) {
          return acc;
        }
      }

      if (!q) {
        acc.push(scopedEntry);
        return acc;
      }

      const matchesHeader =
        scopedEntry.description.toLowerCase().includes(q) ||
        (scopedEntry.chassisNumber || "").toLowerCase().includes(q) ||
        (scopedEntry.modelCode || "").toLowerCase().includes(q) ||
        (scopedEntry.modelName || "").toLowerCase().includes(q) ||
        (scopedEntry.voucherNo || "").toLowerCase().includes(q) ||
        (scopedEntry.referenceNo || "").toLowerCase().includes(q) ||
        (scopedEntry.supplierInvoiceNo || "").toLowerCase().includes(q) ||
        (scopedEntry.plantLocation || "").toLowerCase().includes(q);
      if (matchesHeader) {
        acc.push(scopedEntry);
        return acc;
      }
      if (
        scopedEntry.chassisItems?.some(
          (c) =>
            c.chassisNumber.toLowerCase().includes(q) ||
            c.engineNumber.toLowerCase().includes(q) ||
            c.modelCode.toLowerCase().includes(q) ||
            c.modelName.toLowerCase().includes(q)
        )
      ) {
        acc.push(scopedEntry);
      }
      return acc;
    }, []);
    return computeSupplierLedgerRowsAndSummary(filtered);
  }, [supplierLedgerEntries, filter]);
  const transferReport = useMemo(
    () => computeTransfersReport(transfers, filter),
    [transfers, filter]
  );
  const returnReport = useMemo(
    () => computeReturnsReport(returns, filter),
    [returns, filter]
  );
  const ybcReport = useMemo(
    () => computeYbcAccountsReport(dealerSummaries, ledgerEntries, filter),
    [dealerSummaries, ledgerEntries, filter]
  );

  const ybcDealers = useMemo(
    () =>
      subDealers.filter(
        (d) => filter.branchId === "ALL" || d.parentBranchId === filter.branchId
      ),
    [subDealers, filter.branchId]
  );

  /** Client-format "MARUTHI MOTORS YBC ACCOUNT" REPORT for the selected period. */
  const ybcMaster = useMemo(() => {
    const q = filter.searchTerm.trim().toLowerCase();
    const report = buildYbcMasterReport({
      dealers: ybcDealers,
      entries: ledgerEntries,
      vehicles,
      transfers: liveTransfers,
      returns,
      period: {
        fromDate: filter.startDate || "1900-01-01",
        asOfDate: filter.endDate || defaultYbcReportPeriod().asOfDate,
      },
    });
    if (!q) return report;
    const rows = report.rows.filter(
      (r) => r.name.toLowerCase().includes(q) || r.loc.toLowerCase().includes(q)
    );
    return { ...report, rows, totals: computeYbcReportTotals(rows) };
  }, [ybcDealers, ledgerEntries, vehicles, liveTransfers, returns, filter]);

  const buildYbcStatements = useCallback(() => {
    const ids = new Set(ybcMaster.rows.map((r) => r.subDealerId).filter(Boolean));
    return buildAllDealerStatements({
      dealers: subDealers.filter((d) => ids.has(d.subDealerId)),
      entries: ledgerEntries,
      transfers: liveTransfers,
      returns,
      asOfDate: ybcMaster.period.asOfDate,
    });
  }, [ybcMaster, subDealers, ledgerEntries, liveTransfers, returns]);
  const eodReport = useMemo(
    () =>
      computeDailyEodReport({
        vehicles,
        purchaseReport,
        transferReport,
        returnReport,
        ybcReport,
        filter,
      }),
    [vehicles, purchaseReport, transferReport, returnReport, ybcReport, filter]
  );

  return {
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
    filter,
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
    databaseId: FIREBASE_DATABASE_ID,
    isLoading: isLoadingData || accountsLoading || supplierLedgerLoading,
    dbError: dbError || accountsError || supplierLedgerError,
  };
}

