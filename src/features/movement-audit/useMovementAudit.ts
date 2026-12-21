"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { COLLECTIONS } from "@/core/db/collections";
import { FIREBASE_DATABASE_ID } from "@/core/db/firebase-client";
import { FirestoreHelper } from "@/core/db/firestore.helper";
import type { VehicleReturnRecord } from "@/features/accounts/accounts.schema";
import { BranchStockRepo } from "@/features/branch-stock/branchStock.repo";
import type { BranchVehicleDoc } from "@/features/branch-stock/branchStock.schema";
import type { SprintVoucherRecord } from "@/features/purchase-vouchers/purchaseVouchers.schema";
import { TransfersRepo } from "@/features/transfers/transfers.repo";
import type { SprintTransferRecord } from "@/features/transfers/transfers.schema";
import type { SubDealerRecord } from "@/features/ybc-registry/ybcRegistry.schema";
import { InventoryService } from "@/services/inventory.service";
import type { StockMovement, VehicleRecord } from "@/types/inventory";
import { buildMovementAuditDataset } from "./movementAudit.service";

const SEED_DEMO_IDS = new Set([
  "MOV-001",
  "MOV-002",
  "MOV-003",
  "MOV-004",
  "MOV-005",
  "MOV-006",
  "MOV-007",
  "MOV-008",
]);

const SEED_DEMO_VEHICLE_IDS = new Set([
  "VEH-1001",
  "VEH-1002",
  "VEH-1003",
  "VEH-1004",
  "VEH-1005",
  "VEH-1006",
  "VEH-1007",
  "VEH-1008",
  "VEH-1009",
  "VEH-1010",
  "VEH-1011",
  "VEH-1012",
]);

export function useMovementAudit(externalVehicles?: (VehicleRecord | BranchVehicleDoc)[]) {
  const [rawMovements, setRawMovements] = useState<StockMovement[]>([]);
  const [localVehicles, setLocalVehicles] = useState<(VehicleRecord | BranchVehicleDoc)[]>(
    () => externalVehicles ?? []
  );
  const [vouchers, setVouchers] = useState<SprintVoucherRecord[]>([]);
  const [transfers, setTransfers] = useState<SprintTransferRecord[]>([]);
  const [returns, setReturns] = useState<VehicleReturnRecord[]>([]);
  const [subDealers, setSubDealers] = useState<SubDealerRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [dbError, setDbError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const vehicles = externalVehicles && externalVehicles.length > 0 ? externalVehicles : localVehicles;

  const reloadAll = useCallback(async () => {
    setIsLoading(true);
    setDbError(null);
    try {
      const [movs, vchs, trs, rets, dlrs, vehs] = await Promise.all([
        FirestoreHelper.list<StockMovement>(COLLECTIONS.STOCK_MOVEMENTS),
        FirestoreHelper.list<SprintVoucherRecord>(COLLECTIONS.PURCHASE_VOUCHERS),
        TransfersRepo.listTransfers("ALL"),
        FirestoreHelper.list<VehicleReturnRecord>(COLLECTIONS.VEHICLE_RETURNS),
        FirestoreHelper.list<SubDealerRecord>(COLLECTIONS.SUB_DEALERS),
        externalVehicles ? Promise.resolve(externalVehicles) : BranchStockRepo.listBranchVehicles("ALL"),
      ]);
      setRawMovements(movs);
      setVouchers(vchs);
      setTransfers(trs);
      setReturns(rets);
      setSubDealers(dlrs);
      if (!externalVehicles) setLocalVehicles(vehs);
      setLastSyncedAt(new Date().toISOString());
    } catch (err: unknown) {
      setDbError(err instanceof Error ? err.message : "Failed to load movement audit ledger");
    } finally {
      window.setTimeout(() => setIsLoading(false), 180);
    }
  }, [externalVehicles]);

  useEffect(() => {
    setIsLoading(true);
    setDbError(null);

    const unsubMovements = FirestoreHelper.subscribe<StockMovement>(
      COLLECTIONS.STOCK_MOVEMENTS,
      undefined,
      (rows) => {
        setRawMovements(rows);
        setLastSyncedAt(new Date().toISOString());
        window.setTimeout(() => setIsLoading(false), 180);
      },
      (err) => {
        setDbError(err.message || "Live movement subscription failed");
        void reloadAll();
      }
    );

    const unsubVouchers = FirestoreHelper.subscribe<SprintVoucherRecord>(
      COLLECTIONS.PURCHASE_VOUCHERS,
      undefined,
      setVouchers,
      (err) => setDbError((prev) => prev || err.message)
    );

    const unsubTransfers = TransfersRepo.subscribeTransfers(
      "ALL",
      setTransfers,
      (err) => setDbError((prev) => prev || err.message)
    );

    const unsubReturns = FirestoreHelper.subscribe<VehicleReturnRecord>(
      COLLECTIONS.VEHICLE_RETURNS,
      undefined,
      setReturns,
      (err) => setDbError((prev) => prev || err.message)
    );

    const unsubDealers = FirestoreHelper.subscribe<SubDealerRecord>(
      COLLECTIONS.SUB_DEALERS,
      undefined,
      setSubDealers,
      (err) => setDbError((prev) => prev || err.message)
    );

    const unsubVehicles = externalVehicles
      ? undefined
      : BranchStockRepo.subscribeBranchVehicles(
          "ALL",
          setLocalVehicles,
          (err) => setDbError((prev) => prev || err.message)
        );

    return () => {
      unsubMovements();
      unsubVouchers();
      unsubTransfers();
      unsubReturns();
      unsubDealers();
      unsubVehicles?.();
    };
  }, [externalVehicles, reloadAll]);

  // Use live Firestore movements when synced; only append genuine local manual adjustments (never hardcoded demo seeds or stale local echoes)
  const mergedRawMovements = useMemo(() => {
    const cached = InventoryService.getMovements();
    const map = new Map<string, StockMovement>();
    rawMovements.forEach((m) => {
      if (m.movementId) map.set(m.movementId, m);
    });
    const hasLiveRecords = map.size > 0 || vehicles.length > 0;
    cached.forEach((m) => {
      if (!m.movementId || map.has(m.movementId)) return;
      if (hasLiveRecords) {
        if (SEED_DEMO_IDS.has(m.movementId) || SEED_DEMO_VEHICLE_IDS.has(m.vehicleId)) {
          return;
        }
        // When Firestore has synced stockMovements, only include local runtime MANUAL adjustments not yet written to Firestore
        if (rawMovements.length > 0 && m.referenceType !== "MANUAL") {
          return;
        }
      }
      map.set(m.movementId, m);
    });
    return Array.from(map.values());
  }, [rawMovements, vehicles.length]);

  const dataset = useMemo(
    () =>
      buildMovementAuditDataset({
        rawMovements: mergedRawMovements,
        vehicles,
        vouchers,
        transfers,
        returns,
        subDealers,
      }),
    [mergedRawMovements, vehicles, vouchers, transfers, returns, subDealers]
  );

  return {
    events: dataset.events,
    lifecycles: dataset.lifecycles,
    isLoading,
    dbError,
    databaseId: FIREBASE_DATABASE_ID,
    lastSyncedAt,
    reload: reloadAll,
  };
}
