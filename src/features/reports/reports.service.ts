import {
  DealerAccountSummary,
  VehicleReturnRecord,
  YbcLedgerEntryRecord,
} from "@/features/accounts";
import { SprintVoucherRecord } from "@/features/purchase-vouchers";
import { SprintTransferRecord } from "@/features/transfers";
import { roundInr } from "@/shared/utils/currency";
import { VehicleRecord } from "@/types/inventory";
import {
  ChassisAgingDetailRow,
  DailyEodRow,
  DailyEodSummary,
  DatePreset,
  PurchaseGstSummary,
  ReportFilterState,
  ReturnReportSummary,
  StockAgingModelRow,
  TransferReportSummary,
  YbcAccountsReportSummary,
} from "./reports.schema";

export function resolveDateRange(
  preset: DatePreset,
  customStart = "",
  customEnd = ""
): { startDate: string; endDate: string } {
  const now = new Date();
  const fmt = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
      d.getDate()
    ).padStart(2, "0")}`;

  if (preset === "ALL") return { startDate: "", endDate: "" };
  if (preset === "CUSTOM") return { startDate: customStart, endDate: customEnd };

  const todayStr = fmt(now);
  if (preset === "TODAY") return { startDate: todayStr, endDate: todayStr };

  if (preset === "7D") {
    const start = new Date(now);
    start.setDate(now.getDate() - 6);
    return { startDate: fmt(start), endDate: todayStr };
  }

  // THIS_MONTH
  const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  return { startDate: fmt(firstOfMonth), endDate: todayStr };
}

export function isDateInRange(rawDate: string | undefined, start: string, end: string): boolean {
  if (!start && !end) return true;
  if (!rawDate) return false;
  const d = rawDate.slice(0, 10);
  if (start && d < start) return false;
  if (end && d > end) return false;
  return true;
}

function buildVoucherDateMaps(vouchers: SprintVoucherRecord[]) {
  const byPurchaseId = new Map<string, string>();
  const byInvoiceNo = new Map<string, string>();
  vouchers.forEach((vc) => {
    const dt = (vc.invoiceDate || "").slice(0, 10);
    if (!dt) return;
    if (vc.purchaseId) byPurchaseId.set(vc.purchaseId.toUpperCase().trim(), dt);
    if (vc.supplierInvoiceNo) byInvoiceNo.set(vc.supplierInvoiceNo.toUpperCase().trim(), dt);
  });
  return { byPurchaseId, byInvoiceNo };
}

function resolvePurchaseInvoiceDate(
  v: VehicleRecord,
  voucherMaps: { byPurchaseId: Map<string, string>; byInvoiceNo: Map<string, string> }
): string {
  const pid = (v.purchaseId || "").toUpperCase().trim();
  if (pid && voucherMaps.byPurchaseId.has(pid)) {
    return voucherMaps.byPurchaseId.get(pid)!;
  }
  const invNo = (v.supplierInvoiceNo || "").toUpperCase().trim();
  if (invNo && voucherMaps.byInvoiceNo.has(invNo)) {
    return voucherMaps.byInvoiceNo.get(invNo)!;
  }
  const raw =
    (v as unknown as { inwardDate?: string }).inwardDate ||
    v.createdAt ||
    v.manufacturingDate ||
    "";
  return raw.slice(0, 10);
}

function getVehicleAgeDaysFromDate(rawDate: string, nowMs: number): number {
  if (!rawDate) return 0;
  const parsed = new Date(rawDate).getTime();
  if (!Number.isFinite(parsed)) return 0;
  return Math.max(0, Math.floor((nowMs - parsed) / (1000 * 60 * 60 * 24)));
}

function classifyAgingBucket(days: number): "0–6 Months" | "6M – 1 Year" | "Above 1 Year" {
  if (days <= 180) return "0–6 Months";
  if (days <= 365) return "6M – 1 Year";
  return "Above 1 Year";
}

export function computeStockAgingReport(
  vehicles: VehicleRecord[],
  filter: ReportFilterState,
  vouchers: SprintVoucherRecord[] = []
): StockAgingModelRow[] {
  const nowMs = Date.now();
  const voucherMaps = buildVoucherDateMaps(vouchers);
  const q = filter.searchTerm.trim().toLowerCase();
  const byKey = new Map<string, StockAgingModelRow>();

  vehicles.forEach((v) => {
    if (filter.branchId !== "ALL" && v.branchId !== filter.branchId) return;
    if (q) {
      const hay = `${v.modelCode} ${v.modelName} ${v.branchName || ""} ${v.chassisNumber}`.toLowerCase();
      if (!hay.includes(q)) return;
    }

    const branchLabel = v.branchName || v.branchId || "Tirupattur";
    const key = `${branchLabel}__${(v.modelCode || v.modelName).toUpperCase()}`;
    const row = byKey.get(key) || {
      modelCode: v.modelCode || "-",
      modelName: v.modelName || "-",
      branchName: branchLabel,
      available: 0,
      inTransit: 0,
      withDealer: 0,
      sold: 0,
      totalUnits: 0,
      age0to6m: 0,
      age6mTo1y: 0,
      ageAbove1y: 0,
      val0to6m: 0,
      val6mTo1y: 0,
      valAbove1y: 0,
      stockValue: 0,
    };

    row.totalUnits += 1;
    const rate = Number(v.purchaseRate) || 0;
    const invDate = resolvePurchaseInvoiceDate(v, voucherMaps);
    const days = getVehicleAgeDaysFromDate(invDate, nowMs);

    if (v.status === "AVAILABLE") {
      row.available += 1;
      row.stockValue = roundInr(row.stockValue + rate);
      if (days <= 180) {
        row.age0to6m += 1;
        row.val0to6m = roundInr(row.val0to6m + rate);
      } else if (days <= 365) {
        row.age6mTo1y += 1;
        row.val6mTo1y = roundInr(row.val6mTo1y + rate);
      } else {
        row.ageAbove1y += 1;
        row.valAbove1y = roundInr(row.valAbove1y + rate);
      }
    } else if (v.status === "IN_TRANSIT") {
      row.inTransit += 1;
      row.stockValue = roundInr(row.stockValue + rate);
    } else if (v.status === "WITH_DEALER") {
      row.withDealer += 1;
      row.stockValue = roundInr(row.stockValue + rate);
    } else if (v.status === "SOLD" || v.status === "DELIVERED") {
      row.sold += 1;
    }

    byKey.set(key, row);
  });

  return Array.from(byKey.values()).sort((a, b) => b.available - a.available || b.totalUnits - a.totalUnits);
}

export function computeChassisAgingDetails(
  vehicles: VehicleRecord[],
  filter: ReportFilterState,
  vouchers: SprintVoucherRecord[] = []
): ChassisAgingDetailRow[] {
  const nowMs = Date.now();
  const voucherMaps = buildVoucherDateMaps(vouchers);
  const q = filter.searchTerm.trim().toLowerCase();

  return vehicles
    .filter((v) => {
      if (v.status !== "AVAILABLE" && v.status !== "IN_TRANSIT" && v.status !== "WITH_DEALER") {
        return false;
      }
      if (filter.branchId !== "ALL" && v.branchId !== filter.branchId) return false;
      if (!q) return true;
      return `${v.modelCode} ${v.modelName} ${v.branchName || ""} ${v.chassisNumber} ${v.engineNumber}`.toLowerCase().includes(q);
    })
    .map((v) => {
      const invDate = resolvePurchaseInvoiceDate(v, voucherMaps);
      const ageDays = getVehicleAgeDaysFromDate(invDate, nowMs);
      return {
        branchName: v.branchName || v.branchId || "Tirupattur",
        modelCode: v.modelCode || "-",
        modelName: v.modelName || "-",
        colorName: v.colorName || "-",
        chassisNumber: v.chassisNumber || "-",
        engineNumber: v.engineNumber || "-",
        status: v.status,
        supplierInvoiceNo: v.supplierInvoiceNo || "-",
        purchaseInvoiceDate: invDate || "-",
        ageDays,
        agingBucket: classifyAgingBucket(ageDays),
        purchaseRate: roundInr(Number(v.purchaseRate) || 0),
      };
    })
    .sort((a, b) => b.ageDays - a.ageDays);
}

export function computePurchaseGstReport(
  vouchers: SprintVoucherRecord[],
  filter: ReportFilterState
): PurchaseGstSummary {
  const q = filter.searchTerm.trim().toLowerCase();
  const filtered = vouchers.filter((v) => {
    if (filter.branchId !== "ALL" && v.branchId !== filter.branchId) return false;
    if (!isDateInRange(v.invoiceDate || v.createdAt, filter.startDate, filter.endDate)) return false;
    if (!q) return true;
    return (
      v.voucherNumber.toLowerCase().includes(q) ||
      v.supplierInvoiceNo.toLowerCase().includes(q) ||
      v.plantLocation.toLowerCase().includes(q) ||
      v.branchName.toLowerCase().includes(q)
    );
  });

  let totalUnits = 0;
  let surajpurUnits = 0;
  let chennaiUnits = 0;
  let tiruvannamalaiUnits = 0;
  let grossTaxable = 0;
  let totalGst = 0;
  let totalCess = 0;
  let grandNetSpend = 0;

  filtered.forEach((v) => {
    const qty = Number(v.totalQuantity) || 0;
    totalUnits += qty;
    if (v.plantLocation === "Chennai") chennaiUnits += qty;
    else if (v.plantLocation === "Tiruvannamalai") tiruvannamalaiUnits += qty;
    else surajpurUnits += qty;
    grossTaxable += Number(v.subtotal) || 0;
    totalGst += Number(v.taxAmount) || 0;
    totalCess += Number(v.cessAmount) || 0;
    grandNetSpend += Number(v.grandTotal) || 0;
  });

  return {
    totalVouchers: filtered.length,
    totalUnits,
    surajpurUnits,
    chennaiUnits,
    tiruvannamalaiUnits,
    grossTaxable: roundInr(grossTaxable),
    totalGst: roundInr(totalGst),
    totalCess: roundInr(totalCess),
    grandNetSpend: roundInr(grandNetSpend),
    vouchers: filtered,
  };
}

export function computeTransfersReport(
  transfers: SprintTransferRecord[],
  filter: ReportFilterState
): TransferReportSummary {
  const q = filter.searchTerm.trim().toLowerCase();
  const filtered = transfers.filter((t) => {
    if (
      filter.branchId !== "ALL" &&
      t.fromBranchId !== filter.branchId &&
      t.toBranchId !== filter.branchId
    ) {
      return false;
    }
    if (!isDateInRange(t.dispatchDate || t.dispatchedAt, filter.startDate, filter.endDate)) {
      return false;
    }
    if (!q) return true;
    return (
      t.challanNumber.toLowerCase().includes(q) ||
      t.fromBranchName.toLowerCase().includes(q) ||
      (t.toBranchName || "").toLowerCase().includes(q) ||
      (t.toSubDealerName || "").toLowerCase().includes(q)
    );
  });

  let totalUnits = 0;
  let inTransitChallans = 0;
  let completedChallans = 0;
  let internalBranchUnits = 0;
  let remoteTvmUnits = 0;
  let dealerUnits = 0;
  let totalValue = 0;

  filtered.forEach((t) => {
    const qty = Number(t.totalQuantity) || 0;
    totalUnits += qty;
    totalValue += Number(t.wholesaleTotalAmount) || 0;
    if (t.status === "IN_TRANSIT") inTransitChallans += 1;
    if (t.status === "COMPLETED") completedChallans += 1;
    if (t.destinationKind === "BRANCH_INTERNAL") internalBranchUnits += qty;
    else if (t.destinationKind === "BRANCH_REMOTE") remoteTvmUnits += qty;
    else dealerUnits += qty;
  });

  return {
    totalChallans: filtered.length,
    totalUnits,
    inTransitChallans,
    completedChallans,
    internalBranchUnits,
    remoteTvmUnits,
    dealerUnits,
    totalValue: roundInr(totalValue),
    transfers: filtered,
  };
}

export function computeReturnsReport(
  returns: VehicleReturnRecord[],
  filter: ReportFilterState
): ReturnReportSummary {
  const q = filter.searchTerm.trim().toLowerCase();
  const filtered = returns.filter((r) => {
    if (
      filter.branchId !== "ALL" &&
      r.toBranchId !== filter.branchId &&
      r.fromBranchId !== filter.branchId
    ) {
      return false;
    }
    if (!isDateInRange(r.returnDate || r.createdAt, filter.startDate, filter.endDate)) {
      return false;
    }
    if (!q) return true;
    return (
      r.returnNoteNo.toLowerCase().includes(q) ||
      (r.fromSubDealerName || "").toLowerCase().includes(q) ||
      (r.fromBranchName || "").toLowerCase().includes(q) ||
      r.reason.toLowerCase().includes(q)
    );
  });

  let totalUnits = 0;
  let dealerUnits = 0;
  let branchUnits = 0;
  let totalCreditReversed = 0;

  filtered.forEach((r) => {
    const qty = Number(r.totalQuantity) || 0;
    totalUnits += qty;
    if (r.sourceType === "BRANCH") branchUnits += qty;
    else dealerUnits += qty;
    totalCreditReversed += Number(r.totalCreditAmount) || 0;
  });

  return {
    totalNotes: filtered.length,
    totalUnits,
    dealerUnits,
    branchUnits,
    totalCreditReversed: roundInr(totalCreditReversed),
    returns: filtered,
  };
}

export function computeYbcAccountsReport(
  summaries: DealerAccountSummary[],
  entries: YbcLedgerEntryRecord[],
  filter: ReportFilterState
): YbcAccountsReportSummary {
  const q = filter.searchTerm.trim().toLowerCase();
  const filteredSummaries = summaries.filter((s) => {
    if (filter.branchId !== "ALL" && s.parentBranchId !== filter.branchId) return false;
    if (!q) return true;
    return (
      s.dealerName.toLowerCase().includes(q) ||
      s.dealerCode.toLowerCase().includes(q) ||
      s.city.toLowerCase().includes(q)
    );
  });

  const dealerIdSet = new Set(filteredSummaries.map((s) => s.subDealerId));
  const filteredEntries = entries.filter(
    (e) =>
      dealerIdSet.has(e.subDealerId) &&
      isDateInRange(e.entryDate || e.createdAt, filter.startDate, filter.endDate)
  );

  const totalReceivable = roundInr(
    filteredSummaries.filter((s) => s.closingBalance > 0).reduce((acc, s) => acc + s.closingBalance, 0)
  );
  const totalExcessPayable = roundInr(
    filteredSummaries
      .filter((s) => s.closingBalance < 0)
      .reduce((acc, s) => acc + Math.abs(s.closingBalance), 0)
  );
  const totalClosingStock = filteredSummaries.reduce((acc, s) => acc + s.closingWithDealer, 0);

  let totalSparesBilled = 0;
  let totalPaymentsReceived = 0;
  let totalCouponsAndOffers = 0;
  let totalPayoutsPaid = 0;

  filteredEntries.forEach((e) => {
    if (e.txType === "SPARES_BILLING") totalSparesBilled += e.debit;
    if (e.txType === "PAYMENT_RECEIVED") totalPaymentsReceived += e.credit;
    if (e.txType === "COUPON" || e.txType === "OFFER_AMOUNT" || e.txType === "SPECIAL_OFFER") {
      totalCouponsAndOffers += e.credit;
    }
    if (e.txType === "DEALER_PAYOUT") totalPayoutsPaid += e.debit;
  });

  return {
    totalDealers: filteredSummaries.length,
    totalReceivable,
    totalExcessPayable,
    totalClosingStock,
    totalSparesBilled: roundInr(totalSparesBilled),
    totalPaymentsReceived: roundInr(totalPaymentsReceived),
    totalCouponsAndOffers: roundInr(totalCouponsAndOffers),
    totalPayoutsPaid: roundInr(totalPayoutsPaid),
    summaries: filteredSummaries,
    entries: filteredEntries,
  };
}

export function computeDailyEodReport(params: {
  vehicles: VehicleRecord[];
  purchaseReport: PurchaseGstSummary;
  transferReport: TransferReportSummary;
  returnReport: ReturnReportSummary;
  ybcReport: YbcAccountsReportSummary;
  filter: ReportFilterState;
}): DailyEodSummary {
  const { vehicles, purchaseReport, transferReport, returnReport, ybcReport, filter } = params;
  const scopedVehicles =
    filter.branchId === "ALL"
      ? vehicles
      : vehicles.filter((v) => v.branchId === filter.branchId);

  const closingAvailableStock = scopedVehicles.filter((v) => v.status === "AVAILABLE").length;
  const closingWithDealers = scopedVehicles.filter((v) => v.status === "WITH_DEALER").length;
  const dateLabel =
    filter.startDate && filter.endDate
      ? filter.startDate === filter.endDate
        ? filter.startDate
        : `${filter.startDate} to ${filter.endDate}`
      : "All Time";

  const paymentsCount = ybcReport.entries.filter((e) => e.txType === "PAYMENT_RECEIVED").length;
  const sparesCount = ybcReport.entries.filter((e) => e.txType === "SPARES_BILLING").length;
  const couponsCount = ybcReport.entries.filter(
    (e) => e.txType === "COUPON" || e.txType === "OFFER_AMOUNT" || e.txType === "SPECIAL_OFFER"
  ).length;
  const payoutsCount = ybcReport.entries.filter((e) => e.txType === "DEALER_PAYOUT").length;

  const rows: DailyEodRow[] = [
    {
      metricKey: "inward",
      category: "Inward",
      metric: "Vehicles Inwarded (Purchase Vouchers)",
      units: purchaseReport.totalUnits,
      amount: purchaseReport.grandNetSpend,
      remarks: `${purchaseReport.totalVouchers} voucher(s) | Surajpur: ${purchaseReport.surajpurUnits}, Chennai: ${purchaseReport.chennaiUnits}, TVM: ${purchaseReport.tiruvannamalaiUnits}`,
      recordCount: purchaseReport.vouchers.length,
    },
    {
      metricKey: "transfers",
      category: "Transfers",
      metric: "Stock Dispatched (Branches + YBC)",
      units: transferReport.totalUnits,
      amount: transferReport.totalValue,
      remarks: `${transferReport.totalChallans} challan(s) | Branch: ${transferReport.internalBranchUnits}, TVM: ${transferReport.remoteTvmUnits}, YBC: ${transferReport.dealerUnits}`,
      recordCount: transferReport.transfers.length,
    },
    {
      metricKey: "returns",
      category: "Returns",
      metric: "Vehicles Returned to Inventory",
      units: returnReport.totalUnits,
      amount: returnReport.totalCreditReversed,
      remarks: `${returnReport.totalNotes} return note(s) | YBC: ${returnReport.dealerUnits}, Branch: ${returnReport.branchUnits}`,
      recordCount: returnReport.returns.length,
    },
    {
      metricKey: "ybc-payments",
      category: "YBC Accounts",
      metric: "Payments Received from YBC (CR)",
      units: 0,
      amount: ybcReport.totalPaymentsReceived,
      remarks: "Cash / Bank / UPI / Finance receipts",
      recordCount: paymentsCount,
    },
    {
      metricKey: "ybc-spares",
      category: "YBC Accounts",
      metric: "Spares Billed to YBC (DR)",
      units: 0,
      amount: ybcReport.totalSparesBilled,
      remarks: "Spares debited to sub-dealer accounts",
      recordCount: sparesCount,
    },
    {
      metricKey: "ybc-coupons",
      category: "YBC Accounts",
      metric: "Coupons, Offers & Special Offers (CR)",
      units: 0,
      amount: ybcReport.totalCouponsAndOffers,
      remarks: "Promotional credits adjusted to YBC",
      recordCount: couponsCount,
    },
    {
      metricKey: "ybc-payouts",
      category: "YBC Accounts",
      metric: "Payouts / Excess Refund Paid to YBC (DR)",
      units: 0,
      amount: ybcReport.totalPayoutsPaid,
      remarks: "Excess settlements paid from Maruthi Motors",
      recordCount: payoutsCount,
    },
    {
      metricKey: "closing-stock",
      category: "Closing Stock",
      metric: "Available Showroom Stock + Dealer Folders",
      units: closingAvailableStock + closingWithDealers,
      amount: 0,
      remarks: `Available: ${closingAvailableStock} units | With Dealers: ${closingWithDealers} units`,
      recordCount: closingAvailableStock + closingWithDealers,
    },
  ];

  return {
    dateLabel,
    inwardUnits: purchaseReport.totalUnits,
    inwardValue: purchaseReport.grandNetSpend,
    transferUnits: transferReport.totalUnits,
    transferValue: transferReport.totalValue,
    returnUnits: returnReport.totalUnits,
    returnCredit: returnReport.totalCreditReversed,
    paymentsReceived: ybcReport.totalPaymentsReceived,
    payoutsPaid: ybcReport.totalPayoutsPaid,
    sparesBilled: ybcReport.totalSparesBilled,
    couponsAndOffers: ybcReport.totalCouponsAndOffers,
    closingAvailableStock,
    closingWithDealers,
    rows,
  };
}

