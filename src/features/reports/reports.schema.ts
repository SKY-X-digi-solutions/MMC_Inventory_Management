import {
  DealerAccountSummary,
  VehicleReturnRecord,
  YbcLedgerEntryRecord,
} from "@/features/accounts";
import { SprintVoucherRecord } from "@/features/purchase-vouchers";
import { SprintTransferRecord } from "@/features/transfers";

export type ReportTabId =
  | "stock-aging"
  | "margin-price"
  | "purchase-gst"
  | "purchase-ledger"
  | "transfers"
  | "returns"
  | "ybc-accounts"
  | "daily-eod";

export type StockReportSubView =
  | "model-wise"
  | "model-colour"
  | "daily-upload"
  | "aging";

export type DatePreset = "TODAY" | "7D" | "THIS_MONTH" | "ALL" | "CUSTOM";

export interface ReportModelOption {
  value: string;
  label: string;
  subLabel?: string;
}

export interface ReportFilterState {
  datePreset: DatePreset;
  startDate: string; // YYYY-MM-DD (empty if ALL)
  endDate: string;   // YYYY-MM-DD (empty if ALL)
  branchId: string;  // "ALL" or branchId
  modelCode: string; // "ALL" or normalized modelCode/modelName key
  searchTerm: string;
}

export interface StockAgingModelRow {
  modelCode: string;
  modelName: string;
  branchName: string;
  available: number;
  inTransit: number;
  withDealer: number;
  sold: number;
  totalUnits: number;
  age0to6m: number;
  age6mTo1y: number;
  ageAbove1y: number;
  val0to6m: number;
  val6mTo1y: number;
  valAbove1y: number;
  stockValue: number;
}

export interface ChassisAgingDetailRow {
  branchName: string;
  modelCode: string;
  modelName: string;
  colorName: string;
  chassisNumber: string;
  engineNumber: string;
  status: string;
  supplierInvoiceNo: string;
  purchaseInvoiceDate: string;
  ageDays: number;
  agingBucket: "0–6 Months" | "6M – 1 Year" | "Above 1 Year";
  purchaseRate: number;
}

export interface PurchaseGstSummary {
  totalVouchers: number;
  totalUnits: number;
  surajpurUnits: number;
  chennaiUnits: number;
  tiruvannamalaiUnits: number;
  grossTaxable: number;
  totalGst: number;
  totalCess: number;
  grandNetSpend: number;
  vouchers: SprintVoucherRecord[];
}

export interface TransferReportSummary {
  totalChallans: number;
  totalUnits: number;
  inTransitChallans: number;
  completedChallans: number;
  internalBranchUnits: number;
  remoteTvmUnits: number;
  dealerUnits: number;
  totalValue: number;
  transfers: SprintTransferRecord[];
}

export interface ReturnReportSummary {
  totalNotes: number;
  totalUnits: number;
  dealerUnits: number;
  branchUnits: number;
  totalCreditReversed: number;
  returns: VehicleReturnRecord[];
}

export interface YbcAccountsReportSummary {
  totalDealers: number;
  totalReceivable: number;
  totalExcessPayable: number;
  totalClosingStock: number;
  totalSparesBilled: number;
  totalPaymentsReceived: number;
  totalCouponsAndOffers: number;
  totalPayoutsPaid: number;
  summaries: DealerAccountSummary[];
  entries: YbcLedgerEntryRecord[];
}

export type DailyEodMetricKey =
  | "inward"
  | "transfers"
  | "returns"
  | "ybc-payments"
  | "ybc-spares"
  | "ybc-coupons"
  | "ybc-payouts"
  | "closing-stock";

export interface DailyEodRow {
  metricKey: DailyEodMetricKey;
  category: string;
  metric: string;
  units: number;
  amount: number;
  remarks: string;
  recordCount: number;
}

export interface DailyEodSummary {
  dateLabel: string;
  inwardUnits: number;
  inwardValue: number;
  transferUnits: number;
  transferValue: number;
  returnUnits: number;
  returnCredit: number;
  paymentsReceived: number;
  payoutsPaid: number;
  sparesBilled: number;
  couponsAndOffers: number;
  closingAvailableStock: number;
  closingWithDealers: number;
  rows: DailyEodRow[];
}

