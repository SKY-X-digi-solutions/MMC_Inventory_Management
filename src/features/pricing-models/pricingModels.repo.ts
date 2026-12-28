import { Unsubscribe } from "firebase/firestore";
import { COLLECTIONS } from "@/core/db/collections";
import {
  BatchWriteOperation,
  FirestoreHelper,
} from "@/core/db/firestore.helper";
import { ModelCategory, PricingModelRecord } from "./pricingModels.schema";
import {
  buildDefaultYamahaPricingModels,
  calculatePricingBreakdown,
  safePricingModelId,
} from "./pricingModels.service";

function normalizeRemoteModel(raw: Record<string, unknown>): PricingModelRecord {
  const oem = Number(raw.oemPurchaseCost ?? raw.purchaseRate ?? 0) || 0;
  const exBase = Number(raw.exShowroomBase ?? raw.salesRate ?? oem) || 0;
  const gstRate = Number(raw.gstRate ?? 18) || 18;
  const rto = Number(raw.rtoRoadTax ?? 0) || 0;
  const ins = Number(raw.insurance1Plus5 ?? 0) || 0;
  const acc = Number(raw.mandatoryAccessories ?? 0) || 0;
  const misc = Number(raw.handlingAndMisc ?? 0) || 0;
  const optFit = Number(raw.optionalExtraFitting ?? 0) || 0;
  const optRsa = Number(raw.optionalRsaAndPp ?? 0) || 0;
  const wholesale = Number(raw.subDealerWholesaleRate ?? 0) || 0;
  const calc = calculatePricingBreakdown({
    exShowroomBase: exBase,
    gstRate,
    rtoRoadTax: rto,
    insurance1Plus5: ins,
    mandatoryAccessories: acc,
    handlingAndMisc: misc,
    optionalExtraFitting: optFit,
    optionalRsaAndPp: optRsa,
    subDealerWholesaleRate: wholesale,
  });

  const rawColors = Array.isArray(raw.colors) ? raw.colors : [];
  const colors = rawColors.length
    ? rawColors.map((c: Record<string, unknown>) => ({
        colorId: String(c.colorId || c.colorCode || "STD"),
        colorCode: String(c.colorCode || c.colorId || "STD"),
        colorName: String(c.colorName || "Standard"),
        hexCode: String(
          c.hexCode ||
            (typeof c.colorCode === "string" && c.colorCode.startsWith("#")
              ? c.colorCode
              : "#2563EB")
        ),
      }))
    : [{ colorId: "STD", colorCode: "STD", colorName: "Standard", hexCode: "#2563EB" }];

  const rawCat = String(raw.category || raw.vehicleType || "SPORTS").toUpperCase().replace(/\s+/g, " ").trim();
  const category: ModelCategory =
    rawCat === "SCOOTER"
      ? "SCOOTER"
      : rawCat === "FZ SERIES"
      ? "FZ SERIES"
      : rawCat.startsWith("RETRO")
      ? "RETRO -155"
      : rawCat.includes("SPORTS") && rawCat.includes("155")
      ? "SPORTS - 155 CC"
      : rawCat.includes("RACING") && rawCat.includes("150")
      ? "RACING - 150CC"
      : rawCat.includes("SPORTS") && rawCat.includes("SCOOTER")
      ? "SPORTS - SCOOTER"
      : rawCat.includes("ELECTRIC")
      ? "ELECTRIC SCOOTER"
      : rawCat.includes("RACING") && rawCat.includes("200")
      ? "RACING - 200 CC"
      : rawCat.includes("SCOOTER")
      ? "SCOOTER"
      : rawCat.includes("FZ")
      ? "FZ SERIES"
      : rawCat.includes("RACING")
      ? "RACING"
      : "SPORTS";

  const modelId = String(raw.modelId || raw.id || "MOD");
  return {
    id: String(raw.id || modelId),
    scopeId: String(raw.scopeId || "GLOBAL"),
    createdAt: String(raw.createdAt || new Date().toISOString()),
    updatedAt: String(raw.updatedAt || new Date().toISOString()),
    createdBy: String(raw.createdBy || "Admin"),
    isActive: raw.isActive !== false,
    modelId,
    modelCode: String(raw.modelCode || "STD"),
    specCode: String(raw.specCode || "STD"),
    modelName: String(raw.modelName || modelId),
    variantName: String(raw.variantName || ""),
    category,
    hsnCode: String(raw.hsnCode || "8711"),
    description: String(raw.description || ""),
    colors,
    cc: typeof raw.cc === "string" && raw.cc.trim() ? raw.cc.trim() : undefined,
    oemPurchaseCost: oem,
    exShowroomBase: exBase,
    gstRate,
    gstAmount: Number(raw.gstAmount ?? calc.gstAmount) || calc.gstAmount,
    exShowroomPrice: Number(raw.exShowroomPrice ?? calc.exShowroomPrice) || calc.exShowroomPrice,
    rtoRoadTax: rto,
    insurance1Plus5: ins,
    mandatoryAccessories: acc,
    handlingAndMisc: misc,
    totalOnRoadPrice: Number(raw.totalOnRoadPrice ?? calc.totalOnRoadPrice) || calc.totalOnRoadPrice,
    optionalExtraFitting: optFit,
    optionalRsaAndPp: optRsa,
    grandTotalWithOptionals:
      Number(raw.grandTotalWithOptionals ?? calc.grandTotalWithOptionals) ||
      calc.grandTotalWithOptionals,
    effectiveFrom:
      typeof raw.effectiveFrom === "string" && raw.effectiveFrom.trim()
        ? raw.effectiveFrom.trim()
        : undefined,
    ybcLtrt: raw.ybcLtrt !== undefined ? Number(raw.ybcLtrt) || 0 : undefined,
    subDealerWholesaleRate: wholesale,
    subDealerMargin: Number(raw.subDealerMargin ?? calc.subDealerMargin) || calc.subDealerMargin,
  };
}

function sortModels(list: PricingModelRecord[]): PricingModelRecord[] {
  return [...list].sort((a, b) => {
    const catCmp = (a.category || "").localeCompare(b.category || "");
    if (catCmp !== 0) return catCmp;
    return (a.modelName || "").localeCompare(b.modelName || "");
  });
}

export class PricingModelsRepo {
  public static async listModels(): Promise<PricingModelRecord[]> {
    const rows = await FirestoreHelper.list<Record<string, unknown>>(
      COLLECTIONS.PRICING_MODELS
    );
    return sortModels(rows.map(normalizeRemoteModel));
  }

  public static subscribeModels(
    onData: (models: PricingModelRecord[]) => void,
    onError?: (err: Error) => void
  ): Unsubscribe {
    return FirestoreHelper.subscribe<Record<string, unknown>>(
      COLLECTIONS.PRICING_MODELS,
      undefined,
      (rows) => onData(sortModels(rows.map(normalizeRemoteModel))),
      onError
    );
  }

  public static async saveModel(record: PricingModelRecord): Promise<void> {
    const docId = safePricingModelId(record.modelId || record.id);
    await FirestoreHelper.create(
      COLLECTIONS.PRICING_MODELS,
      docId,
      record as unknown as Record<string, unknown>
    );
  }

  public static async archiveModel(modelId: string): Promise<void> {
    const docId = safePricingModelId(modelId);
    await FirestoreHelper.softDelete(COLLECTIONS.PRICING_MODELS, docId);
  }

  /**
   * Seeds missing default Yamaha models into Firestore `pricingModels` without overwriting customized records.
   */
  public static async seedDefaultCatalog(createdBy: string): Promise<number> {
    const existing = await this.listModels();
    const existingIds = new Set(existing.map((m) => m.modelId));
    const defaults = buildDefaultYamahaPricingModels(createdBy);
    const toInsert = defaults.filter((m) => !existingIds.has(m.modelId));

    if (toInsert.length === 0) return 0;

    const ops: BatchWriteOperation[] = toInsert.map((m) => ({
      collectionName: COLLECTIONS.PRICING_MODELS,
      id: safePricingModelId(m.modelId),
      data: m as unknown as Record<string, unknown>,
    }));

    await FirestoreHelper.commitBatch(ops);
    return toInsert.length;
  }

  public static async upsertMany(models: PricingModelRecord[]): Promise<void> {
    if (models.length === 0) return;
    const ops: BatchWriteOperation[] = models.map((m) => ({
      collectionName: COLLECTIONS.PRICING_MODELS,
      id: safePricingModelId(m.modelId),
      data: m as unknown as Record<string, unknown>,
    }));
    await FirestoreHelper.commitBatch(ops);
  }
}

