import { Unsubscribe } from "firebase/firestore";
import { getBranchById } from "@/core/config";
import { COLLECTIONS } from "@/core/db/collections";
import { FIREBASE_DATABASE_ID } from "@/core/db/firebase-client";
import { FirestoreHelper } from "@/core/db/firestore.helper";
import { CommittedInwardPayload } from "@/features/purchase-vouchers/purchaseVouchers.schema";
import {
  BranchAvailabilityPostingResult,
  BranchVehicleDoc,
} from "./branchStock.schema";
import { buildBranchStockBatchOps } from "./branchStock.service";

function sortVehiclesNewest(list: BranchVehicleDoc[]): BranchVehicleDoc[] {
  return [...list].sort(
    (a, b) =>
      new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
  );
}

export class BranchStockRepo {
  /**
   * Atomically posts inward motorcycles as AVAILABLE branch stock into Cloud Firestore (`tests` DB).
   * Writes branches, purchaseVouchers, vehicles, vehicleIdentifiers, and opening stockMovements.
   */
  public static async postInwardToBranchStock(
    payload: CommittedInwardPayload
  ): Promise<BranchAvailabilityPostingResult> {
    const { voucher, legacyVehicles } = payload;
    const branch = getBranchById(voucher.branchId);
    const ops = buildBranchStockBatchOps(payload);

    try {
      await FirestoreHelper.commitBatch(ops);
      return {
        synced: true,
        databaseId: FIREBASE_DATABASE_ID,
        branchId: branch.branchId,
        branchName: branch.branchName,
        postedVehicles: legacyVehicles.length,
        writtenOps: ops.length,
        purchaseId: voucher.purchaseId,
        voucherNumber: voucher.voucherNumber,
        mmcReady: branch.syncToMmc,
      };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      console.error("[BranchStockRepo] postInwardToBranchStock failed:", err);
      return {
        synced: false,
        databaseId: FIREBASE_DATABASE_ID,
        branchId: branch.branchId,
        branchName: branch.branchName,
        postedVehicles: 0,
        writtenOps: 0,
        purchaseId: voucher.purchaseId,
        voucherNumber: voucher.voucherNumber,
        mmcReady: branch.syncToMmc,
        error: message,
      };
    }
  }

  /**
   * One-shot fetch of active vehicles from Firestore scoped by branchId (or ALL).
   */
  public static async listBranchVehicles(branchId?: string): Promise<BranchVehicleDoc[]> {
    const rows = await FirestoreHelper.list<BranchVehicleDoc>(
      COLLECTIONS.VEHICLES,
      branchId
    );
    return sortVehiclesNewest(rows);
  }

  /**
   * Real-time Firestore listener for live Stock Yard availability updates.
   */
  public static subscribeBranchVehicles(
    branchId: string | undefined,
    onData: (vehicles: BranchVehicleDoc[]) => void,
    onError?: (err: Error) => void
  ): Unsubscribe {
    return FirestoreHelper.subscribe<BranchVehicleDoc>(
      COLLECTIONS.VEHICLES,
      branchId,
      (rows) => onData(sortVehiclesNewest(rows)),
      onError
    );
  }
}

