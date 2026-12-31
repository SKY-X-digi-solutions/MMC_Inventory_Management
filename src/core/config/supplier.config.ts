export type SupplierPlantLocation =
  | "Surajpur"
  | "Chennai"
  | "Tiruvannamalai"
  | (string & {});

export interface SupplierPlantOption {
  id: string;
  label: string;
  supplierId: string;
  supplierName: string;
  plantLocation: SupplierPlantLocation;
  defaultPartyCode: string;
  taxMode: "IGST" | "CGST_SGST";
  sourceGroup?: "OEM" | "BRANCH" | "SUB_DEALER";
}

export const MAIN_OEM_NAME = "India Yamaha Motors";

export const SUPPLIER_PLANTS: SupplierPlantOption[] = [
  // Official OEM Plants & Main Branches
  {
    id: "YAMAHA_SURAJPUR",
    label: "Surajpur, UP (India Yamaha)",
    supplierId: "SUP001",
    supplierName: "M/S India Yamaha Motor P Ltd, Surajpur, UP",
    plantLocation: "Surajpur",
    defaultPartyCode: "5288620",
    taxMode: "IGST",
    sourceGroup: "OEM",
  },
  {
    id: "YAMAHA_CHENNAI",
    label: "Chennai, TN (India Yamaha)",
    supplierId: "SUP001",
    supplierName: "M/S India Yamaha Motor P Ltd, Chennai, TN",
    plantLocation: "Chennai",
    defaultPartyCode: "",
    taxMode: "CGST_SGST",
    sourceGroup: "OEM",
  },
  {
    id: "YAMAHA_TIRUVANNAMALAI",
    label: "Tiruvannamalai, TN (Branch HQ)",
    supplierId: "SUP001",
    supplierName: "Maruthi Motors, Tiruvannamalai, TN",
    plantLocation: "Tiruvannamalai",
    defaultPartyCode: "TVM",
    taxMode: "CGST_SGST",
    sourceGroup: "BRANCH",
  },

  // 22 Dealership Branches & YBC Sub-Dealers (purchasing sources)
  {
    id: "MMC_TIRUPATTUR",
    label: "Tirupattur Main Showroom (HQ)",
    supplierId: "mmc-tirupattur",
    supplierName: "Tirupattur Main Showroom (HQ)",
    plantLocation: "Tirupattur",
    defaultPartyCode: "TPT",
    taxMode: "CGST_SGST",
    sourceGroup: "BRANCH",
  },
  {
    id: "MMC_VANIYAMBADI",
    label: "Vaniyambadi Branch Showroom",
    supplierId: "mmc-vaniyambadi",
    supplierName: "Vaniyambadi Branch Showroom",
    plantLocation: "Vaniyambadi",
    defaultPartyCode: "VNB",
    taxMode: "CGST_SGST",
    sourceGroup: "BRANCH",
  },
  {
    id: "MMC_KANDHILI",
    label: "Kandhili Sub-Dealer",
    supplierId: "mmc-kandhili",
    supplierName: "Kandhili Sub-Dealer",
    plantLocation: "Kandhili Sub-Dealer",
    defaultPartyCode: "KND",
    taxMode: "CGST_SGST",
    sourceGroup: "SUB_DEALER",
  },
  {
    id: "MMC_AMBUR",
    label: "Muthu Auto Agency - Ambur",
    supplierId: "mmc-ambur",
    supplierName: "Muthu Auto Agency - Ambur",
    plantLocation: "Muthu Auto Agency - Ambur",
    defaultPartyCode: "AMBUR",
    taxMode: "CGST_SGST",
    sourceGroup: "SUB_DEALER",
  },
  {
    id: "MMC_NATRAMPALLI",
    label: "SVM Motors - Natrampalli",
    supplierId: "mmc-natrampalli",
    supplierName: "SVM Motors - Natrampalli",
    plantLocation: "SVM Motors - Natrampalli",
    defaultPartyCode: "SVM-NTP",
    taxMode: "CGST_SGST",
    sourceGroup: "SUB_DEALER",
  },
  {
    id: "MMC_KUPPAM",
    label: "Kuppam Two Wheeler Agency",
    supplierId: "mmc-kuppam",
    supplierName: "Kuppam Two Wheeler Agency",
    plantLocation: "Kuppam Two Wheeler Agency",
    defaultPartyCode: "KUPPAM",
    taxMode: "CGST_SGST",
    sourceGroup: "SUB_DEALER",
  },
  {
    id: "MMC_VEDHA_VELLORE",
    label: "Vedha Motors - Vellore",
    supplierId: "mmc-vedha-vellore",
    supplierName: "Vedha Motors - Vellore",
    plantLocation: "Vedha Motors - Vellore",
    defaultPartyCode: "VELLORE",
    taxMode: "CGST_SGST",
    sourceGroup: "SUB_DEALER",
  },
  {
    id: "MMC_ARAKKONAM",
    label: "Arakkonam Yamaha Center",
    supplierId: "mmc-arakkonam",
    supplierName: "Arakkonam Yamaha Center",
    plantLocation: "Arakkonam Yamaha Center",
    defaultPartyCode: "ARAKK",
    taxMode: "CGST_SGST",
    sourceGroup: "SUB_DEALER",
  },
  {
    id: "MMC_SRI_MUTHU_KRISHNAGIRI",
    label: "Sri Muthu Auto Agency - Krishnagiri",
    supplierId: "mmc-sri-muthu-krishnagiri",
    supplierName: "Sri Muthu Auto Agency - Krishnagiri",
    plantLocation: "Sri Muthu Auto Agency - Krishnagiri",
    defaultPartyCode: "KRIS",
    taxMode: "CGST_SGST",
    sourceGroup: "SUB_DEALER",
  },
  {
    id: "MMC_PS_HOSUR",
    label: "P.S. Motors - Hosur",
    supplierId: "mmc-ps-hosur",
    supplierName: "P.S. Motors - Hosur",
    plantLocation: "P.S. Motors - Hosur",
    defaultPartyCode: "PS-HOSUR",
    taxMode: "CGST_SGST",
    sourceGroup: "SUB_DEALER",
  },
  {
    id: "MMC_SRI_MUTHU_DHARMAPURI",
    label: "Sri Muthu Auto Agencies - Dharmapuri",
    supplierId: "mmc-sri-muthu-dharmapuri",
    supplierName: "Sri Muthu Auto Agencies - Dharmapuri",
    plantLocation: "Sri Muthu Auto Agencies - Dharmapuri",
    defaultPartyCode: "DHARMAPURI",
    taxMode: "CGST_SGST",
    sourceGroup: "SUB_DEALER",
  },
  {
    id: "MMC_CSK_TIRUPATTUR",
    label: "CSK Motors - Tirupattur",
    supplierId: "mmc-csk-tirupattur",
    supplierName: "CSK Motors - Tirupattur",
    plantLocation: "CSK Motors - Tirupattur",
    defaultPartyCode: "CSK MOTORS",
    taxMode: "CGST_SGST",
    sourceGroup: "SUB_DEALER",
  },
  {
    id: "MMC_MAHAVEER_TVM",
    label: "Mahaveer Motors - Tiruvannamalai",
    supplierId: "mmc-mahaveer-tiruvannamalai",
    supplierName: "Mahaveer Motors - Tiruvannamalai",
    plantLocation: "Mahaveer Motors - Tiruvannamalai",
    defaultPartyCode: "MAHAVEER",
    taxMode: "CGST_SGST",
    sourceGroup: "SUB_DEALER",
  },
  {
    id: "MMC_GUDIYATHAM",
    label: "Gudiyatham Bike Agency",
    supplierId: "mmc-gudiyatham",
    supplierName: "Gudiyatham Bike Agency",
    plantLocation: "Gudiyatham Bike Agency",
    defaultPartyCode: "GUD",
    taxMode: "CGST_SGST",
    sourceGroup: "SUB_DEALER",
  },
  {
    id: "MMC_PENNAGARAM",
    label: "Pennagaram Auto Agency",
    supplierId: "mmc-pennagaram",
    supplierName: "Pennagaram Auto Agency",
    plantLocation: "Pennagaram Auto Agency",
    defaultPartyCode: "PENN",
    taxMode: "CGST_SGST",
    sourceGroup: "SUB_DEALER",
  },
  {
    id: "MMC_POCHAMPALLI",
    label: "Pochampalli Two Wheelers",
    supplierId: "mmc-pochampalli",
    supplierName: "Pochampalli Two Wheelers",
    plantLocation: "Pochampalli Two Wheelers",
    defaultPartyCode: "POCH",
    taxMode: "CGST_SGST",
    sourceGroup: "SUB_DEALER",
  },
  {
    id: "MMC_KAVERIPATTINAM",
    label: "Kaveripattinam Motors",
    supplierId: "mmc-kaveripattinam",
    supplierName: "Kaveripattinam Motors",
    plantLocation: "Kaveripattinam Motors",
    defaultPartyCode: "KVP",
    taxMode: "CGST_SGST",
    sourceGroup: "SUB_DEALER",
  },
  {
    id: "MMC_GOKUL_ALANGAYAM",
    label: "Gokul Motors - Alangayam",
    supplierId: "mmc-gokul-alangayam",
    supplierName: "Gokul Motors - Alangayam",
    plantLocation: "Gokul Motors - Alangayam",
    defaultPartyCode: "ALANG",
    taxMode: "CGST_SGST",
    sourceGroup: "SUB_DEALER",
  },
  {
    id: "MMC_VISHAL_WALAJA",
    label: "Vishal Auto Agency - Walaja",
    supplierId: "mmc-vishal-walaja",
    supplierName: "Vishal Auto Agency - Walaja",
    plantLocation: "Vishal Auto Agency - Walaja",
    defaultPartyCode: "WALAJA",
    taxMode: "CGST_SGST",
    sourceGroup: "SUB_DEALER",
  },
  {
    id: "MMC_GURU_POCHAMPALLI",
    label: "Guru Motors - Pochampalli",
    supplierId: "mmc-guru-pochampalli",
    supplierName: "Guru Motors - Pochampalli",
    plantLocation: "Guru Motors - Pochampalli",
    defaultPartyCode: "GURU-POCH",
    taxMode: "CGST_SGST",
    sourceGroup: "SUB_DEALER",
  },
  {
    id: "MMC_GURU_BARGUR",
    label: "Guru Motors - Bargur",
    supplierId: "mmc-guru-bargur",
    supplierName: "Guru Motors - Bargur",
    plantLocation: "Guru Motors - Bargur",
    defaultPartyCode: "GURU-BARGUR",
    taxMode: "CGST_SGST",
    sourceGroup: "SUB_DEALER",
  },
  {
    id: "MMC_KARIMANGALAM",
    label: "Karimangalam Auto Agency",
    supplierId: "mmc-karimangalam",
    supplierName: "Karimangalam Auto Agency",
    plantLocation: "Karimangalam Auto Agency",
    defaultPartyCode: "KARIMANGALAM",
    taxMode: "CGST_SGST",
    sourceGroup: "SUB_DEALER",
  },
];

/**
 * Auto-detects Yamaha plant or sub-dealer purchasing source from party name or party code.
 */
export function detectSupplierPlantId(
  partyName?: string,
  partyCode?: string
): string {
  const nameLower = (partyName || "").toLowerCase();
  const codeTrim = (partyCode || "").trim().toLowerCase();

  // Check exact match against the 22 sub-dealers / branches first
  if (nameLower || codeTrim) {
    const matched = SUPPLIER_PLANTS.find((p) => {
      if (p.sourceGroup === "OEM") return false;
      if (codeTrim && p.defaultPartyCode && p.defaultPartyCode.toLowerCase() === codeTrim) {
        return true;
      }
      return nameLower && nameLower.includes(p.plantLocation.toLowerCase());
    });
    if (matched) return matched.id;
  }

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
  if (!plantId) return SUPPLIER_PLANTS[0];
  const lower = plantId.toLowerCase();
  const exact = SUPPLIER_PLANTS.find(
    (p) =>
      p.id.toLowerCase() === lower ||
      p.supplierId.toLowerCase() === lower ||
      p.plantLocation.toLowerCase() === lower
  );
  if (exact) return exact;

  // Fallback for dynamically added sub-dealers (e.g. `SD-NEWDEALER`, `mmc-new-dealer`, `EXT-...`)
  if (plantId.startsWith("SD-") || plantId.startsWith("mmc-") || plantId.startsWith("EXT-")) {
    const pretty = plantId
      .replace(/^(SD-|mmc-|EXT-)/, "")
      .replace(/[_-]+/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase())
      .trim();
    return {
      id: plantId,
      label: pretty || plantId,
      supplierId: plantId,
      supplierName: pretty || plantId,
      plantLocation: pretty || plantId,
      defaultPartyCode: (pretty || plantId).slice(0, 10).toUpperCase(),
      taxMode: "CGST_SGST",
      sourceGroup: "SUB_DEALER",
    };
  }
  return SUPPLIER_PLANTS[0];
}
