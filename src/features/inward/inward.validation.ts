import { APP_CONFIG } from "@/core/config";
import { CustomModelDraft, OTHER_MODEL_OPTION } from "./useVehicleModelSelection";

export type SingleInwardFieldKey =
  | "branchId"
  | "plantId"
  | "sourceSubDealerId"
  | "supplierInvoiceNo"
  | "invoiceDate"
  | "selectedModelId"
  | "specCode"
  | "colorId"
  | "grossAmount"
  | "gstPercent"
  | "cessAmount"
  | "customModelName"
  | "customModelCode"
  | "customColorName"
  | "chassisNumber"
  | "engineNumber"
  | "keyNumber"
  | "batteryNumber"
  | "invoiceDocumentUrl";

export type SingleInwardFieldErrors = Partial<Record<SingleInwardFieldKey, string>>;

export interface SingleInwardValidationValues {
  branchId: string;
  plantId: string;
  purchaseSource?: "OEM" | "YBC_BUYBACK";
  sourceSubDealerId?: string;
  supplierInvoiceNo: string;
  invoiceDate: string;
  selectedModelId: string;
  specCode: string;
  colorId: string;
  grossAmount: number;
  gstPercent: number;
  cessAmount: number;
  customDraft: CustomModelDraft;
  chassisNumber: string;
  engineNumber: string;
  keyNumber: string;
  batteryNumber: string;
  invoiceDocumentUrl: string;
  existingChassisSet?: Set<string>;
  existingEngineSet?: Set<string>;
}

/**
 * Validates every input field in Single-Unit Purchase & Receiving Entry.
 */
export function validateSingleInwardFields(
  values: SingleInwardValidationValues
): SingleInwardFieldErrors {
  const errors: SingleInwardFieldErrors = {};

  if (!values.branchId.trim()) {
    errors.branchId = "Select a destination branch.";
  }

  const isBuyback = values.purchaseSource === "YBC_BUYBACK";
  if (isBuyback) {
    if (!values.sourceSubDealerId?.trim()) {
      errors.sourceSubDealerId = "Select the YBC sub-dealer purchased from.";
    }
  } else if (APP_CONFIG.features.enableSupplierPlantSelector && !values.plantId.trim()) {
    errors.plantId = "Select dispatch plant (Surajpur, Chennai, or Tiruvannamalai).";
  }

  const inv = values.supplierInvoiceNo.trim();
  if (!inv) {
    errors.supplierInvoiceNo = isBuyback
      ? "Bill / Reference No is required."
      : "Yamaha Invoice No is required.";
  } else if (inv.length < 3) {
    errors.supplierInvoiceNo = "Invoice No must be at least 3 characters.";
  }

  const todayIso = new Date().toISOString().split("T")[0];
  if (!values.invoiceDate) {
    errors.invoiceDate = "Invoice Date is required.";
  } else if (!/^\d{4}-\d{2}-\d{2}$/.test(values.invoiceDate)) {
    errors.invoiceDate = "Enter a valid date (YYYY-MM-DD).";
  } else if (values.invoiceDate > todayIso) {
    errors.invoiceDate = "Invoice Date cannot be in the future.";
  }

  if (!values.selectedModelId) {
    errors.selectedModelId = "Select a Yamaha model.";
  }

  const isOther = values.selectedModelId === OTHER_MODEL_OPTION;
  if (isOther) {
    const mName = values.customDraft.modelName.trim();
    const mCode = values.customDraft.modelCode.trim();
    const cName = values.customDraft.colorName.trim();

    if (!mName) {
      errors.customModelName = "Enter the new model name.";
    } else if (mName.length < 2) {
      errors.customModelName = "Model name must be at least 2 characters.";
    }
    if (mCode && mCode.length < 2) {
      errors.customModelCode = "Model code must be at least 2 characters.";
    }
    if (!cName) {
      errors.customColorName = "Enter a color name.";
    }
  } else if (!values.colorId.trim()) {
    errors.colorId = "Select a color variant.";
  }

  const spec = values.specCode.trim();
  if (!spec) {
    errors.specCode = "Spec Code is required (e.g. STD).";
  } else if (spec.length < 2) {
    errors.specCode = "Spec Code must be at least 2 characters.";
  }

  if (!Number.isFinite(values.grossAmount) || values.grossAmount <= 0) {
    errors.grossAmount = "Enter Gross Price (> ₹0).";
  } else if (values.grossAmount > 2000000) {
    errors.grossAmount = "Gross Price looks too high.";
  }

  if (
    !Number.isFinite(values.gstPercent) ||
    values.gstPercent < 0 ||
    values.gstPercent > 100
  ) {
    errors.gstPercent = "GST % must be 0–100.";
  }

  if (!Number.isFinite(values.cessAmount) || values.cessAmount < 0) {
    errors.cessAmount = "CESS cannot be negative.";
  }

  const ch = values.chassisNumber.trim().toUpperCase();
  if (!ch) {
    errors.chassisNumber = "Chassis No. (VIN) is required.";
  } else if (!/^[A-Z0-9]+$/.test(ch)) {
    errors.chassisNumber = "Only letters and digits (A-Z, 0-9) allowed.";
  } else if (ch.length < 6 || ch.length > 17) {
    errors.chassisNumber = "Chassis No. must be 6–17 characters.";
  } else if (values.existingChassisSet?.has(ch)) {
    errors.chassisNumber = `Chassis ${ch} already exists in stock.`;
  }

  const eng = values.engineNumber.trim().toUpperCase();
  if (!eng) {
    errors.engineNumber = "Engine No. is required.";
  } else if (!/^[A-Z0-9]+$/.test(eng)) {
    errors.engineNumber = "Only letters and digits (A-Z, 0-9) allowed.";
  } else if (eng.length < 5 || eng.length > 20) {
    errors.engineNumber = "Engine No. must be 5–20 characters.";
  } else if (ch && eng === ch) {
    errors.engineNumber = "Engine No. cannot be same as Chassis No.";
  } else if (values.existingEngineSet?.has(eng)) {
    errors.engineNumber = `Engine ${eng} already exists in stock.`;
  }

  const keyNo = values.keyNumber.trim();
  if (keyNo && keyNo.length < 3) {
    errors.keyNumber = "Key No. must be at least 3 characters.";
  }

  const batNo = values.batteryNumber.trim();
  if (batNo && batNo.length < 4) {
    errors.batteryNumber = "Battery No. must be at least 4 characters.";
  }

  const docUrl = values.invoiceDocumentUrl.trim();
  if (docUrl) {
    if (docUrl.length < 3) {
      errors.invoiceDocumentUrl = "Enter a valid URL or reference (min 3 characters).";
    } else if (/^https?:\/\//i.test(docUrl)) {
      try {
        new URL(docUrl);
      } catch {
        errors.invoiceDocumentUrl = "Invalid URL format (e.g. https://...).";
      }
    }
  }

  return errors;
}
