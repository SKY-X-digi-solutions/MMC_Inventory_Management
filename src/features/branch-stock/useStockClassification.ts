"use client";

import { useEffect, useMemo, useState } from "react";
import { collection, onSnapshot, Unsubscribe } from "firebase/firestore";
import { COLLECTIONS } from "@/core/db/collections";
import { db } from "@/core/db/firebase-client";
import { FirestoreHelper } from "@/core/db/firestore.helper";
import { VehicleRecord } from "@/types/inventory";

interface MinimalReturnDoc {
  items?: { vehicleId?: string; chassisNumber?: string }[];
  isActive?: boolean;
}

interface MinimalCustomerDoc {
  chassisNumber?: string;
  frameNumber?: string;
  chassisNo?: string;
  documentation?: { chassisNumber?: string; frameNumber?: string };
  vehicle?: { frameNumber?: string; chassisNumber?: string };
  stage?: string;
  currentStage?: string;
  detailedStage?: string;
  status?: string;
  overallStatus?: string;
  isActive?: boolean;
  refundStatus?: string;
  refundDetails?: { refunded?: boolean };
}

const MMC_SALES_DEALER_IDS = [
  "mmc-tirupattur",
  "mmc-vaniyambadi",
  "mmc-natrampalli",
  "mmc-kandhili",
  "mmc-kandhilli",
  "mmc-ambur",
  "mmc-tiruvannamalai",
];

function normVin(raw?: string | null): string {
  return (raw || "").toUpperCase().trim().replace(/\s+/g, "");
}

function isCustomerActiveReservation(c: MinimalCustomerDoc): boolean {
  if (c.isActive === false) return false;
  if (c.refundDetails?.refunded === true) return false;
  const refundL = (c.refundStatus || "").toLowerCase();
  if (refundL === "refunded" || refundL === "cancelled") return false;

  const statusL = `${c.status || ""} ${c.overallStatus || ""}`.toLowerCase();
  if (statusL.includes("cancel") || statusL.includes("inactive") || statusL.includes("delivered")) {
    return false;
  }

  const stageL = `${c.currentStage || ""} ${c.stage || ""} ${c.detailedStage || ""}`.toLowerCase();
  if (
    stageL.includes("sales completed") ||
    stageL.includes("delivered") ||
    stageL.includes("cancel")
  ) {
    return false;
  }
  return true;
}

function extractCustomerVin(c: MinimalCustomerDoc): string {
  return normVin(
    c.documentation?.chassisNumber ||
      c.documentation?.frameNumber ||
      c.chassisNumber ||
      c.frameNumber ||
      c.chassisNo ||
      c.vehicle?.frameNumber ||
      c.vehicle?.chassisNumber
  );
}

/**
 * Classifies vehicles in real time so Stock Yard KPIs, Stock Transfers ("Ready for Dispatch"),
 * and Model Masters count ONLY genuinely free, unreserved, non-returned vehicles as AVAILABLE:
 * - Returned: `status === "RETURNED"`, `isReturned === true`, or recorded in `vehicleReturns`.
 * - Reserved: `status === "RESERVED"` or assigned to an active non-delivered customer in MMC Sales.
 * - Free Available: `status === "AVAILABLE"` AND NOT reserved AND NOT returned.
 */
export function useStockClassification(enabled: boolean = true) {
  const [returnedVehicleIds, setReturnedVehicleIds] = useState<Set<string>>(() => new Set());
  const [returnedChassis, setReturnedChassis] = useState<Set<string>>(() => new Set());
  const [reservedBySource, setReservedBySource] = useState<Record<string, Set<string>>>({});

  useEffect(() => {
    if (!enabled) return;

    const unsubs: Unsubscribe[] = [];

    // 1. Live returns collection
    try {
      const unsubRet = FirestoreHelper.subscribe<MinimalReturnDoc>(
        COLLECTIONS.VEHICLE_RETURNS,
        undefined,
        (rows) => {
          const ids = new Set<string>();
          const vins = new Set<string>();
          rows.forEach((ret) => {
            if (ret.isActive === false) return;
            (ret.items || []).forEach((it) => {
              if (it.vehicleId) ids.add(it.vehicleId.toUpperCase().trim());
              const v = normVin(it.chassisNumber);
              if (v) vins.add(v);
            });
          });
          setReturnedVehicleIds(ids);
          setReturnedChassis(vins);
        },
        () => {
          // Graceful fallback if returns read fails transiently
        }
      );
      unsubs.push(unsubRet);
    } catch {
      // Ignore init error
    }

    // 2. Live MMC sales reservations (`customers` + `dealers/{id}/customers`)
    const subscribeCustomerSource = (key: string, pathSegments: [string, ...string[]]) => {
      try {
        const ref = collection(db, ...pathSegments);
        const unsub = onSnapshot(
          ref,
          (snap) => {
            const vins = new Set<string>();
            snap.forEach((docSnap) => {
              const data = docSnap.data() as MinimalCustomerDoc;
              if (!isCustomerActiveReservation(data)) return;
              const vin = extractCustomerVin(data);
              if (vin && vin.length >= 6) vins.add(vin);
            });
            setReservedBySource((prev) => ({ ...prev, [key]: vins }));
          },
          () => {
            // Do not crash if security rules deny a subcollection
            setReservedBySource((prev) => ({ ...prev, [key]: new Set<string>() }));
          }
        );
        unsubs.push(unsub);
      } catch {
        // Ignore unavailable source
      }
    };

    subscribeCustomerSource("root", ["customers"]);
    MMC_SALES_DEALER_IDS.forEach((dealerId) => {
      subscribeCustomerSource(`dealer:${dealerId}`, ["dealers", dealerId, "customers"]);
    });

    return () => {
      unsubs.forEach((u) => {
        try {
          u();
        } catch {
          // Ignore unsubscribe error
        }
      });
    };
  }, [enabled]);

  const reservedChassis = useMemo(() => {
    const merged = new Set<string>();
    Object.values(reservedBySource).forEach((s) => {
      s.forEach((v) => merged.add(v));
    });
    return merged;
  }, [reservedBySource]);

  return useMemo(() => {
    const isVehicleReturned = (v: VehicleRecord): boolean => {
      if (v.status === "RETURNED") return true;
      if ((v as { isReturned?: boolean }).isReturned === true) return true;
      if (v.vehicleId && returnedVehicleIds.has(v.vehicleId.toUpperCase().trim())) return true;
      const vin = normVin(v.chassisNumber);
      if (vin && returnedChassis.has(vin)) return true;
      return false;
    };

    const isVehicleReserved = (v: VehicleRecord): boolean => {
      if (
        v.status === "SOLD" ||
        v.status === "DELIVERED" ||
        v.status === "IN_TRANSIT" ||
        v.status === "TRANSFER_PENDING" ||
        v.status === "WITH_DEALER" ||
        v.status === "DAMAGED"
      ) {
        return false;
      }
      if (v.status === "RESERVED") return true;
      const vin = normVin(v.chassisNumber);
      return Boolean(vin && reservedChassis.has(vin));
    };

    const isVehicleFreeAvailable = (v: VehicleRecord): boolean =>
      v.status === "AVAILABLE" && !isVehicleReserved(v) && !isVehicleReturned(v);

    return {
      reservedChassis,
      returnedVehicleIds,
      returnedChassis,
      isVehicleReturned,
      isVehicleReserved,
      isVehicleFreeAvailable,
    };
  }, [reservedChassis, returnedVehicleIds, returnedChassis]);
}

