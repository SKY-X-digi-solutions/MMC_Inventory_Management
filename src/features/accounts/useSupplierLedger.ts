"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { getBranchById } from "@/core/config";
import { PurchaseVouchersRepo } from "@/features/purchase-vouchers";
import { AuthService } from "@/services/auth.service";
import { SupplierLedgerRepo } from "./supplierLedger.repo";
import {
  CreateSupplierLedgerEntryInput,
  SupplierLedgerEntryRecord,
} from "./supplierLedger.schema";
import {
  buildManualSupplierLedgerEntry,
  computeSupplierLedgerRowsAndSummary,
} from "./supplierLedger.service";

export function useSupplierLedger(branchId: string = "ALL", enabled: boolean = true) {
  const [entries, setEntries] = useState<SupplierLedgerEntryRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);
  const hasAutoSyncedRef = useRef(false);

  useEffect(() => {
    if (!enabled) return;
    setIsLoading(true);
    setDbError(null);
    const unsub = SupplierLedgerRepo.subscribeEntries(
      branchId,
      (rows) => {
        setEntries(rows);
        setIsLoading(false);
      },
      (err) => {
        setDbError(err.message);
        setIsLoading(false);
      }
    );
    return () => unsub();
  }, [branchId, enabled]);

  const syncPastVouchers = useCallback(async (options?: { silent?: boolean }) => {
    setIsSyncing(true);
    try {
      const user = AuthService.getCurrentUser();
      const vouchers = await PurchaseVouchersRepo.listVouchers("ALL");
      const res = await SupplierLedgerRepo.backfillFromVouchers({
        vouchers,
        createdBy: user?.name || user?.email || "Backfill Sync",
      });
      if (!res.synced) {
        if (!options?.silent) {
          toast.error(res.error || "Failed to sync past Purchase Vouchers.");
        }
        return 0;
      }
      const inserted = res.data?.insertedCount ?? 0;
      if (!options?.silent) {
        if (inserted > 0) {
          toast.success(`Synced ${inserted} purchase voucher ledger entry/entries.`);
        } else {
          toast.success("All posted Purchase Vouchers are already synced to the ledger.");
        }
      } else if (inserted > 0) {
        toast.success(`Auto-synced ${inserted} past purchase voucher(s) into OEM Ledger.`);
      }
      return inserted;
    } finally {
      setIsSyncing(false);
    }
  }, []);

  // One-time silent backfill so already-posted Purchase Vouchers appear immediately
  useEffect(() => {
    if (!enabled || isLoading || hasAutoSyncedRef.current) return;
    hasAutoSyncedRef.current = true;
    void syncPastVouchers({ silent: true });
  }, [enabled, isLoading, syncPastVouchers]);

  const postManualEntry = useCallback(
    async (input: CreateSupplierLedgerEntryInput): Promise<boolean> => {
      setIsSubmitting(true);
      try {
        const user = AuthService.getCurrentUser();
        const branch = getBranchById(branchId && branchId !== "ALL" ? branchId : "BR001");
        const entry = buildManualSupplierLedgerEntry({
          input,
          branchId: branch.branchId,
          branchName: branch.branchName,
          existingEntries: entries,
          createdBy: user?.name || user?.email || "Admin",
        });
        const res = await SupplierLedgerRepo.saveEntry(entry);
        if (!res.synced) {
          toast.error(res.error || "Failed to save OEM ledger entry.");
          return false;
        }
        toast.success(`Saved OEM ledger entry ${entry.voucherNo}.`);
        return true;
      } finally {
        setIsSubmitting(false);
      }
    },
    [branchId, entries]
  );

  const { rows, summary } = useMemo(
    () => computeSupplierLedgerRowsAndSummary(entries),
    [entries]
  );

  return {
    entries,
    rows,
    summary,
    isLoading,
    isSyncing,
    isSubmitting,
    dbError,
    syncPastVouchers,
    postManualEntry,
  };
}

