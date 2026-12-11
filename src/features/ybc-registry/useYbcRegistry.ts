"use client";

import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { FIREBASE_DATABASE_ID } from "@/core/db/firebase-client";
import { AuthService } from "@/services/auth.service";
import { YbcRegistryRepo } from "./ybcRegistry.repo";
import { SubDealerInput, SubDealerRecord } from "./ybcRegistry.schema";
import { buildSubDealerRecord } from "./ybcRegistry.service";

const ybcDealerCache = new Map<string, SubDealerRecord[]>();

export function useYbcRegistry(selectedBranch: string = "ALL", enabled: boolean = true) {
  const [dealers, setDealers] = useState<SubDealerRecord[]>(
    () => ybcDealerCache.get(selectedBranch) ?? []
  );
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!enabled) return;
    setIsLoading(true);
    setDbError(null);
    try {
      const rows = await YbcRegistryRepo.listSubDealers(selectedBranch);
      ybcDealerCache.set(selectedBranch, rows);
      setDealers(rows);
    } catch (err: unknown) {
      setDbError(err instanceof Error ? err.message : "Failed to load YBC sub-dealers");
    } finally {
      window.setTimeout(() => setIsLoading(false), 180);
    }
  }, [selectedBranch, enabled]);

  useEffect(() => {
    if (!enabled) return;
    setIsLoading(true);
    setDbError(null);

    const unsubscribe = YbcRegistryRepo.subscribeSubDealers(
      selectedBranch,
      (rows) => {
        ybcDealerCache.set(selectedBranch, rows);
        setDealers(rows);
        window.setTimeout(() => setIsLoading(false), 180);
      },
      (err) => {
        setDbError(err.message || "Live subDealers sync failed");
        window.setTimeout(() => setIsLoading(false), 180);
      }
    );

    return () => unsubscribe();
  }, [selectedBranch, enabled]);

  const createDealer = async (
    input: SubDealerInput,
    existing?: SubDealerRecord | null
  ): Promise<SubDealerRecord | null> => {
    setIsSaving(true);
    try {
      const user = AuthService.getCurrentUser();
      const record = buildSubDealerRecord(input, user?.name || "Admin", existing);
      await YbcRegistryRepo.saveSubDealer(record);
      setDealers((prev) => {
        const filtered = prev.filter((d) => d.subDealerId !== record.subDealerId);
        return [...filtered, record].sort((a, b) =>
          (a.dealerName || "").localeCompare(b.dealerName || "")
        );
      });
      toast.success(
        `Saved ${record.dealerName} (${record.dealerCode}) under ${record.parentBranchName} in Firestore (${FIREBASE_DATABASE_ID}).`
      );
      return record;
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to save sub-dealer");
      return null;
    } finally {
      setIsSaving(false);
    }
  };

  const saveDealer = async (
    input: SubDealerInput,
    existing?: SubDealerRecord | null
  ): Promise<boolean> => {
    const saved = await createDealer(input, existing);
    return saved !== null;
  };

  const archiveDealer = async (dealer: SubDealerRecord): Promise<boolean> => {
    setIsSaving(true);
    try {
      await YbcRegistryRepo.archiveSubDealer(dealer.subDealerId);
      toast.success(`Archived ${dealer.dealerName} (${dealer.dealerCode}).`);
      return true;
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to archive sub-dealer");
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const seedDealers = async (): Promise<number> => {
    setIsSaving(true);
    try {
      const user = AuthService.getCurrentUser();
      const inserted = await YbcRegistryRepo.seedDefaultDealers(
        user?.name || "Admin"
      );
      if (inserted > 0) {
        toast.success(
          `Seeded ${inserted} Maruthi Motors YBC dealer(s) into Firestore (${FIREBASE_DATABASE_ID}).`
        );
      } else {
        toast.success("All default Maruthi Motors YBC dealers already exist in Firestore.");
      }
      return inserted;
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to seed YBC dealers");
      return 0;
    } finally {
      setIsSaving(false);
    }
  };

  return {
    dealers,
    databaseId: FIREBASE_DATABASE_ID,
    isLoading,
    isSaving,
    dbError,
    createDealer,
    saveDealer,
    archiveDealer,
    seedDealers,
    reload,
  };
}

