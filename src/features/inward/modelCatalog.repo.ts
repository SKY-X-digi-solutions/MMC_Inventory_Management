import { COLLECTIONS } from "@/core/db/collections";
import { FirestoreHelper } from "@/core/db/firestore.helper";
import { InventoryService } from "@/services/inventory.service";
import { DEFAULT_VEHICLE_MODELS } from "@/services/modelCatalog.service";
import { VehicleModel } from "@/types/inventory";

/**
 * Firestore repository for Yamaha Vehicle Model Catalog (`tests` DB -> `pricingModels`).
 * Keeps local cache (`InventoryService.getModels()`) and Firestore in sync.
 */
export class ModelCatalogRepo {
  public static async listMergedModels(): Promise<VehicleModel[]> {
    const localModels = InventoryService.getModels();
    const mergedByKey = new Map<string, VehicleModel>();

    const normalizeKey = (m: VehicleModel) =>
      (m.modelName || m.modelId).trim().toLowerCase();

    localModels.forEach((m) => mergedByKey.set(normalizeKey(m), m));

    try {
      const remoteDocs = await FirestoreHelper.list<
        VehicleModel & Record<string, unknown>
      >(COLLECTIONS.PRICING_MODELS);

      remoteDocs.forEach((doc) => {
        if (!doc.modelName || !doc.modelId) return;
        const normalized: VehicleModel = {
          modelId: doc.modelId,
          modelName:
            doc.variantName && typeof doc.variantName === "string"
              ? `${doc.modelName} - ${doc.variantName}`
              : doc.modelName,
          modelCode: doc.modelCode || "STD",
          vehicleType: doc.vehicleType || (doc.category as string) || "MOTORCYCLE",
          description: doc.description,
          colors:
            Array.isArray(doc.colors) && doc.colors.length > 0
              ? doc.colors
              : [{ colorId: "STD", colorName: "Standard", colorCode: "#2563EB" }],
          purchaseRate: Number(doc.purchaseRate || doc.oemPurchaseCost || 0),
          salesRate: Number(doc.salesRate || doc.exShowroomPrice || 0),
          taxClassId: doc.taxClassId || "GST001",
          hsnCode: doc.hsnCode || "8711",
          serviceSchedule: doc.serviceSchedule,
          isActive: doc.isActive ?? true,
        };
        mergedByKey.set(normalizeKey(normalized), normalized);
      });

      const mergedList = Array.from(mergedByKey.values());
      InventoryService.setModels(mergedList, false);
      return mergedList;
    } catch (err) {
      console.error("[Firestore listMergedModels] Failed to fetch pricingModels:", err);
      return localModels.length ? localModels : DEFAULT_VEHICLE_MODELS;
    }
  }

  public static async saveModel(
    model: VehicleModel,
    createdBy: string = "Inventory Staff"
  ): Promise<{ ok: boolean; error?: string }> {
    InventoryService.addVehicleModel(model);

    try {
      await FirestoreHelper.create(COLLECTIONS.PRICING_MODELS, model.modelId, {
        ...model,
        id: model.modelId,
        scopeId: "ALL",
        createdBy,
        isActive: true,
      });
      return { ok: true };
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Failed to save model to Firestore";
      console.error("[Firestore saveModel] Failed writing pricingModels:", err);
      return { ok: false, error: message };
    }
  }
}
