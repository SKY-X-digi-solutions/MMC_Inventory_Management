import { COLLECTIONS } from "@/core/db/collections";
import { FirestoreHelper } from "@/core/db/firestore.helper";
import {
  BranchAvailabilityPostingResult,
  BranchStockRepo,
} from "@/features/branch-stock";
import { InventoryService } from "@/services/inventory.service";
import { CommittedInwardPayload, SprintVoucherRecord } from "./purchaseVouchers.schema";
import { mapLegacyToSprintVoucher } from "./purchaseVouchers.mapper";

interface IdentifierDoc {
  normalizedValue: string;
  identifierType: "CHASSIS" | "ENGINE";
  vehicleId: string;
  isActive: boolean;
}

export class PurchaseVouchersRepo {
  /**
   * Returns globally registered Chassis and Engine numbers directly from Firestore (`tests` DB).
   * Falls back to local cache only if Firestore is unreachable.
   */
  public static async getExistingIdentifiers(): Promise<{
    chassisSet: Set<string>;
    engineSet: Set<string>;
  }> {
    const chassisSet = new Set<string>();
    const engineSet = new Set<string>();

    try {
      const idDocs = await FirestoreHelper.list<IdentifierDoc>(COLLECTIONS.VEHICLE_IDENTIFIERS);
      idDocs.forEach((d) => {
        if (!d.normalizedValue) return;
        const norm = d.normalizedValue.toUpperCase().trim();
        if (d.identifierType === "CHASSIS") chassisSet.add(norm);
        if (d.identifierType === "ENGINE") engineSet.add(norm);
      });
    } catch (err) {
      console.error("[PurchaseVouchersRepo] Firestore identifier read failed; using local fallback:", err);
      InventoryService.getVehicles().forEach((v) => {
        if (v.chassisNumber) chassisSet.add(v.chassisNumber.toUpperCase().trim());
        if (v.engineNumber) engineSet.add(v.engineNumber.toUpperCase().trim());
      });
    }

    return { chassisSet, engineSet };
  }

  /**
   * Lists posted Purchase Vouchers directly from Firestore (`tests` DB), scoped by branchId.
   */
  public static async listVouchers(branchId?: string): Promise<SprintVoucherRecord[]> {
    try {
      const remote = await FirestoreHelper.list<SprintVoucherRecord>(
        COLLECTIONS.PURCHASE_VOUCHERS,
        branchId
      );
      return [...remote].sort(
        (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
      );
    } catch (err) {
      console.error("[PurchaseVouchersRepo] Firestore voucher read failed; using local fallback:", err);
      return InventoryService.getPurchaseVouchers(branchId)
        .map(mapLegacyToSprintVoucher)
        .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
    }
  }

  /**
   * Atomically posts Purchase Voucher + AVAILABLE branch vehicles + VIN/Engine locks + movement logs
   * into Firestore (`tests` DB) first, then updates the passive local mirror for legacy tabs.
   */
  public static async commitInwardBundle(
    payload: CommittedInwardPayload
  ): Promise<BranchAvailabilityPostingResult> {
    const result = await BranchStockRepo.postInwardToBranchStock(payload);
    if (result.synced) {
      InventoryService.appendInwardBundle(
        payload.legacyVehicles,
        payload.legacyVoucher,
        payload.legacyMovements
      );
    }
    return result;
  }
}
