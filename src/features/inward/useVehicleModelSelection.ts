"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { ColorVariant, VehicleModel } from "@/types/inventory";
import { FIREBASE_DATABASE_ID } from "@/core/db/firebase-client";
import { AuthService } from "@/services/auth.service";
import { InventoryService } from "@/services/inventory.service";
import { DEFAULT_VEHICLE_MODELS } from "@/services/modelCatalog.service";
import { ModelCatalogRepo } from "./modelCatalog.repo";

export const OTHER_MODEL_OPTION = "__OTHER__";

export interface CustomModelDraft {
  modelName: string;
  modelCode: string;
  colorName: string;
  vehicleType: string;
}

const EMPTY_DRAFT: CustomModelDraft = {
  modelName: "",
  modelCode: "",
  colorName: "Standard",
  vehicleType: "MOTORCYCLE",
};

/**
 * Shared hook managing Yamaha model selection from Firestore `pricingModels`
 * + local cache, including inline "+ Other (Add New Model)" persistence.
 */
export function useVehicleModelSelection() {
  const [models, setModels] = useState<VehicleModel[]>(DEFAULT_VEHICLE_MODELS);
  const [selectedModelId, setSelectedModelId] = useState<string>(
    DEFAULT_VEHICLE_MODELS[0].modelId
  );
  const previousModelIdRef = useRef<string>(DEFAULT_VEHICLE_MODELS[0].modelId);

  const [specCode, setSpecCode] = useState("STD");
  const [colorId, setColorId] = useState(
    DEFAULT_VEHICLE_MODELS[0].colors[0]?.colorId || ""
  );
  const [grossAmount, setGrossAmount] = useState(
    DEFAULT_VEHICLE_MODELS[0].purchaseRate || 65590
  );
  const [gstPercent, setGstPercent] = useState(18);
  const [cessAmount, setCessAmount] = useState(0);
  const [customDraft, setCustomDraft] = useState<CustomModelDraft>(EMPTY_DRAFT);
  const [isSavingCustomModel, setIsSavingCustomModel] = useState(false);

  const syncLocalModels = useCallback(() => {
    setModels(InventoryService.getModels());
  }, []);

  useEffect(() => {
    syncLocalModels();
    ModelCatalogRepo.listMergedModels().then((merged) => {
      setModels(merged);
    });
    window.addEventListener("mmc-models-updated", syncLocalModels);
    return () => window.removeEventListener("mmc-models-updated", syncLocalModels);
  }, [syncLocalModels]);

  const isOtherSelected = selectedModelId === OTHER_MODEL_OPTION;
  const activeModel =
    (!isOtherSelected && models.find((m) => m.modelId === selectedModelId)) ||
    models[0] ||
    DEFAULT_VEHICLE_MODELS[0];

  const activeColor =
    activeModel.colors.find((c) => c.colorId === colorId) ||
    activeModel.colors[0];

  const handleModelChange = useCallback(
    (
      modelId: string,
      defaultColorId: string,
      defaultGross: number,
      typedQuery?: string
    ) => {
      if (modelId === OTHER_MODEL_OPTION) {
        if (selectedModelId !== OTHER_MODEL_OPTION) {
          previousModelIdRef.current = selectedModelId;
        }
        if (typedQuery && typedQuery.trim()) {
          setCustomDraft((prev) => ({
            ...prev,
            modelName: typedQuery.trim(),
          }));
        }
        setSelectedModelId(OTHER_MODEL_OPTION);
        return;
      }

      previousModelIdRef.current = modelId;
      setSelectedModelId(modelId);
      setColorId(defaultColorId);
      setGrossAmount(defaultGross);
    },
    [selectedModelId]
  );

  const handleCancelCustomModel = useCallback(() => {
    const fallback =
      models.find((m) => m.modelId === previousModelIdRef.current) || models[0];
    if (fallback) {
      setSelectedModelId(fallback.modelId);
      setColorId(fallback.colors[0]?.colorId || "");
      setGrossAmount(fallback.purchaseRate || 0);
    }
    setCustomDraft(EMPTY_DRAFT);
  }, [models]);

  const handleSaveCustomModel = useCallback(async (): Promise<{
    model: VehicleModel;
    color: ColorVariant;
  } | null> => {
    if (isSavingCustomModel) return null;

    const name = customDraft.modelName.trim();
    if (!name) {
      toast.error("Please enter the new Yamaha Model Name.");
      return null;
    }

    const currentModels = InventoryService.getModels();
    const existing = currentModels.find(
      (m) => m.modelName.trim().toLowerCase() === name.toLowerCase()
    );
    if (existing) {
      setModels(currentModels);
      setSelectedModelId(existing.modelId);
      previousModelIdRef.current = existing.modelId;
      const matchedColor = existing.colors[0] || {
        colorId: "STD",
        colorName: "Standard",
        colorCode: "#2563EB",
      };
      setColorId(matchedColor.colorId);
      setGrossAmount(grossAmount > 0 ? grossAmount : existing.purchaseRate);
      setCustomDraft(EMPTY_DRAFT);
      toast.success(`Selected existing model "${existing.modelName}".`);
      return { model: existing, color: matchedColor };
    }

    setIsSavingCustomModel(true);
    try {
      const rawCode = customDraft.modelCode.trim().toUpperCase();
      const derivedCode =
        rawCode ||
        name
          .replace(/[^A-Za-z0-9]/g, "")
          .toUpperCase()
          .slice(0, 6) ||
        `YM${Date.now().toString().slice(-3)}`;

      const colorLabel = customDraft.colorName.trim() || "Standard";
      const uid = Date.now().toString().slice(-5);
      const newColor: ColorVariant = {
        colorId: `CLR-${uid}`,
        colorName: colorLabel,
        colorCode: "#2563EB",
      };

      const purchase = grossAmount > 0 ? grossAmount : 75000;
      const newModel: VehicleModel = {
        modelId: `MOD-${uid}`,
        modelName: name,
        modelCode: derivedCode,
        vehicleType: customDraft.vehicleType || "MOTORCYCLE",
        purchaseRate: purchase,
        salesRate: Math.round(purchase * 1.25),
        taxClassId: "GST001",
        hsnCode: "8711",
        colors: [newColor],
        isActive: true,
        serviceSchedule: [
          { serviceNumber: 1, afterDays: 30, afterKm: 1000 },
          { serviceNumber: 2, afterDays: 90, afterKm: 4000 },
        ],
      };

      const createdBy = AuthService.getCurrentUser()?.name || "Inventory Staff";
      const remoteResult = await ModelCatalogRepo.saveModel(newModel, createdBy);

      const updatedModels = InventoryService.getModels();
      setModels(updatedModels);
      setSelectedModelId(newModel.modelId);
      previousModelIdRef.current = newModel.modelId;
      setColorId(newColor.colorId);
      setGrossAmount(purchase);
      setCustomDraft(EMPTY_DRAFT);

      if (remoteResult.ok) {
        toast.success(
          `Model "${newModel.modelName}" saved to Firebase (${FIREBASE_DATABASE_ID}/pricingModels) & dropdown!`
        );
      } else {
        toast.error(
          `Saved locally, but Firebase ${FIREBASE_DATABASE_ID}/pricingModels failed: ${remoteResult.error || "Unknown error"}`
        );
      }

      return { model: newModel, color: newColor };
    } finally {
      setIsSavingCustomModel(false);
    }
  }, [customDraft, grossAmount, isSavingCustomModel]);

  const resolveModelForSubmit = useCallback(async (): Promise<{
    model: VehicleModel;
    color?: ColorVariant;
  } | null> => {
    if (isOtherSelected) {
      return await handleSaveCustomModel();
    }
    return { model: activeModel, color: activeColor };
  }, [isOtherSelected, handleSaveCustomModel, activeModel, activeColor]);

  return {
    models,
    selectedModelId,
    isOtherSelected,
    activeModel,
    activeColor,
    specCode,
    setSpecCode,
    colorId,
    setColorId,
    grossAmount,
    setGrossAmount,
    gstPercent,
    setGstPercent,
    cessAmount,
    setCessAmount,
    customDraft,
    setCustomDraft,
    isSavingCustomModel,
    handleModelChange,
    handleSaveCustomModel,
    handleCancelCustomModel,
    resolveModelForSubmit,
  };
}
