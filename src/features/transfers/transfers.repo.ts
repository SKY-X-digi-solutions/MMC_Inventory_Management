import { Unsubscribe } from "firebase/firestore";
import { COLLECTIONS } from "@/core/db/collections";
import { FIREBASE_DATABASE_ID } from "@/core/db/firebase-client";
import { FirestoreHelper } from "@/core/db/firestore.helper";
import { BranchVehicleDoc } from "@/features/branch-stock";
import { SubDealerRecord } from "@/features/ybc-registry";
import { VehicleRecord } from "@/types/inventory";
import {
  DispatchBatchTransferInput,
  SprintTransferRecord,
  TransferDispatchResult,
} from "./transfers.schema";
import {
  buildDispatchBatchOps,
  buildReceiptBatchOps,
  buildTransferRecord,
  requiresAdminPanelReceipt,
  safeTransferDocId,
} from "./transfers.service";

function filterAndSortTransfers(
  rows: SprintTransferRecord[],
  branchScope?: string
): SprintTransferRecord[] {
  const filtered =
    branchScope && branchScope !== "ALL"
      ? rows.filter(
          (t) => t.fromBranchId === branchScope || t.toBranchId === branchScope
        )
      : rows;

  return [...filtered].sort(
    (a, b) =>
      new Date(b.dispatchedAt || b.createdAt || 0).getTime() -
      new Date(a.dispatchedAt || a.createdAt || 0).getTime()
  );
}

export class TransfersRepo {
  public static async listTransfers(
    branchScope?: string
  ): Promise<SprintTransferRecord[]> {
    const rows = await FirestoreHelper.list<SprintTransferRecord>(
      COLLECTIONS.TRANSFERS
    );
    return filterAndSortTransfers(rows, branchScope);
  }

  public static subscribeTransfers(
    branchScope: string | undefined,
    onData: (transfers: SprintTransferRecord[]) => void,
    onError?: (err: Error) => void
  ): Unsubscribe {
    return FirestoreHelper.subscribe<SprintTransferRecord>(
      COLLECTIONS.TRANSFERS,
      undefined,
      (rows) => onData(filterAndSortTransfers(rows, branchScope)),
      onError
    );
  }

  /**
   * Verifies live lock state on the exact selected vehicles via targeted `getByIds`
   * before committing a batch dispatch (prevents concurrent double transfers).
   */
  public static async dispatchBatchTransfer(params: {
    input: DispatchBatchTransferInput;
    existingTransfers: SprintTransferRecord[];
    createdBy: string;
  }): Promise<TransferDispatchResult> {
    const { input, existingTransfers, createdBy } = params;
    const isBranchMove =
      input.destinationKind === "BRANCH_INTERNAL" ||
      input.destinationKind === "BRANCH_REMOTE";

    if (input.vehicleIds.length === 0) {
      return {
        synced: false,
        databaseId: FIREBASE_DATABASE_ID,
        writtenOps: 0,
        error: "Select at least one AVAILABLE vehicle to dispatch.",
      };
    }

    try {
      const docIds = input.vehicleIds.map(safeTransferDocId);
      const freshVehicles = await FirestoreHelper.getByIds<
        BranchVehicleDoc & VehicleRecord
      >(COLLECTIONS.VEHICLES, docIds);

      if (freshVehicles.length !== docIds.length) {
        return {
          synced: false,
          databaseId: FIREBASE_DATABASE_ID,
          writtenOps: 0,
          error: "One or more selected vehicles were not found in Firestore.",
        };
      }

      const unavailable = freshVehicles.filter(
        (v) => v.status !== "AVAILABLE" || v.branchId !== input.fromBranchId
      );
      if (unavailable.length > 0) {
        const vins = unavailable.map((v) => `${v.chassisNumber} (${v.status})`).join(", ");
        return {
          synced: false,
          databaseId: FIREBASE_DATABASE_ID,
          writtenOps: 0,
          error: `Stock lock prevented double-transfer: ${vins} is no longer AVAILABLE at source branch.`,
        };
      }

      let freshDealer: SubDealerRecord | null = null;
      if (!isBranchMove) {
        if (!input.toSubDealerId) {
          return {
            synced: false,
            databaseId: FIREBASE_DATABASE_ID,
            writtenOps: 0,
            error: "Please select a destination YBC Sub-Dealer or External Dealer.",
          };
        }
        freshDealer = await FirestoreHelper.getById<SubDealerRecord>(
          COLLECTIONS.SUB_DEALERS,
          safeTransferDocId(input.toSubDealerId)
        );
        if (!freshDealer) {
          return {
            synced: false,
            databaseId: FIREBASE_DATABASE_ID,
            writtenOps: 0,
            error: "Selected destination dealer was not found in subDealers registry.",
          };
        }
      }

      const transfer = buildTransferRecord({
        input,
        vehicles: freshVehicles,
        subDealer: freshDealer,
        existingTransfers,
        createdBy,
      });

      const ops = buildDispatchBatchOps({ transfer, subDealer: freshDealer });
      await FirestoreHelper.commitBatch(ops);

      return {
        synced: true,
        databaseId: FIREBASE_DATABASE_ID,
        transfer,
        writtenOps: ops.length,
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error("[TransfersRepo] dispatchBatchTransfer failed:", err);
      return {
        synced: false,
        databaseId: FIREBASE_DATABASE_ID,
        writtenOps: 0,
        error: msg,
      };
    }
  }

  /**
   * Confirms receipt of an `IN_TRANSIT` transfer from Inventory_Management.
   * Main branches (TPT & TVM) must be confirmed in the MMC Admin Panel (`/admin/vehicles`).
   * Sub-dealers, external dealers, and other branches are confirmed here.
   */
  public static async confirmBranchReceipt(
    transferId: string,
    receivedBy: string
  ): Promise<TransferDispatchResult> {
    try {
      const fresh = await FirestoreHelper.getById<SprintTransferRecord>(
        COLLECTIONS.TRANSFERS,
        safeTransferDocId(transferId)
      );
      if (!fresh) {
        return {
          synced: false,
          databaseId: FIREBASE_DATABASE_ID,
          writtenOps: 0,
          error: "Transfer challan not found in Firestore.",
        };
      }
      if (fresh.status !== "IN_TRANSIT") {
        return {
          synced: false,
          databaseId: FIREBASE_DATABASE_ID,
          writtenOps: 0,
          error: `Challan ${fresh.challanNumber} is already ${fresh.status}.`,
        };
      }
      if (requiresAdminPanelReceipt(fresh)) {
        return {
          synced: false,
          databaseId: FIREBASE_DATABASE_ID,
          writtenOps: 0,
          error:
            "Receipt for Tirupattur (TPT) / Tiruvannamalai (TVM) must be confirmed in MMC Admin Panel (/admin/vehicles → Live Stock & Transfers).",
        };
      }

      const ops = buildReceiptBatchOps(fresh, receivedBy);
      await FirestoreHelper.commitBatch(ops);
      return {
        synced: true,
        databaseId: FIREBASE_DATABASE_ID,
        transfer: { ...fresh, status: "COMPLETED", receivedBy },
        writtenOps: ops.length,
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error("[TransfersRepo] confirmBranchReceipt failed:", err);
      return {
        synced: false,
        databaseId: FIREBASE_DATABASE_ID,
        writtenOps: 0,
        error: msg,
      };
    }
  }
}

