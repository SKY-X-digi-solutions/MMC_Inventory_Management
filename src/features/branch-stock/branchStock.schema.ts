import { SupplierPlantLocation } from "@/core/config";
import { CanonicalRecord } from "@/core/db/firestore.helper";
import { VehicleRecord } from "@/types/inventory";

export type BranchHolderType = "BRANCH" | "SUB_DEALER" | "OTHER_DEALER";

/**
 * Canonical Firestore `vehicles/{vehicleId}` document aligned to DB Architecture v2.0.
 * Tracks ownership strictly at Branch level (no yard/storage bin hierarchy required).
 */
export interface BranchVehicleDoc extends VehicleRecord, CanonicalRecord {
  homeBranchId: string;
  currentHolderType: BranchHolderType;
  currentBranchId: string;
  currentSubDealerId: string | null;
  lastTransferId: string | null;
  specCode?: string;
  plantLocation: SupplierPlantLocation;
  invoiceDocumentUrl?: string;
  inwardDate: string;
  mmcDealerId: string;
  syncToMmc: boolean;
  mmcSynced: boolean;
}

export interface BranchAvailabilityPostingResult {
  synced: boolean;
  databaseId: string;
  branchId: string;
  branchName: string;
  postedVehicles: number;
  writtenOps: number;
  purchaseId: string;
  voucherNumber: string;
  mmcReady: boolean;
  error?: string;
}

export interface BranchStockSnapshot {
  branchId: string;
  branchCode: string;
  branchName: string;
  mmcDealerId: string;
  syncToMmc: boolean;
  totalUnits: number;
  availableUnits: number;
  reservedUnits: number;
  inTransitUnits: number;
  soldUnits: number;
}

