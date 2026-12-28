import { CanonicalRecord } from "@/core/db/firestore.helper";

export type ReturnSourceType = "YBC_SUB_DEALER" | "OTHER_DEALER" | "BRANCH";

export interface ReturnedVehicleItem {
  vehicleId: string;
  chassisNumber: string;
  engineNumber: string;
  modelCode: string;
  modelName: string;
  colorName: string;
  creditRate: number;
}

/**
 * Firestore `vehicleReturns/{returnId}` document.
 * Lightweight return registration moving vehicles from a Sub-Dealer (or branch)
 * back into Tirupattur Inventory (`AVAILABLE`) and removing them from the dealer folder.
 */
export interface VehicleReturnRecord extends CanonicalRecord {
  returnId: string;
  returnNoteNo: string; // e.g., RET-TPT-202612-0001
  sourceType: ReturnSourceType;
  fromSubDealerId?: string;
  fromSubDealerName?: string;
  fromBranchId?: string;
  fromBranchName?: string;
  toBranchId: string;
  toBranchName: string;
  returnDate: string; // YYYY-MM-DD
  dcNumber?: string;
  vehicleDetails?: string;
  reason: string;
  remarks?: string;
  items: ReturnedVehicleItem[];
  totalQuantity: number;
  totalCreditAmount: number;
  ledgerEntryId?: string;
  recordedBy: string;
}

export interface RecordVehicleReturnInput {
  sourceType: ReturnSourceType;
  fromSubDealerId?: string;
  fromBranchId?: string;
  toBranchId?: string; // defaults to BR001 Tirupattur
  returnDate: string;
  dcNumber?: string;
  vehicleDetails?: string;
  reason: string;
  remarks?: string;
  vehicleIds: string[];
}

export type YbcLedgerTxType =
  | "VEHICLE_DISPATCH"
  | "PAYMENT_RECEIVED"
  | "SPARES_BILLING"
  | "COUPON"
  | "OFFER_AMOUNT"
  | "SPECIAL_OFFER"
  | "VEHICLE_RETURN"
  | "VEHICLE_PURCHASE_FROM_DEALER"
  | "DEALER_PAYOUT"
  | "ADJUSTMENT";

export type PaymentMode = "CASH" | "BANK_TRANSFER" | "UPI" | "FINANCE_PAYOUT" | "CHEQUE" | "ADJUSTMENT";

export interface YbcLedgerEntryRecord extends CanonicalRecord {
  entryId: string;
  voucherNo: string;
  subDealerId: string;
  subDealerCode: string;
  subDealerName: string;
  entryDate: string; // YYYY-MM-DD
  txType: YbcLedgerTxType;
  description: string;
  referenceNo?: string;
  paymentMode?: PaymentMode;
  debit: number;  // DR: Increases what YBC owes us (Vehicle Transfer, Spares Billing, Payout/Refund to YBC)
  credit: number; // CR: Reduces what YBC owes us (Payment Received, Coupon, Offer, Special Offer, Vehicle Return)
  quantity?: number;
  remarks?: string;
  /** Per-chassis vehicle lines (transfer / return) — shown as "MODEL - CHASSIS" in the ledger. */
  vehicleId?: string;
  chassisNumber?: string;
  modelCode?: string;
  modelName?: string;
}

export interface CreateLedgerEntryInput {
  subDealerId: string;
  entryDate: string;
  txType: YbcLedgerTxType;
  amount: number;
  direction?: "DR" | "CR"; // Used only for ADJUSTMENT; auto-determined for all other types
  description: string;
  referenceNo?: string;
  paymentMode?: PaymentMode;
  quantity?: number;
  remarks?: string;
}

export interface DealerAccountSummary {
  subDealerId: string;
  dealerCode: string;
  dealerName: string;
  dealerType: "YBC_SUB_DEALER" | "OTHER_DEALER";
  city: string;
  mobile: string;
  parentBranchId: string;
  parentBranchName: string;
  openingBalance: number;
  totalDebit: number;
  totalCredit: number;
  /**
   * Positive (+) => Receivable (YBC owes Maruthi Motors)
   * Negative (-) => Excess Payable (Maruthi Motors owes / has excess paid by YBC)
   */
  closingBalance: number;
  balanceStatus: "RECEIVABLE" | "EXCESS_PAYABLE" | "SETTLED";
  openStock: number;
  transferredIn: number;
  returned: number;
  manualSold: number;
  closingWithDealer: number;
  todayDispatched: number;
  todayReturned: number;
  todaySold: number;
  todayPayments: number;
  entryCount: number;
}

export interface AccountsOpResult<T = unknown> {
  synced: boolean;
  databaseId: string;
  writtenOps: number;
  data?: T;
  error?: string;
}

