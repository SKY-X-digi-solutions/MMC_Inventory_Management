export type SupplierPlantLocation = "Surajpur" | "Chennai" | "Tiruvannamalai";

export interface SupplierPlantOption {
  id: string;
  label: string;
  supplierId: string;
  supplierName: string;
  plantLocation: SupplierPlantLocation;
  defaultPartyCode: string;
  taxMode: "IGST" | "CGST_SGST";
}

export const MAIN_OEM_NAME = "India Yamaha Motors";

export const SUPPLIER_PLANTS: SupplierPlantOption[] = [
  {
    id: "YAMAHA_SURAJPUR",
    label: "Surajpur, UP",
    supplierId: "SUP001",
    supplierName: "M/S India Yamaha Motor P Ltd, Surajpur, UP",
    plantLocation: "Surajpur",
    defaultPartyCode: "5288620",
    taxMode: "IGST",
  },
  {
    id: "YAMAHA_CHENNAI",
    label: "Chennai, TN",
    supplierId: "SUP001",
    supplierName: "M/S India Yamaha Motor P Ltd, Chennai, TN",
    plantLocation: "Chennai",
    defaultPartyCode: "",
    taxMode: "CGST_SGST",
  },
  {
    id: "YAMAHA_TIRUVANNAMALAI",
    label: "Tiruvannamalai, TN",
    supplierId: "SUP001",
    supplierName: "Maruthi Motors, Tiruvannamalai, TN",
    plantLocation: "Tiruvannamalai",
    defaultPartyCode: "",
    taxMode: "CGST_SGST",
  },
];

/**
 * Auto-detects Yamaha plant source from party name or party code in an imported sheet.
 */
export function detectSupplierPlantId(
  partyName?: string,
  partyCode?: string
): string {
  const nameLower = (partyName || "").toLowerCase();
  const codeTrim = (partyCode || "").trim();

  if (
    nameLower.includes("tiruvannamalai") ||
    nameLower.includes("thiruvannamalai") ||
    nameLower.includes("tvm")
  ) {
    return "YAMAHA_TIRUVANNAMALAI";
  }

  if (
    nameLower.includes("chennai") ||
    nameLower.includes("vallam") ||
    nameLower.includes("oragadam") ||
    nameLower.includes("kanchipuram") ||
    nameLower.includes(", tn")
  ) {
    return "YAMAHA_CHENNAI";
  }

  if (
    nameLower.includes("surajpur") ||
    nameLower.includes("soorajpur") ||
    nameLower.includes("noida") ||
    nameLower.includes(", up") ||
    codeTrim === "5288620"
  ) {
    return "YAMAHA_SURAJPUR";
  }

  return "YAMAHA_SURAJPUR";
}

export function getSupplierPlantById(plantId?: string): SupplierPlantOption {
  return (
    SUPPLIER_PLANTS.find((p) => p.id === plantId) || SUPPLIER_PLANTS[0]
  );
}

