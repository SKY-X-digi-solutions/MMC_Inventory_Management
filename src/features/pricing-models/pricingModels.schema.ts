import { CanonicalRecord } from "@/core/db/firestore.helper";

export type ModelCategory = "SCOOTER" | "FZ SERIES" | "SPORTS" | "RACING";

export interface PricingColorVariant {
  colorId: string;
  colorCode: string;
  colorName: string;
  hexCode: string;
}

/**
 * Unified Firestore `pricingModels/{modelId}` document aligned to DB Architecture v2.0.
 * Combines Model & Color Masters, Tax/On-Road Calculator, and YBC Sub-Dealer Wholesale Pricing.
 */
export interface PricingModelRecord extends CanonicalRecord {
  modelId: string;
  modelCode: string;
  specCode: string;
  modelName: string;
  variantName: string;
  category: ModelCategory;
  hsnCode: string;
  description: string;
  colors: PricingColorVariant[];

  // Pricing & On-Road Engine (INR)
  oemPurchaseCost: number;
  exShowroomBase: number;
  gstRate: number; // Percentage, e.g., 18 or 28
  gstAmount: number;
  exShowroomPrice: number;
  rtoRoadTax: number;
  insurance1Plus5: number;
  mandatoryAccessories: number;
  handlingAndMisc: number;
  totalOnRoadPrice: number;

  // YBC Sub-Dealer Wholesale Rate (used in Sprint 2 Transfers & Sprint 3 Ledger)
  subDealerWholesaleRate: number;
  subDealerMargin: number;
}

export interface PricingModelInput {
  modelId?: string;
  modelCode: string;
  specCode: string;
  modelName: string;
  variantName: string;
  category: ModelCategory;
  hsnCode: string;
  description?: string;
  colors: PricingColorVariant[];
  oemPurchaseCost: number;
  exShowroomBase: number;
  gstRate: number;
  rtoRoadTax: number;
  insurance1Plus5: number;
  mandatoryAccessories: number;
  handlingAndMisc?: number;
  subDealerWholesaleRate: number;
}

export interface ComputedPricingBreakdown {
  gstAmount: number;
  exShowroomPrice: number;
  totalOnRoadPrice: number;
  subDealerMargin: number;
}

