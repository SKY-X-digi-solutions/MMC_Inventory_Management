import { CanonicalRecord } from "@/core/db/firestore.helper";

export type SupplierLedgerPlant = "Surajpur" | "Chennai" | "Tiruvannamalai" | (string & {});

export type SupplierLedgerTxType =
  | "VEHICLE_PURCHASE"
  | "PAYMENT_TO_OEM"
  | "CREDIT_NOTE"
  | "ADJUSTMENT";

export type SupplierPaymentMode =
  | "BANK_TRANSFER"
  | "RTGS_NEFT"
  | "CHEQUE"
  | "ADJUSTMENT";

export interface SupplierLedgerChassisItem {
  vehicleId?: string;
  chassisNumber: string;
  engineNumber: string;
  modelCode: string;
  modelName: string;
  colorCode?: string;
  colorName?: string;
  keyNumber?: string;
  batteryNumber?: string;
  sourceInvoiceNo?: string;
  grossAmount: number;
  gstAmount: number;
  cessAmount: number;
  netAmount: number;
}

/**
 * Firestore `supplierLedger/{entryId}` document tracking Maruthi Motors' OEM / India Yamaha Motors
 * account ledger. Each Purchase Voucher posts ONE single summary entry containing `chassisItems[]`
 * so the main ledger stays clean while clicking the entry loads every chassis inside it.
 *
 * Sign convention (matches the YBC Excel sheets):
 * - CREDIT = billed by Yamaha (vehicle purchase, increases payable => negative balance)
 * - DEBIT  = paid / credit note to Yamaha (reduces payable => moves balance toward 0 / positive)
 * - BALANCE = running DEBIT - CREDIT (negative = we owe India Yamaha Motors)
 */
export interface SupplierLedgerEntryRecord extends CanonicalRecord {
  entryId: string;
  entryGranularity?: "VOUCHER" | "UNIT";
  voucherNo: string;
  purchaseId?: string;
  supplierInvoiceNo?: string;
  supplierId: string;
  supplierName: string;
  subDealerId?: string;
  subDealerCode?: string;
  subDealerName?: string;
  plantLocation: SupplierLedgerPlant;
  branchId: string;
  branchName: string;
  entryDate: string; // YYYY-MM-DD
  txType: SupplierLedgerTxType;
  description: string;
  referenceNo?: string;
  paymentMode?: SupplierPaymentMode;
  debit: number;  // Paid / Credit Note (reduces payable)
  credit: number; // Billed by OEM (increases payable)
  quantity?: number;
  grossAmount?: number;
  gstAmount?: number;
  cessAmount?: number;
  netAmount?: number;
  chassisItems?: SupplierLedgerChassisItem[];
  vehicleId?: string;
  chassisNumber?: string;
  engineNumber?: string;
  modelCode?: string;
  modelName?: string;
  remarks?: string;
}

export interface SupplierLedgerRow extends SupplierLedgerEntryRecord {
  balance: number; // Running DEBIT - CREDIT
}

export interface CreateSupplierLedgerEntryInput {
  entryDate: string;
  txType: Exclude<SupplierLedgerTxType, "VEHICLE_PURCHASE">;
  plantLocation: SupplierLedgerPlant;
  subDealerId?: string;
  subDealerCode?: string;
  subDealerName?: string;
  amount: number;
  direction?: "DEBIT" | "CREDIT"; // Used only for ADJUSTMENT
  description: string;
  referenceNo?: string;
  paymentMode?: SupplierPaymentMode;
  remarks?: string;
}

export interface SupplierLedgerSummary {
  totalPurchased: number; // sum(credit)
  totalPaid: number;      // sum(debit)
  netBalance: number;     // debit - credit (negative = payable to OEM)
  vehicleCount: number;
  voucherCount: number;
  surajpurNet: number;
  chennaiNet: number;
  tiruvannamalaiNet: number;
}
