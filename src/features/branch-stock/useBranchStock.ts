"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { FIREBASE_DATABASE_ID } from "@/core/db/firebase-client";
import { BranchStockRepo } from "./branchStock.repo";
import { BranchVehicleDoc } from "./branchStock.schema";
import {
  computeBranchStockSnapshots,
  computeInventorySummaries,
} from "./branchStock.service";

const branchStockCache = new Map<string, BranchVehicleDoc[]>();

export function useBranchStock(selectedBranch: string, enabled: boolean = true) {
  const [vehicles, setVehicles] = useState<BranchVehicleDoc[]>(
    () => branchStockCache.get(selectedBranch) ?? []
  );
  const [isLoading, setIsLoading] = useState(true);
  const [dbError, setDbError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!enabled) return;
    setIsLoading(true);
    setDbError(null);
    try {
      const rows = await BranchStockRepo.listBranchVehicles(selectedBranch);
      branchStockCache.set(selectedBranch, rows);
      setVehicles(rows);
      setLastSyncedAt(new Date().toISOString());
    } catch (err: unknown) {
      setDbError(err instanceof Error ? err.message : "Failed to load branch stock");
    } finally {
      window.setTimeout(() => setIsLoading(false), 180);
    }
  }, [selectedBranch, enabled]);

  useEffect(() => {
    if (!enabled) return;
    setIsLoading(true);
    setDbError(null);

    const unsubscribe = BranchStockRepo.subscribeBranchVehicles(
      selectedBranch,
      (rows) => {
        branchStockCache.set(selectedBranch, rows);
        setVehicles(rows);
        setLastSyncedAt(new Date().toISOString());
        window.setTimeout(() => setIsLoading(false), 180);
      },
      (err) => {
        setDbError(err.message || "Live Firestore subscription failed");
        window.setTimeout(() => setIsLoading(false), 180);
      }
    );

    return () => unsubscribe();
  }, [selectedBranch, enabled]);

  const summaryList = useMemo(() => computeInventorySummaries(vehicles), [vehicles]);
  const branchSnapshots = useMemo(
    () => computeBranchStockSnapshots(vehicles),
    [vehicles]
  );

  return {
    vehicles,
    summaryList,
    branchSnapshots,
    databaseId: FIREBASE_DATABASE_ID,
    isLoading,
    dbError,
    lastSyncedAt,
    reload,
  };
}

