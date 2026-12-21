import { COLLECTIONS } from "@/core/db/collections";
import { BatchWriteOperation } from "@/core/db/firestore.helper";
import { VehicleRecord } from "@/types/inventory";
import { safeAccountDocId } from "./accounts.service";

/** Sold units still waiting for RTO registration (YBC REPORT "REGISTRATION" block). */
export function isRegistrationPending(v: VehicleRecord): boolean {
  if (v.status !== "SOLD" && v.status !== "DELIVERED") return false;
  if (v.registrationStatus === "DONE") return false;
  return v.registrationStatus === "PENDING" || Boolean(v.currentSubDealerId);
}

/** Marks sold units as RTO registration done ("REG DONE") with an audit movement per unit. */
export function buildRegistrationDoneBatchOps(params: {
  vehicles: VehicleRecord[];
  doneDate: string;
  scopeId: string;
  holderLabel: string;
  createdBy: string;
}): BatchWriteOperation[] {
  const now = new Date().toISOString();
  const doneDate = (params.doneDate || now).slice(0, 10);
  const ops: BatchWriteOperation[] = [];

  params.vehicles.forEach((v) => {
    ops.push({
      collectionName: COLLECTIONS.VEHICLES,
      id: safeAccountDocId(v.vehicleId),
      data: {
        registrationStatus: "DONE",
        registrationDoneAt: doneDate,
        updatedAt: now,
      },
    });

    const movId = `MOV-REG-${Date.now()}-${safeAccountDocId(v.vehicleId)}`;
    ops.push({
      collectionName: COLLECTIONS.STOCK_MOVEMENTS,
      id: movId,
      data: {
        id: movId,
        movementId: movId,
        scopeId: params.scopeId,
        vehicleId: v.vehicleId,
        chassisNumber: v.chassisNumber,
        movementType: "REGISTRATION_DONE",
        referenceType: "REGISTRATION",
        referenceId: v.currentSubDealerId || v.branchId,
        fromHolder: params.holderLabel,
        toHolder: "RTO Registered",
        mmcSynced: false,
        quantity: 1,
        movementDate: doneDate,
        createdBy: params.createdBy || "Admin",
        createdAt: now,
        updatedAt: now,
        notes: `RTO registration completed on ${doneDate}`,
        isActive: true,
      },
    });
  });

  return ops;
}

