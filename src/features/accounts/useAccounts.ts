"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { FIREBASE_DATABASE_ID } from "@/core/db/firebase-client";
import { usePricingModels } from "@/features/pricing-models";
import { TransfersRepo } from "@/features/transfers/transfers.repo";
import type { SprintTransferRecord } from "@/features/transfers/transfers.schema";
import { useYbcRegistry } from "@/features/ybc-registry";
import { AuthService } from "@/services/auth.service";
import { VehicleRecord } from "@/types/inventory";
import { AccountsRepo } from "./accounts.repo";
import {
  CreateLedgerEntryInput,
  RecordVehicleReturnInput,
  VehicleReturnRecord,
  YbcLedgerEntryRecord,
} from "./accounts.schema";
import { buildDealerSummaries } from "./accounts.service";

export function useAccounts(vehicles: VehicleRecord[], onRefresh?: () => void) {
  const { dealers: subDealers, isLoading: dealersLoading } = useYbcRegistry("ALL", true);
  const { models: pricingModels } = usePricingModels(true);

  const [returns, setReturns] = useState<VehicleReturnRecord[]>([]);
  const [ledgerEntries, setLedgerEntries] = useState<YbcLedgerEntryRecord[]>([]);
  const [transfers, setTransfers] = useState<SprintTransferRecord[]>([]);
  const [isLoadingReturns, setIsLoadingReturns] = useState(true);
  const [isLoadingLedger, setIsLoadingLedger] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);

  useEffect(() => {
    const unsubReturns = AccountsRepo.subscribeReturns(
      (rows) => {
        setReturns(rows);
        setIsLoadingReturns(false);
      },
      (err) => {
        setDbError(err.message);
        setIsLoadingReturns(false);
      }
    );

    const unsubLedger = AccountsRepo.subscribeLedgerEntries(
      (rows) => {
        setLedgerEntries(rows);
        setIsLoadingLedger(false);
      },
      (err) => {
        setDbError(err.message);
        setIsLoadingLedger(false);
      }
    );

    const unsubTransfers = TransfersRepo.subscribeTransfers(
      "ALL",
      (rows) => setTransfers(rows),
      (err) => setDbError(err.message)
    );

    return () => {
      unsubReturns();
      unsubLedger();
      unsubTransfers();
    };
  }, []);

  const summaries = useMemo(
    () =>
      buildDealerSummaries({
        dealers: subDealers,
        entries: ledgerEntries,
        vehicles,
        returns,
      }),
    [subDealers, ledgerEntries, vehicles, returns]
  );

  const recordReturn = useCallback(
    async (input: RecordVehicleReturnInput): Promise<boolean> => {
      setIsSubmitting(true);
      try {
        const user = AuthService.getCurrentUser();
        const res = await AccountsRepo.recordVehicleReturn({
          input,
          pricingModels,
          existingReturns: returns,
          existingLedgerEntries: ledgerEntries,
          createdBy: user?.name || user?.email || "Admin",
        });

        if (!res.synced || !res.data) {
          toast.error(res.error || "Failed to record vehicle return.");
          return false;
        }

        toast.success(
          `Return ${res.data.returnNoteNo} recorded (${res.data.totalQuantity} unit${
            res.data.totalQuantity > 1 ? "s" : ""
          } returned to Inventory).`
        );
        onRefresh?.();
        return true;
      } finally {
        setIsSubmitting(false);
      }
    },
    [pricingModels, returns, ledgerEntries, onRefresh]
  );

  const postLedgerEntry = useCallback(
    async (input: CreateLedgerEntryInput): Promise<boolean> => {
      setIsSubmitting(true);
      try {
        const user = AuthService.getCurrentUser();
        const res = await AccountsRepo.postLedgerEntry({
          input,
          existingEntries: ledgerEntries,
          createdBy: user?.name || user?.email || "Admin",
        });

        if (!res.synced || !res.data) {
          toast.error(res.error || "Failed to save ledger entry.");
          return false;
        }

        toast.success(`Saved ledger entry ${res.data.voucherNo}.`);
        onRefresh?.();
        return true;
      } finally {
        setIsSubmitting(false);
      }
    },
    [ledgerEntries, onRefresh]
  );

  const markDealerVehicleSold = useCallback(
    async (params: {
      vehicleId: string;
      subDealerId: string;
      saleDate: string;
      customerNote?: string;
    }): Promise<boolean> => {
      setIsSubmitting(true);
      try {
        const user = AuthService.getCurrentUser();
        const res = await AccountsRepo.markDealerVehicleSold({
          ...params,
          createdBy: user?.name || user?.email || "Admin",
        });

        if (!res.synced) {
          toast.error(res.error || "Failed to mark vehicle sold.");
          return false;
        }

        toast.success("Vehicle marked as SOLD in dealer folder.");
        onRefresh?.();
        return true;
      } finally {
        setIsSubmitting(false);
      }
    },
    [onRefresh]
  );

  const markRegistrationDone = useCallback(
    async (params: {
      vehicleIds: string[];
      doneDate: string;
      holderLabel: string;
      scopeId: string;
    }): Promise<boolean> => {
      setIsSubmitting(true);
      try {
        const user = AuthService.getCurrentUser();
        const res = await AccountsRepo.markRegistrationDone({
          ...params,
          createdBy: user?.name || user?.email || "Admin",
        });
        if (!res.synced) {
          toast.error(res.error || "Failed to update registration.");
          return false;
        }
        toast.success(
          `${params.vehicleIds.length} registration${params.vehicleIds.length > 1 ? "s" : ""} marked done.`
        );
        onRefresh?.();
        return true;
      } finally {
        setIsSubmitting(false);
      }
    },
    [onRefresh]
  );

  return {
    subDealers,
    pricingModels,
    returns,
    ledgerEntries,
    transfers,
    summaries,
    databaseId: FIREBASE_DATABASE_ID,
    isLoading: dealersLoading || isLoadingReturns || isLoadingLedger,
    isSubmitting,
    dbError,
    recordReturn,
    postLedgerEntry,
    markDealerVehicleSold,
    markRegistrationDone,
  };
}

