import { SupplierPlantLocation } from "@/core/config";
import { PurchaseVoucher, VehicleRecord, StockMovement } from "@/types/inventory";
import { CanonicalRecord } from "@/core/db/firestore.helper";

export interface NormalizedInwardUnit {
  chassisNumber: string;
  engineNumber: string;
  modelCode: string;
  specCode: string;
  modelName: string;
  colorCode: string;
  colorName: string;
  grossAmount: number;
  gstAmount: number;
  cessAmount: number;
  netAmount: number;
  keyNumber?: string;
  batteryNumber?: string;
  invoiceNo: string;
  invoiceDate: string; // YYYY-MM-DD
  partyCode?: string;
  partyName?: string;
}

export interface VoucherGroupItem {
  itemId: string;
  modelId: string;
  modelCode: string;
  specCode: string;
  modelName: string;
  colorId: string;
  colorCode: string;
  colorName: string;
  quantity: number;
  unitGross: number;
  unitGst: number;
  unitCess: number;
  unitNet: number;
  grossAmount: number;
  gstAmount: number;
  cessAmount: number;
  netAmount: number;
  chassisList: {
    chassisNumber: string;
    engineNumber: string;
    keyNumber?: string;
    batteryNumber?: string;
    sourceInvoiceNo?: string;
    sourceVoucherNumber?: string;
  }[];
}

export interface SprintVoucherRecord extends CanonicalRecord {
  purchaseId: string;
  voucherNumber: string;
  batchId?: string;
  entryMode: "BULK_DISPATCH" | "SINGLE_ENTRY";
  purchaseSource?: "OEM" | "YBC_BUYBACK";
  sourceSubDealerId?: string;
  sourceSubDealerCode?: string;
  sourceSubDealerName?: string;
  supplierId: string;
  supplierName: string;
  plantLocation: SupplierPlantLocation;
  partyCode: string;
  supplierInvoiceNo: string;
  invoiceDate: string;
  invoiceDocumentUrl?: string;
  branchId: string;
  branchName: string;
  totalQuantity: number;
  subtotal: number;
  taxAmount: number;
  cessAmount: number;
  grandTotal: number;
  status: "POSTED" | "DRAFT";
  items: VoucherGroupItem[];
  childVouchers?: SprintVoucherRecord[];
}

export interface CreateSingleVoucherInput {
  branchId: string;
  plantId: string;
  voucherNumber: string;
  supplierInvoiceNo: string;
  invoiceDate: string;
  invoiceDocumentUrl?: string;
  modelCode: string;
  specCode: string;
  modelName: string;
  colorCode: string;
  colorName: string;
  unitGross: number;
  gstPercent: number;
  cessAmount: number;
  units: {
    chassisNumber: string;
    engineNumber: string;
    keyNumber?: string;
    batteryNumber?: string;
  }[];
}

export interface CommittedInwardPayload {
  voucher: SprintVoucherRecord;
  legacyVoucher: PurchaseVoucher;
  legacyVehicles: VehicleRecord[];
  legacyMovements: StockMovement[];
  buybackSubDealer?: {
    subDealerId: string;
    dealerCode: string;
    dealerName: string;
    currentBalance: number;
  } | null;
}

