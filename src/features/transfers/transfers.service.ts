import { getBranchById } from "@/core/config";
import { COLLECTIONS } from "@/core/db/collections";
import { BatchWriteOperation } from "@/core/db/firestore.helper";
import { SubDealerRecord } from "@/features/ybc-registry";
import { roundInr } from "@/shared/utils/currency";
import { VehicleRecord } from "@/types/inventory";
import {
  DispatchBatchTransferInput,
  SprintTransferRecord,
  TransferBatchItem,
  TransferTypeCode,
} from "./transfers.schema";

export function safeTransferDocId(raw: string): string {
  return raw.toUpperCase().trim().replace(/[^A-Z0-9_-]/g, "_");
}

const ADMIN_CONFIRM_BRANCH_IDS = new Set(["BR001", "BR-TVM"]);
const ADMIN_CONFIRM_BRANCH_CODES = new Set(["TPT", "TVM"]);

/**
 * Main branches (Tirupattur TPT & Tiruvannamalai TVM) must confirm transfer
 * receipt inside the MMC Admin Panel (`/admin/vehicles` -> Live Stock & Transfers).
 * Sub-dealers, external dealers, and other branches are confirmed by the Inventory team.
 */
export function requiresAdminPanelReceipt(
  transfer: Pick<SprintTransferRecord, "transferType" | "toBranchId" | "toBranchCode">
): boolean {
  if (transfer.transferType !== "BRANCH_TO_BRANCH") return false;
  const bid = (transfer.toBranchId || "").trim().toUpperCase();
  const bcode = (transfer.toBranchCode || "").trim().toUpperCase();
  return ADMIN_CONFIRM_BRANCH_IDS.has(bid) || ADMIN_CONFIRM_BRANCH_CODES.has(bcode);
}

/**
 * Generates sequential challan numbers: `TR-{BRANCH}-{YYYYMM}-{0001}`.
 */
export function buildSequentialChallanNumber(
  fromBranchCode: string,
  dispatchDate: string,
  existing: Pick<SprintTransferRecord, "challanNumber">[]
): string {
  const ym = /^\d{4}-\d{2}/.test(dispatchDate)
    ? dispatchDate.slice(0, 7).replace("-", "")
    : new Date().toISOString().slice(0, 7).replace("-", "");
  const prefix = `TR-${fromBranchCode.toUpperCase()}-${ym}-`;

  let maxSeq = 0;
  existing.forEach((t) => {
    const ch = (t.challanNumber || "").trim();
    if (!ch.startsWith(prefix)) return;
    const tail = Number.parseInt(ch.slice(prefix.length), 10);
    if (Number.isFinite(tail) && tail > maxSeq) maxSeq = tail;
  });

  return `${prefix}${String(maxSeq + 1).padStart(4, "0")}`;
}

/**
 * Resolves the vehicle unit rate from its recorded purchaseRate.
 */
export function resolveVehicleWholesaleRate(
  vehicle: Pick<VehicleRecord, "purchaseRate">
): number {
  return roundInr(vehicle.purchaseRate || 0);
}

export function buildTransferRecord(params: {
  input: DispatchBatchTransferInput;
  vehicles: VehicleRecord[];
  subDealer?: SubDealerRecord | null;
  existingTransfers: SprintTransferRecord[];
  createdBy: string;
}): SprintTransferRecord {
  const { input, vehicles, subDealer, existingTransfers, createdBy } = params;

  const fromBranch = getBranchById(input.fromBranchId);
  const isBranchMove =
    input.destinationKind === "BRANCH_INTERNAL" ||
    input.destinationKind === "BRANCH_REMOTE";
  const toBranch = isBranchMove ? getBranchById(input.toBranchId) : null;

  const isRemoteTarget = Boolean(
    input.destinationKind === "BRANCH_REMOTE" || toBranch?.isRemoteDb
  );
  const syncToMmc = isBranchMove;
  const transferType: TransferTypeCode = isBranchMove
    ? "BRANCH_TO_BRANCH"
    : input.destinationKind === "YBC_SUB_DEALER"
    ? "SUB_DEALER"
    : "OTHER_DEALER";

  const now = new Date().toISOString();
  const stamp = Date.now().toString().slice(-6);
  const transferId = `TRF-${fromBranch.branchCode}-${stamp}`;
  const challanNumber = buildSequentialChallanNumber(
    fromBranch.branchCode,
    input.dispatchDate,
    existingTransfers
  );

  const items: TransferBatchItem[] = vehicles.map((v, idx) => {
    const manualRate = input.manualYbcPrices?.[v.vehicleId];
    const hasManualRate =
      typeof manualRate === "number" && Number.isFinite(manualRate) && manualRate >= 0;
    const effectiveYbcPrice = roundInr(
      hasManualRate ? manualRate : resolveVehicleWholesaleRate(v)
    );
    return {
      itemId: `TI-${stamp}-${idx + 1}`,
      vehicleId: v.vehicleId,
      chassisNumber: v.chassisNumber,
      engineNumber: v.engineNumber,
      modelId: v.modelId,
      modelCode: v.modelCode || "STD",
      modelName: v.modelName,
      colorName: v.colorName,
      purchaseRate: roundInr(v.purchaseRate || 0),
      wholesaleRate: effectiveYbcPrice,
      ybcPrice: effectiveYbcPrice,
      itemStatus: "IN_TRANSIT",
    };
  });

  const wholesaleTotalAmount = roundInr(
    items.reduce((sum, it) => sum + it.wholesaleRate, 0)
  );

  return {
    id: transferId,
    scopeId: fromBranch.branchId,
    createdAt: now,
    updatedAt: now,
    createdBy: createdBy || "Inventory Staff",
    isActive: true,
    transferId,
    challanNumber,
    destinationKind: input.destinationKind,
    transferType,
    fromBranchId: fromBranch.branchId,
    fromBranchCode: fromBranch.branchCode,
    fromBranchName: fromBranch.branchName,
    fromBranchAddress: fromBranch.address,
    fromBranchPhone: fromBranch.phone,
    toBranchId: toBranch ? toBranch.branchId : null,
    toBranchCode: toBranch?.branchCode,
    toBranchName: toBranch?.branchName,
    toBranchAddress: toBranch?.address,
    toBranchPhone: toBranch?.phone,
    isRemoteTarget,
    remoteSyncStatus: isRemoteTarget ? "PENDING" : "NOT_REQUIRED",
    toSubDealerId: subDealer ? subDealer.subDealerId : null,
    toSubDealerCode: subDealer?.dealerCode,
    toSubDealerName: subDealer?.dealerName,
    toSubDealerAddress: subDealer?.address,
    toSubDealerCity: subDealer?.city,
    toSubDealerRtoZone: subDealer?.rtoZone,
    toSubDealerContactPerson: subDealer?.contactPerson,
    toSubDealerMobile: subDealer?.mobile,
    syncToMmc,
    transporterName: input.transporterName?.trim() || undefined,
    vehicleRegNo: input.vehicleRegNo?.trim().toUpperCase() || undefined,
    driverPhone: input.driverPhone?.trim() || undefined,
    remarks: input.remarks?.trim() || undefined,
    dispatchDate: input.dispatchDate || now.split("T")[0],
    dispatchedBy: createdBy || "Inventory Staff",
    dispatchedAt: now,
    receivedBy: null,
    receivedAt: null,
    totalQuantity: items.length,
    wholesaleTotalAmount,
    status: "IN_TRANSIT",
    items,
  };
}

/**
 * Builds the atomic multi-collection batch for Day 8 Dispatch & Stock Lock:
 * - Branch-to-Branch (local or remote): creates `IN_TRANSIT` transfer + locks vehicles as `IN_TRANSIT`.
 * - Sub-Dealer / External Dealer: creates `IN_TRANSIT` transfer awaiting Inventory team receipt
 *   confirmation (`syncToMmc: false`), moves vehicles to `WITH_DEALER`, and updates
 *   `subDealers.stockFolderSummary` + `YBC_LEDGER` immediately so accounting stays intact.
 */
export function buildDispatchBatchOps(params: {
  transfer: SprintTransferRecord;
  subDealer?: SubDealerRecord | null;
}): BatchWriteOperation[] {
  const { transfer, subDealer } = params;
  const now = new Date().toISOString();
  const isBranchMove = transfer.transferType === "BRANCH_TO_BRANCH";
  const ops: BatchWriteOperation[] = [
    {
      collectionName: COLLECTIONS.TRANSFERS,
      id: safeTransferDocId(transfer.transferId),
      data: transfer as unknown as Record<string, unknown>,
    },
  ];

  const toLabel = isBranchMove
    ? `${transfer.toBranchName || "Branch"}${transfer.isRemoteTarget ? " (Remote DB Pending)" : ""}`
    : `${transfer.toSubDealerName || "Dealer"} (Folder)`;

  transfer.items.forEach((item, idx) => {
    const vehicleUpdate: Record<string, unknown> = isBranchMove
      ? {
          status: "IN_TRANSIT",
          lastTransferId: transfer.transferId,
          updatedAt: now,
        }
      : {
          status: "WITH_DEALER",
          currentHolderType:
            transfer.transferType === "SUB_DEALER" ? "SUB_DEALER" : "OTHER_DEALER",
          currentSubDealerId: transfer.toSubDealerId,
          lastTransferId: transfer.transferId,
          updatedAt: now,
        };

    ops.push({
      collectionName: COLLECTIONS.VEHICLES,
      id: safeTransferDocId(item.vehicleId),
      data: vehicleUpdate,
    });

    const movId = `MOV-${safeTransferDocId(transfer.transferId)}-${idx + 1}`;
    ops.push({
      collectionName: COLLECTIONS.STOCK_MOVEMENTS,
      id: movId,
      data: {
        id: movId,
        movementId: movId,
        scopeId: transfer.fromBranchId,
        vehicleId: item.vehicleId,
        chassisNumber: item.chassisNumber,
        movementType: isBranchMove ? "TRANSFER_OUT" : "DEALER_TRANSFER",
        referenceType: "TRANSFER",
        referenceId: transfer.transferId,
        fromBranchId: transfer.fromBranchId,
        fromBranchName: transfer.fromBranchName,
        toBranchId: transfer.toBranchId,
        toBranchName: transfer.toBranchName || transfer.toSubDealerName,
        fromHolder: `${transfer.fromBranchName} (${transfer.fromBranchCode})`,
        toHolder: toLabel,
        mmcSynced: false,
        quantity: 1,
        movementDate: now,
        createdBy: transfer.dispatchedBy,
        createdAt: now,
        updatedAt: now,
        notes: `${transfer.challanNumber} | ${transfer.fromBranchName} -> ${toLabel}`,
        isActive: true,
      },
    });
  });

  if (!isBranchMove && subDealer) {
    const prev = subDealer.stockFolderSummary || {
      openStock: 0,
      transferredIn: 0,
      returned: 0,
      manualSold: 0,
      closingWithDealer: 0,
    };
    const qty = transfer.totalQuantity;
    const debitAmount = roundInr(transfer.wholesaleTotalAmount || 0);
    const nextBalance = roundInr((subDealer.currentBalance || 0) + debitAmount);

    ops.push({
      collectionName: COLLECTIONS.SUB_DEALERS,
      id: safeTransferDocId(subDealer.subDealerId),
      data: {
        currentBalance: nextBalance,
        stockFolderSummary: {
          ...prev,
          transferredIn: prev.transferredIn + qty,
          closingWithDealer: prev.closingWithDealer + qty,
        },
        updatedAt: now,
      },
    });

    if (debitAmount > 0) {
      // One ledger line per chassis (client YBC ledger format: "MODEL - CHASSIS | MODEL CODE | BILL NO").
      const entryDate = transfer.dispatchDate || (transfer.dispatchedAt || now).slice(0, 10);
      transfer.items.forEach((item, idx) => {
        const rate = roundInr(item.wholesaleRate || 0);
        if (rate <= 0) return;
        const ledgerId = `YBCLED-TR-${safeTransferDocId(transfer.transferId)}-${idx + 1}`;
        ops.push({
          collectionName: COLLECTIONS.YBC_LEDGER,
          id: ledgerId,
          data: {
            id: ledgerId,
            entryId: ledgerId,
            scopeId: transfer.fromBranchId,
            voucherNo: transfer.challanNumber,
            subDealerId: subDealer.subDealerId,
            subDealerCode: subDealer.dealerCode,
            subDealerName: subDealer.dealerName,
            entryDate,
            txType: "VEHICLE_DISPATCH",
            description: `${item.modelName} - ${item.chassisNumber}`,
            referenceNo: transfer.challanNumber,
            debit: rate,
            credit: 0,
            quantity: 1,
            vehicleId: item.vehicleId,
            chassisNumber: item.chassisNumber,
            modelCode: item.modelCode,
            modelName: item.modelName,
            remarks: transfer.remarks || undefined,
            createdBy: transfer.dispatchedBy,
            createdAt: now,
            updatedAt: now,
            isActive: true,
          },
        });
      });
    }
  }

  return ops;
}

/**
 * Confirms physical receipt of an `IN_TRANSIT` transfer:
 * - Branch transfer: restores all units to `AVAILABLE` under the destination branch.
 * - Sub-dealer / external dealer transfer: marks transfer `COMPLETED` and logs `DEALER_RECEIVE`
 *   while keeping vehicles `WITH_DEALER` under the destination sub-dealer.
 */
export function buildReceiptBatchOps(
  transfer: SprintTransferRecord,
  receivedBy: string
): BatchWriteOperation[] {
  const now = new Date().toISOString();

  if (transfer.transferType !== "BRANCH_TO_BRANCH") {
    const dealerName = transfer.toSubDealerName || transfer.toSubDealerCode || "Dealer";
    const confirmedBy = receivedBy || "Inventory Team";
    const ops: BatchWriteOperation[] = [
      {
        collectionName: COLLECTIONS.TRANSFERS,
        id: safeTransferDocId(transfer.transferId),
        data: {
          status: "COMPLETED",
          receivedBy: confirmedBy,
          receivedAt: now,
          updatedAt: now,
          items: transfer.items.map((it) => ({
            ...it,
            itemStatus: "DELIVERED_TO_DEALER",
          })),
        },
      },
    ];

    transfer.items.forEach((item, idx) => {
      const movId = `MOV-RCV-${safeTransferDocId(transfer.transferId)}-${idx + 1}`;
      ops.push({
        collectionName: COLLECTIONS.STOCK_MOVEMENTS,
        id: movId,
        data: {
          id: movId,
          movementId: movId,
          scopeId: transfer.fromBranchId,
          vehicleId: item.vehicleId,
          chassisNumber: item.chassisNumber,
          movementType: "DEALER_RECEIVE",
          referenceType: "TRANSFER",
          referenceId: transfer.transferId,
          fromBranchId: transfer.fromBranchId,
          fromBranchName: transfer.fromBranchName,
          toBranchId: null,
          toBranchName: dealerName,
          fromHolder: `${dealerName} (In Transit)`,
          toHolder: `${dealerName} (Confirmed)`,
          mmcSynced: false,
          quantity: 1,
          movementDate: now,
          createdBy: confirmedBy,
          createdAt: now,
          updatedAt: now,
          notes: `Receipt confirmed by Inventory Team for ${transfer.challanNumber}`,
          isActive: true,
        },
      });
    });

    return ops;
  }

  if (!transfer.toBranchId || !transfer.toBranchName) {
    throw new Error("Transfer is missing a destination branch.");
  }

  const destBranch = getBranchById(transfer.toBranchId);

  const ops: BatchWriteOperation[] = [
    {
      collectionName: COLLECTIONS.TRANSFERS,
      id: safeTransferDocId(transfer.transferId),
      data: {
        status: "COMPLETED",
        remoteSyncStatus: transfer.isRemoteTarget
          ? "SYNCED"
          : transfer.remoteSyncStatus || "NOT_REQUIRED",
        receivedBy: receivedBy || "Branch Supervisor",
        receivedAt: now,
        updatedAt: now,
        items: transfer.items.map((it) => ({ ...it, itemStatus: "RECEIVED" })),
      },
    },
  ];

  transfer.items.forEach((item, idx) => {
    ops.push({
      collectionName: COLLECTIONS.VEHICLES,
      id: safeTransferDocId(item.vehicleId),
      data: {
        scopeId: destBranch.branchId,
        branchId: destBranch.branchId,
        branchName: destBranch.branchName,
        currentBranchId: destBranch.branchId,
        currentHolderType: "BRANCH",
        currentSubDealerId: null,
        mmcDealerId: destBranch.mmcDealerId,
        syncToMmc: destBranch.syncToMmc,
        mmcSynced: false,
        status: "AVAILABLE",
        updatedAt: now,
      },
    });

    const movId = `MOV-RCV-${safeTransferDocId(transfer.transferId)}-${idx + 1}`;
    ops.push({
      collectionName: COLLECTIONS.STOCK_MOVEMENTS,
      id: movId,
      data: {
        id: movId,
        movementId: movId,
        scopeId: destBranch.branchId,
        vehicleId: item.vehicleId,
        chassisNumber: item.chassisNumber,
        movementType: "TRANSFER_IN",
        referenceType: "TRANSFER",
        referenceId: transfer.transferId,
        fromBranchId: transfer.fromBranchId,
        fromBranchName: transfer.fromBranchName,
        toBranchId: destBranch.branchId,
        toBranchName: destBranch.branchName,
        fromHolder: `${transfer.fromBranchName} (In Transit)`,
        toHolder: `${destBranch.branchName} (${destBranch.branchCode})`,
        mmcSynced: false,
        quantity: 1,
        movementDate: now,
        createdBy: receivedBy || "Branch Supervisor",
        createdAt: now,
        updatedAt: now,
        notes: `Receipt confirmed for ${transfer.challanNumber} at ${destBranch.branchName}`,
        isActive: true,
      },
    });
  });

  return ops;
}

