import { CanonicalRecord } from "@/core/db/firestore.helper";

export type SubDealerType = "YBC_SUB_DEALER" | "OTHER_DEALER";

export interface DealerStockFolderSummary {
  openStock: number;
  transferredIn: number;
  returned: number;
  manualSold: number;
  closingWithDealer: number;
}

/**
 * Firestore `subDealers/{subDealerId}` document aligned to DB Architecture v2.0.
 * Maps every YBC Sub-Dealer / External Dealer to its servicing main branch (Tirupattur now;
 * ready for Thiruvannamalai later) with `syncToMmc: false` strictly enforced.
 */
export interface SubDealerRecord extends CanonicalRecord {
  subDealerId: string;
  dealerCode: string;
  dealerName: string;
  dealerType: SubDealerType;
  parentBranchId: string;
  parentBranchName: string;
  city: string;
  rtoZone: string;
  contactPerson: string;
  mobile: string;
  address?: string;
  enableYbcLedger: boolean;
  syncToMmc: false;
  openingBalance: number;
  currentBalance: number;
  stockFolderSummary: DealerStockFolderSummary;
}

export interface SubDealerInput {
  subDealerId?: string;
  dealerCode: string;
  dealerName: string;
  dealerType: SubDealerType;
  parentBranchId: string;
  city: string;
  rtoZone: string;
  contactPerson: string;
  mobile: string;
  address?: string;
  enableYbcLedger: boolean;
  openingBalance: number;
  openingStock?: number;
}

