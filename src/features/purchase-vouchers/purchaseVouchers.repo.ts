import { COLLECTIONS } from "@/core/db/collections";
import { BatchWriteOperation, FirestoreHelper } from "@/core/db/firestore.helper";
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
   * Returns globally registered Chassis and Engine numbers across Firestore + local stock cache.
   */
  public static async getExistingIdentifiers(): Promise<{
    chassisSet: Set<string>;
    engineSet: Set<string>;
  }> {
    const chassisSet = new Set<string>();
    const engineSet = new Set<string>();

    // Always include active local vehicles so existing demo/offline units are protected too
    InventoryService.getVehicles().forEach((v) => {
      if (v.chassisNumber) chassisSet.add(v.chassisNumber.toUpperCase().trim());
      if (v.engineNumber) engineSet.add(v.engineNumber.toUpperCase().trim());
    });

    try {
      const idDocs = await FirestoreHelper.list<IdentifierDoc>(COLLECTIONS.VEHICLE_IDENTIFIERS);
      idDocs.forEach((d) => {
        if (!d.normalizedValue) return;
        const norm = d.normalizedValue.toUpperCase().trim();
        if (d.identifierType === "CHASSIS") chassisSet.add(norm);
        if (d.identifierType === "ENGINE") engineSet.add(norm);
      });
    } catch {
      // Fallback safely to local registry if Firestore network/rules block unauthenticated dev test
    }

    return { chassisSet, engineSet };
  }

  public static async listVouchers(branchId?: string): Promise<SprintVoucherRecord[]> {
    const merged = new Map<string, SprintVoucherRecord>();

    InventoryService.getPurchaseVouchers(branchId).forEach((legacy) => {
      const mapped = mapLegacyToSprintVoucher(legacy);
      merged.set(mapped.purchaseId, mapped);
    });

    try {
      const remote = await FirestoreHelper.list<SprintVoucherRecord>(
        COLLECTIONS.PURCHASE_VOUCHERS,
        branchId
      );
      remote.forEach((doc) => {
        merged.set(doc.purchaseId || doc.id, doc);
      });
    } catch {
      // Safe fallback to local cache when offline or before rules deploy
    }

    return Array.from(merged.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  public static async commitInwardBundle(payload: CommittedInwardPayload): Promise<boolean> {
    const { voucher, legacyVoucher, legacyVehicles, legacyMovements } = payload;

    // 1. Update local dealership mirror immediately so Stock Yard / Transfers / Audit stay live
    InventoryService.appendInwardBundle(legacyVehicles, legacyVoucher, legacyMovements);

    // 2. Persist atomically to Cloud Firestore (vehicles, vehicleIdentifiers, purchaseVouchers, stockMovements)
    const ops: BatchWriteOperation[] = [
      {
        collectionName: COLLECTIONS.PURCHASE_VOUCHERS,
        id: voucher.purchaseId,
        data: voucher as unknown as Record<string, unknown>,
      },
    ];

    legacyVehicles.forEach((veh) => {
      ops.push({
        collectionName: COLLECTIONS.VEHICLES,
        id: veh.vehicleId,
        data: {
          ...veh,
          id: veh.vehicleId,
          scopeId: veh.branchId,
          isActive: true,
        },
      });

      if (veh.chassisNumber) {
        const chKey = `CHASSIS_${veh.chassisNumber.toUpperCase().trim()}`;
        ops.push({
          collectionName: COLLECTIONS.VEHICLE_IDENTIFIERS,
          id: chKey,
          data: {
            id: chKey,
            scopeId: veh.branchId,
            identifierType: "CHASSIS",
            normalizedValue: veh.chassisNumber.toUpperCase().trim(),
            vehicleId: veh.vehicleId,
            createdAt: veh.createdAt,
            updatedAt: veh.updatedAt,
            createdBy: voucher.createdBy,
            isActive: true,
          },
        });
      }

      if (veh.engineNumber) {
        const engKey = `ENGINE_${veh.engineNumber.toUpperCase().trim()}`;
        ops.push({
          collectionName: COLLECTIONS.VEHICLE_IDENTIFIERS,
          id: engKey,
          data: {
            id: engKey,
            scopeId: veh.branchId,
            identifierType: "ENGINE",
            normalizedValue: veh.engineNumber.toUpperCase().trim(),
            vehicleId: veh.vehicleId,
            createdAt: veh.createdAt,
            updatedAt: veh.updatedAt,
            createdBy: voucher.createdBy,
            isActive: true,
          },
        });
      }
    });

    legacyMovements.forEach((mov) => {
      ops.push({
        collectionName: COLLECTIONS.STOCK_MOVEMENTS,
        id: mov.movementId,
        data: {
          ...mov,
          id: mov.movementId,
          scopeId: mov.toBranchId || voucher.branchId,
          createdBy: voucher.createdBy,
          updatedAt: mov.createdAt,
          isActive: true,
        },
      });
    });

    try {
      await FirestoreHelper.commitBatch(ops);
      return true;
    } catch (err) {
      console.error("[Firestore commitInwardBundle] Batch write failed:", err);
      return false;
    }
  }
}

