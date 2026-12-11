"use client";

import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { FIREBASE_DATABASE_ID } from "@/core/db/firebase-client";
import { AuthService } from "@/services/auth.service";
import { PricingModelsRepo } from "./pricingModels.repo";
import { PricingModelInput, PricingModelRecord } from "./pricingModels.schema";
import { buildPricingModelRecord } from "./pricingModels.service";

let pricingModelCache: PricingModelRecord[] | null = null;

export function usePricingModels(enabled: boolean = true) {
  const [models, setModels] = useState<PricingModelRecord[]>(
    () => pricingModelCache ?? []
  );
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!enabled) return;
    setIsLoading(true);
    setDbError(null);
    try {
      const list = await PricingModelsRepo.listModels();
      pricingModelCache = list;
      setModels(list);
    } catch (err: unknown) {
      setDbError(err instanceof Error ? err.message : "Failed to load pricing models");
    } finally {
      window.setTimeout(() => setIsLoading(false), 180);
    }
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;
    setIsLoading(true);
    setDbError(null);

    const unsubscribe = PricingModelsRepo.subscribeModels(
      (list) => {
        pricingModelCache = list;
        setModels(list);
        window.setTimeout(() => setIsLoading(false), 180);
      },
      (err) => {
        setDbError(err.message || "Live pricingModels sync failed");
        window.setTimeout(() => setIsLoading(false), 180);
      }
    );

    return () => unsubscribe();
  }, [enabled]);

  const saveModel = async (
    input: PricingModelInput,
    existingCreatedAt?: string
  ): Promise<boolean> => {
    setIsSaving(true);
    try {
      const user = AuthService.getCurrentUser();
      const record = buildPricingModelRecord(
        input,
        user?.name || "Admin",
        existingCreatedAt
      );
      await PricingModelsRepo.saveModel(record);
      toast.success(
        `Saved ${record.modelName} (${record.modelCode}/${record.specCode}) to Firestore (${FIREBASE_DATABASE_ID}).`
      );
      return true;
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to save model pricing");
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const archiveModel = async (model: PricingModelRecord): Promise<boolean> => {
    setIsSaving(true);
    try {
      await PricingModelsRepo.archiveModel(model.modelId);
      toast.success(`Archived ${model.modelName} (${model.modelCode}).`);
      return true;
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to archive model");
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const seedCatalog = async (): Promise<number> => {
    setIsSaving(true);
    try {
      const user = AuthService.getCurrentUser();
      const inserted = await PricingModelsRepo.seedDefaultCatalog(
        user?.name || "Admin"
      );
      if (inserted > 0) {
        toast.success(
          `Seeded ${inserted} Yamaha model(s) into Firestore (${FIREBASE_DATABASE_ID}).`
        );
      } else {
        toast.success("All default Yamaha models already exist in Firestore.");
      }
      return inserted;
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to seed Yamaha catalog");
      return 0;
    } finally {
      setIsSaving(false);
    }
  };

  return {
    models,
    databaseId: FIREBASE_DATABASE_ID,
    isLoading,
    isSaving,
    dbError,
    saveModel,
    archiveModel,
    seedCatalog,
    reload,
  };
}

