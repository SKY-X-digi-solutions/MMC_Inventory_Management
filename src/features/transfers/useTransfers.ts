"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { FIREBASE_DATABASE_ID } from "@/core/db/firebase-client";
import { useYbcRegistry } from "@/features/ybc-registry";
import { AuthService } from "@/services/auth.service";
import { roundInr } from "@/shared/utils/currency";
import { TransfersRepo } from "./transfers.repo";
import {
  DispatchBatchTransferInput,
  SprintTransferRecord,
} from "./transfers.schema";

export type TransferQueueFilter =
  | "ALL"
  | "IN_TRANSIT"
  | "REMOTE_PENDING"
  | "DEALER"
  | "COMPLETED";

const transferCache = new Map<string, SprintTransferRecord[]>();

export function useTransfers(selectedBranch: string, onRefresh: () => void) {
  const [transfers, setTransfers] = useState<SprintTransferRecord[]>(
    () => transferCache.get(selectedBranch) ?? []
  );
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [queueFilter, setQueueFilter] = useState<TransferQueueFilter>("ALL");
  const [activeChallan, setActiveChallan] = useState<SprintTransferRecord | null>(
    null
  );

  const {
    dealers: subDealers,
    isSaving: isSavingDealer,
    createDealer,
  } = useYbcRegistry("ALL", true);

  const reloadTransfers = useCallback(async () => {
    setIsLoading(true);
    setDbError(null);
    try {
      const rows = await TransfersRepo.listTransfers(selectedBranch);
      transferCache.set(selectedBranch, rows);
      setTransfers(rows);
    } catch (err: unknown) {
      setDbError(err instanceof Error ? err.message : "Failed to load transfers");
    } finally {
      window.setTimeout(() => setIsLoading(false), 180);
    }
  }, [selectedBranch]);

  useEffect(() => {
    setTransfers(transferCache.get(selectedBranch) ?? []);
    setIsLoading(true);
    setDbError(null);

    const unsubscribe = TransfersRepo.subscribeTransfers(
      selectedBranch,
      (rows) => {
        transferCache.set(selectedBranch, rows);
        setTransfers(rows);
        window.setTimeout(() => setIsLoading(false), 180);
      },
      (err) => {
        setDbError(err.message || "Live transfers sync failed");
        void reloadTransfers();
      }
    );

    return () => unsubscribe();
  }, [selectedBranch, reloadTransfers]);

  const stats = useMemo(() => {
    const inTransit = transfers.filter((t) => t.status === "IN_TRANSIT");
    const remotePending = inTransit.filter((t) => t.isRemoteTarget);
    const dealerDispatches = transfers.filter(
      (t) => t.transferType === "SUB_DEALER" || t.transferType === "OTHER_DEALER"
    );
    const completed = transfers.filter((t) => t.status === "COMPLETED");
    const lockedUnits = inTransit.reduce((s, t) => s + (t.totalQuantity || 0), 0);
    const inTransitValue = roundInr(
      inTransit.reduce((s, t) => s + (t.wholesaleTotalAmount || 0), 0)
    );
    const totalTransferValue = roundInr(
      transfers.reduce((s, t) => s + (t.wholesaleTotalAmount || 0), 0)
    );

    return {
      totalChallans: transfers.length,
      inTransitCount: inTransit.length,
      lockedUnits,
      remotePendingCount: remotePending.length,
      dealerCount: dealerDispatches.length,
      completedCount: completed.length,
      inTransitValue,
      totalTransferValue,
    };
  }, [transfers]);

  const filteredTransfers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return transfers.filter((t) => {
      if (queueFilter === "IN_TRANSIT" && t.status !== "IN_TRANSIT") return false;
      if (queueFilter === "REMOTE_PENDING" && !(t.status === "IN_TRANSIT" && t.isRemoteTarget)) {
        return false;
      }
      if (
        queueFilter === "DEALER" &&
        t.transferType !== "SUB_DEALER" &&
        t.transferType !== "OTHER_DEALER"
      ) {
        return false;
      }
      if (queueFilter === "COMPLETED" && t.status !== "COMPLETED") return false;

      if (!q) return true;
      return (
        t.challanNumber.toLowerCase().includes(q) ||
        t.fromBranchName.toLowerCase().includes(q) ||
        (t.toBranchName || "").toLowerCase().includes(q) ||
        (t.toSubDealerName || "").toLowerCase().includes(q) ||
        t.items.some(
          (it) =>
            it.chassisNumber.toLowerCase().includes(q) ||
            it.modelName.toLowerCase().includes(q)
        )
      );
    });
  }, [transfers, queueFilter, searchTerm]);

  const dispatchBatch = async (
    input: DispatchBatchTransferInput
  ): Promise<SprintTransferRecord | null> => {
    if (isSubmitting) return null;
    setIsSubmitting(true);
    try {
      const user = AuthService.getCurrentUser();
      const res = await TransfersRepo.dispatchBatchTransfer({
        input,
        existingTransfers: transfers,
        createdBy: user?.name || "Inventory Manager",
      });

      if (!res.synced || !res.transfer) {
        toast.error(res.error || "Transfer dispatch failed");
        return null;
      }

      onRefresh();
      toast.success(
        res.transfer.transferType === "BRANCH_TO_BRANCH"
          ? `Dispatched ${res.transfer.challanNumber} (${res.transfer.totalQuantity} units locked IN_TRANSIT in Firestore ${res.databaseId}).`
          : `Dispatched ${res.transfer.challanNumber} (${res.transfer.totalQuantity} units to ${res.transfer.toSubDealerName}). Confirm receipt when delivered.`
      );
      return res.transfer;
    } finally {
      setIsSubmitting(false);
    }
  };

  const confirmReceipt = async (transfer: SprintTransferRecord): Promise<boolean> => {
    if (isSubmitting) return false;
    setIsSubmitting(true);
    try {
      const user = AuthService.getCurrentUser();
      const res = await TransfersRepo.confirmBranchReceipt(
        transfer.transferId,
        user?.name || "Branch Supervisor"
      );

      if (!res.synced) {
        toast.error(res.error || "Failed to confirm receipt");
        return false;
      }

      onRefresh();
      toast.success(
        transfer.transferType === "BRANCH_TO_BRANCH"
          ? `Receipt confirmed for ${transfer.challanNumber}! ${transfer.totalQuantity} unit(s) now AVAILABLE at ${transfer.toBranchName}.`
          : `Receipt confirmed for ${transfer.challanNumber}! ${transfer.totalQuantity} unit(s) marked delivered to ${transfer.toSubDealerName || "Dealer"}.`
      );
      return true;
    } finally {
      setIsSubmitting(false);
    }
  };

  const confirmMultipleReceipts = async (
    targetTransfers: SprintTransferRecord[]
  ): Promise<{ succeededIds: string[]; failedCount: number }> => {
    if (isSubmitting || targetTransfers.length === 0) {
      return { succeededIds: [], failedCount: 0 };
    }
    setIsSubmitting(true);
    const succeededIds: string[] = [];
    let failedCount = 0;
    let totalUnits = 0;

    try {
      const user = AuthService.getCurrentUser();
      const confirmedBy = user?.name || "Inventory Team";

      for (const transfer of targetTransfers) {
        const res = await TransfersRepo.confirmBranchReceipt(
          transfer.transferId,
          confirmedBy
        );
        if (res.synced) {
          succeededIds.push(transfer.transferId);
          totalUnits += transfer.totalQuantity || 0;
        } else {
          failedCount += 1;
        }
      }

      if (succeededIds.length > 0) {
        onRefresh();
      }

      if (failedCount === 0 && succeededIds.length > 0) {
        toast.success(
          `Receipt confirmed for ${succeededIds.length} challan(s) (${totalUnits} unit(s))!`
        );
      } else if (succeededIds.length > 0 && failedCount > 0) {
        toast.error(
          `Confirmed ${succeededIds.length} challan(s), but ${failedCount} failed. Please review remaining items.`
        );
      } else {
        toast.error("Failed to confirm receipt for the selected challans.");
      }

      return { succeededIds, failedCount };
    } finally {
      setIsSubmitting(false);
    }
  };

  return {
    transfers: filteredTransfers,
    rawTransfers: transfers,
    allTransfersCount: transfers.length,
    subDealers,
    isSavingDealer,
    databaseId: FIREBASE_DATABASE_ID,
    stats,
    isLoading,
    isSubmitting,
    dbError,
    searchTerm,
    setSearchTerm,
    queueFilter,
    setQueueFilter,
    activeChallan,
    setActiveChallan,
    createDealer,
    dispatchBatch,
    confirmReceipt,
    confirmMultipleReceipts,
    reloadTransfers,
  };
}

