import { CanonicalRecord } from "@/core/db/firestore.helper";

export type TransferDestinationKind =
  | "BRANCH_INTERNAL"
  | "BRANCH_REMOTE"
  | "YBC_SUB_DEALER"
  | "OTHER_DEALER";

export type TransferTypeCode =
  | "BRANCH_TO_BRANCH"
  | "SUB_DEALER"
  | "OTHER_DEALER";

export type TransferLifecycleStatus = "IN_TRANSIT" | "COMPLETED" | "CANCELLED";

export type RemoteSyncStatus = "NOT_REQUIRED" | "PENDING" | "SYNCED";

export interface TransferBatchItem {
  itemId: string;
  vehicleId: string;
  chassisNumber: string;
  engineNumber: string;
  modelId: string;
  modelCode: string;
  modelName: string;
  colorName: string;
  purchaseRate: number;
  wholesaleRate: number;
  itemStatus: "IN_TRANSIT" | "RECEIVED" | "DELIVERED_TO_DEALER";
}

/**
 * Firestore `transfers/{transferId}` document aligned to DB Architecture v2.0.
 * Supports Tirupattur local branches, remote Tiruvannamalai DB sync target,
 * and YBC Sub-Dealer / External Dealer Folder dispatches (`syncToMmc: false`).
 */
export interface SprintTransferRecord extends CanonicalRecord {
  transferId: string;
  challanNumber: string;
  destinationKind: TransferDestinationKind;
  transferType: TransferTypeCode;
  fromBranchId: string;
  fromBranchCode: string;
  fromBranchName: string;
  toBranchId: string | null;
  toBranchCode?: string;
  toBranchName?: string;
  isRemoteTarget: boolean;
  remoteSyncStatus: RemoteSyncStatus;
  toSubDealerId: string | null;
  toSubDealerCode?: string;
  toSubDealerName?: string;
  syncToMmc: boolean;
  transporterName?: string;
  vehicleRegNo?: string;
  driverPhone?: string;
  remarks?: string;
  dispatchDate: string;
  dispatchedBy: string;
  dispatchedAt: string;
  receivedBy?: string | null;
  receivedAt?: string | null;
  totalQuantity: number;
  wholesaleTotalAmount: number;
  status: TransferLifecycleStatus;
  items: TransferBatchItem[];
}

export interface DispatchBatchTransferInput {
  destinationKind: TransferDestinationKind;
  fromBranchId: string;
  toBranchId?: string;
  toSubDealerId?: string;
  vehicleIds: string[];
  dispatchDate: string;
  transporterName?: string;
  vehicleRegNo?: string;
  driverPhone?: string;
  remarks?: string;
}

export interface TransferDispatchResult {
  synced: boolean;
  databaseId: string;
  transfer?: SprintTransferRecord;
  writtenOps: number;
  error?: string;
}

