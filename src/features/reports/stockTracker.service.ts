import { BranchConfigItem, getLocalDealershipBranches } from "@/core/config";
import type { SubDealerRecord } from "@/features/ybc-registry";
import { VehicleRecord } from "@/types/inventory";
import { ReportFilterState } from "./reports.schema";
import { matchesModelFilter } from "./reports.service";

export interface TrackerCatalogModelDef {
  modelName: string;
  colors: string[];
  codePrefixes: string[];
  nameKeywords: string[];
}

/**
 * Canonical Yamaha Model + Colour master derived from "VEHICLE STOCK DAILY TRACKER.xlsx".
 * Preserves the client's exact sheet order across both UI matrices and Excel exports.
 */
export const TRACKER_MODEL_CATALOG: TrackerCatalogModelDef[] = [
  {
    modelName: "R15M",
    colors: ["Icon Performance", "Metallic Grey", "Black", "Silver"],
    codePrefixes: ["BPDT", "DM49", "DM4B"],
    nameKeywords: ["R15M", "R15 M"],
  },
  {
    modelName: "R15 V4",
    colors: [
      "Dark Knight",
      "Intensity White",
      "Metallic Grey",
      "Metallic Red",
      "Racing Blue",
      "Vivid Magenta Metallic",
    ],
    codePrefixes: ["DM45", "DM46", "DM4A"],
    nameKeywords: ["R15 V4", "R15 V4.0", "YZF R15"],
  },
  {
    modelName: "R15S",
    colors: ["Matte Black", "Racing Blue"],
    codePrefixes: ["B0T5"],
    nameKeywords: ["R15S", "R15 S"],
  },
  {
    modelName: "MT-15 Version 2.0",
    colors: [
      "Black Orange",
      "Cyan Blue",
      "Ice Fluo Vermillion",
      "Ice Storm",
      "Metallic Black",
      "Metallic Silver Cyan",
      "MotoGP Edition",
      "Vivid Violet Metallic",
      "White",
      "White Blue",
    ],
    codePrefixes: ["BXUC", "BXUD"],
    nameKeywords: ["MT-15", "MT 15", "MT15"],
  },
  {
    modelName: "XSR 155",
    colors: [
      "Black",
      "Greyish Green Metallic",
      "Metallic Blue",
      "Metallic Grey",
      "Vivid Red",
    ],
    codePrefixes: ["DD41", "DD42"],
    nameKeywords: ["XSR 155", "XSR155", "XSR"],
  },
  {
    modelName: "FZ-S FI Hybrid",
    colors: ["Cyan Metallic Grey", "Ice Storm", "Matte Black", "Racing Blue"],
    codePrefixes: [],
    nameKeywords: ["FZ-S FI HYBRID", "FZS FI HYBRID", "FZ S FI HYBRID"],
  },
  {
    modelName: "FZ-S FI",
    colors: ["Matte Black", "Metallic Grey", "Racing Blue"],
    codePrefixes: [],
    nameKeywords: ["FZ-S FI"],
  },
  {
    modelName: "FZ-S FI V4",
    colors: [
      "Green",
      "Matte Black",
      "Metallic Black",
      "Metallic Grey",
      "Racing Blue",
      "White",
    ],
    codePrefixes: ["BJEB", "BXP1", "BXP2", "BXP3"],
    nameKeywords: ["FZ-S FI V4", "FZS V4", "FZ S V5 STD", "FZS V5 STD"],
  },
  {
    modelName: "FZ-S FI V4 DLX",
    colors: [
      "Cyber Green",
      "Ice Fluo Vermillion",
      "Majesty Red",
      "Matte Black",
      "Metallic Grey",
      "Racing Blue",
      "White Blue",
    ],
    codePrefixes: ["BST1", "BST3"],
    nameKeywords: ["V4 DLX", "V5 DLX", "FZS DLX", "FZ-S DLX"],
  },
  {
    modelName: "FZ-X",
    colors: ["Matte Black", "Matte Copper", "Metallic Blue"],
    codePrefixes: ["D531"],
    nameKeywords: ["FZ-X", "FZX"],
  },
  {
    modelName: "FZ-Rave",
    colors: ["Matte Black", "Matte Titan", "Metallic Grey"],
    codePrefixes: ["D705"],
    nameKeywords: ["FZ-RAVE", "FZ RAVE"],
  },
  {
    modelName: "RayZR 125 FI Hybrid",
    colors: ["Cyan Blue", "Dark Matte Blue", "Ice Fluo Vermillion", "Metallic Black"],
    codePrefixes: ["BKXD", "BKXE", "BKXN", "BKXP"],
    nameKeywords: ["RAYZR 125", "RAY ZR 125", "CYGNUS RAY ZR", "RAY ZR DISC", "RAY ZR DRUM"],
  },
  {
    modelName: "RayZR Street Rally 125 FI Hybrid",
    colors: ["Light Grey Vermillion", "Matte Black", "Matte Titan", "White"],
    codePrefixes: ["BKXM", "BKXR"],
    nameKeywords: ["STREET RALLY", "RAY ZR SR", "RAY ZR STREET", "RAYZR STREET"],
  },
  {
    modelName: "Fascino 125 FI",
    colors: [
      "Cool Blue Metallic",
      "Dark Matte Blue",
      "Matte Black",
      "Metallic Black",
      "Metallic Light Green",
      "White",
      "Yellow Cocktail",
    ],
    codePrefixes: ["BGP8", "BGPK", "DG56", "DG57", "DG58", "DG59"],
    nameKeywords: ["FASCINO 125 FI", "FASCINO DRUM", "FASCINO DISC", "FASCINO"],
  },
  {
    modelName: "Fascino 125 Special",
    colors: ["Matte Black SPL", "Metallic Orangish Grey SPL"],
    codePrefixes: [],
    nameKeywords: ["FASCINO 125 SPECIAL", "FASCINO SPECIAL"],
  },
  {
    modelName: "Aerox 155",
    colors: ["Ice Fluo Vermillion", "Metallic Black", "Racing Blue", "White"],
    codePrefixes: ["BLV7", "BLV8"],
    nameKeywords: ["AEROX 155", "AEROX"],
  },
  {
    modelName: "Aerox 155 Version S",
    colors: ["Ice Fluo Vermillion", "Metallic Black", "Racing Blue"],
    codePrefixes: [],
    nameKeywords: ["AEROX 155 VERSION S", "AEROX VERSION S"],
  },
  {
    modelName: "R2 Standard",
    colors: ["Metallic Black", "Metallic Grey"],
    codePrefixes: ["BTA1"],
    nameKeywords: ["R2 STANDARD"],
  },
  {
    modelName: "R2 Quick Shift",
    colors: ["Blue", "White Blue"],
    codePrefixes: ["BTA2"],
    nameKeywords: ["R2 QUICK SHIFT"],
  },
  {
    modelName: "FZ-X Hybrid",
    colors: ["Matte Titan"],
    codePrefixes: ["D521"],
    nameKeywords: ["FZ X HYBRID", "FZ-X HYBRID"],
  },
  {
    modelName: "FZ-FI",
    colors: ["Matte Black", "Cyan Blue"],
    codePrefixes: ["D704", "D734"],
    nameKeywords: ["FZ FI 16", "FZ-FI", "FZ FI"],
  },
  {
    modelName: "R2M",
    colors: ["Silver"],
    codePrefixes: ["D921"],
    nameKeywords: ["R2M", "R2 M"],
  },
];

const INACTIVE_STOCK_STATUSES = new Set(["SOLD", "DELIVERED"]);

function stripParenSuffix(text: string): string {
  return text.replace(/\s*\([^)]*\)\s*$/g, "").trim();
}

function toTitleCase(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\b([a-z])/g, (_, ch: string) => ch.toUpperCase());
}

export function resolveMasterModelName(modelCode?: string, modelName?: string): string {
  const codeUpper = (modelCode || "").trim().toUpperCase();
  const prefix4 = codeUpper.slice(0, 4);
  const nameUpper = (modelName || "").trim().toUpperCase();

  if (prefix4) {
    const byCode = TRACKER_MODEL_CATALOG.find((m) =>
      m.codePrefixes.some((p) => prefix4 === p || codeUpper.startsWith(p))
    );
    if (byCode) return byCode.modelName;
  }

  // More specific model families before broader ones (e.g. DLX before V4, Street Rally before RayZR)
  const specificityOrder = [
    "Aerox 155 Version S",
    "Aerox 155",
    "Fascino 125 Special",
    "Fascino 125 FI",
    "RayZR Street Rally 125 FI Hybrid",
    "RayZR 125 FI Hybrid",
    "FZ-S FI V4 DLX",
    "FZ-S FI Hybrid",
    "FZ-S FI V4",
    "FZ-S FI",
    "FZ-X Hybrid",
    "FZ-X",
    "FZ-Rave",
    "FZ-FI",
    "R15M",
    "R15S",
    "R15 V4",
    "MT-15 Version 2.0",
    "XSR 155",
    "R2 Quick Shift",
    "R2 Standard",
    "R2M",
  ];

  for (const targetName of specificityOrder) {
    const def = TRACKER_MODEL_CATALOG.find((m) => m.modelName === targetName);
    if (def && def.nameKeywords.some((kw) => nameUpper.includes(kw))) {
      return def.modelName;
    }
  }

  const clean = stripParenSuffix((modelName || "").replace(/^YAMAHA\s*[-–]?\s*/i, "").trim());
  return clean || codeUpper || "Yamaha Motorcycle";
}

export function resolveMasterColorName(
  masterModel: string,
  modelCode?: string,
  rawColorName?: string
): string {
  const cleaned = stripParenSuffix(rawColorName || "").trim();
  if (!cleaned) return "Standard";
  const upper = cleaned.toUpperCase();
  const codeUpper = (modelCode || "").trim().toUpperCase();

  // Exact catalog colour match first (case-insensitive)
  const catalogDef = TRACKER_MODEL_CATALOG.find((m) => m.modelName === masterModel);
  if (catalogDef) {
    const direct = catalogDef.colors.find((c) => c.toUpperCase() === upper);
    if (direct) return direct;
  }

  // Exact model + raw invoice colour mappings from reference sheet
  if (masterModel === "R15 V4" && (upper === "WHITE BLUE" || upper === "WHITE")) {
    return "Intensity White";
  }
  if (masterModel === "R15 V4" && upper === "MAT BLACK") return "Dark Knight";
  if (masterModel === "R15M" && upper === "SILVER" && codeUpper.startsWith("BPDT")) {
    return "Icon Performance";
  }
  if (masterModel === "XSR 155") {
    if (upper === "GREEN") return "Greyish Green Metallic";
    if (upper === "SILVER") return "Metallic Grey";
    if (upper === "RED") return "Vivid Red";
    if (upper === "BLUE") return "Metallic Blue";
  }
  if (masterModel === "Fascino 125 FI") {
    if (upper.includes("COOLISH BLUE") || upper.includes("COOL BLUE")) return "Cool Blue Metallic";
    if (upper === "MAT GREEN" || upper.includes("LIGHT GREEN")) return "Metallic Light Green";
    if (upper === "YELLOW" || upper.includes("YEL")) return "Yellow Cocktail";
  }
  if ((masterModel === "FZ-FI" || masterModel === "FZ-X" || masterModel === "R15S") && upper === "BLACK") {
    return "Matte Black";
  }

  const normalizedMap: Record<string, string> = {
    BLACK: "Metallic Black",
    "MAT BLACK": "Matte Black",
    "MATTE BLACK": "Matte Black",
    "DARK GREY": "Metallic Grey",
    "DARK GRAY": "Metallic Grey",
    "DARK BLUE": "Dark Matte Blue",
    "CYEN BLUE": "Cyan Blue",
    "CYAN BLUE": "Cyan Blue",
    "MAT TITAN": "Matte Titan",
    "MATTE TITAN": "Matte Titan",
    BLUE: masterModel === "R2 Quick Shift" ? "Blue" : "Racing Blue",
    WHITE: "White",
    "WHITE BLUE": "White Blue",
    "BLACK ORANGE": "Black Orange",
    GREEN: "Green",
    SILVER: "Silver",
  };

  if (normalizedMap[upper]) return normalizedMap[upper];

  if (catalogDef) {
    const partial = catalogDef.colors.find((c) => upper.includes(c.toUpperCase()));
    if (partial) return partial;
  }

  return toTitleCase(cleaned);
}

export interface TrackerUploadUnitRow {
  rNo: number;
  vehicleId: string;
  rawModel: string;
  rawColor: string;
  chassisNumber: string;
  engineNumber: string;
  branchLocation: string;
  masterModel: string;
  masterColor: string;
  modelCode: string;
  status: string;
  inwardDate: string;
  purchaseRate: number;
}

export interface TrackerColorMasterRow {
  key: string;
  masterModel: string;
  color: string;
  counts: Record<string, number>;
  rowTotal: number;
  isFirstOfModel: boolean;
  modelRowSpan: number;
}

export interface TrackerModelWiseRow {
  modelName: string;
  counts: Record<string, number>;
  overallTotal: number;
}

export interface StockTrackerReport {
  locations: string[];
  uploadRows: TrackerUploadUnitRow[];
  colorMasterRows: TrackerColorMasterRow[];
  colorMasterColumnTotals: Record<string, number>;
  modelWiseRows: TrackerModelWiseRow[];
  grandTotalsByLocation: Record<string, number>;
  grandTotal: number;
}

function resolveHolderLocation(
  v: VehicleRecord,
  dealerNameById: Map<string, string>,
  branchNameById: Map<string, string>
): string {
  const isDealerHeld =
    v.status === "WITH_DEALER" ||
    (Boolean(v.currentSubDealerId) && v.currentHolderType !== "BRANCH");

  if (isDealerHeld) {
    if (v.currentSubDealerId) {
      const name = dealerNameById.get(v.currentSubDealerId);
      if (name) return name.toUpperCase();
    }
    return "OTHERS";
  }

  const branchName = (
    v.branchName ||
    branchNameById.get(v.branchId) ||
    "TIRUPATTUR"
  )
    .trim()
    .toUpperCase();
  return branchName === "OTHER BRANCH" ? "OTHERS" : branchName;
}

export function buildStockTrackerReport(params: {
  vehicles: VehicleRecord[];
  subDealers: SubDealerRecord[];
  filter: Pick<ReportFilterState, "branchId" | "modelCode" | "searchTerm">;
}): StockTrackerReport {
  const { vehicles, subDealers, filter } = params;
  const localBranches: BranchConfigItem[] = getLocalDealershipBranches();

  const branchNameById = new Map<string, string>();
  localBranches.forEach((b) => branchNameById.set(b.branchId, b.branchName.toUpperCase()));

  const dealerNameById = new Map<string, string>();
  subDealers.forEach((d) => {
    const clean = (d.dealerName || d.dealerCode || "").trim().toUpperCase();
    if (clean) dealerNameById.set(d.subDealerId, clean);
  });

  const q = filter.searchTerm.trim().toLowerCase();
  const hasModelFilter = Boolean(filter.modelCode && filter.modelCode !== "ALL");

  const activeVehicles = vehicles.filter((v) => !INACTIVE_STOCK_STATUSES.has(v.status));

  const uploadRows: TrackerUploadUnitRow[] = [];
  const usedLocations = new Set<string>();

  activeVehicles.forEach((v) => {
    if (filter.branchId !== "ALL" && v.branchId !== filter.branchId) return;

    const masterModel = resolveMasterModelName(v.modelCode, v.modelName);
    const masterColor = resolveMasterColorName(masterModel, v.modelCode, v.colorName);
    const branchLocation = resolveHolderLocation(v, dealerNameById, branchNameById);
    const rawModel =
      v.modelCode && v.modelCode !== "STD" && !v.modelName.toUpperCase().startsWith(v.modelCode.toUpperCase())
        ? `${v.modelCode} ${v.modelName}`
        : v.modelName || v.modelCode || masterModel;
    const rawColor = stripParenSuffix(v.colorName || "") || masterColor;

    if (
      hasModelFilter &&
      !matchesModelFilter(filter.modelCode, v.modelCode, v.modelName) &&
      masterModel.toUpperCase() !== filter.modelCode.toUpperCase()
    ) {
      return;
    }

    if (q) {
      const hay = `${v.chassisNumber} ${v.engineNumber} ${v.modelCode} ${v.modelName} ${masterModel} ${masterColor} ${branchLocation}`.toLowerCase();
      if (!hay.includes(q)) return;
    }

    usedLocations.add(branchLocation);
    uploadRows.push({
      rNo: uploadRows.length + 1,
      vehicleId: v.vehicleId,
      rawModel,
      rawColor,
      chassisNumber: v.chassisNumber || "-",
      engineNumber: v.engineNumber || "-",
      branchLocation,
      masterModel,
      masterColor,
      modelCode: v.modelCode || "-",
      status: v.status,
      inwardDate: (v.inwardDate || v.createdAt || "").slice(0, 10) || "-",
      purchaseRate: Number(v.purchaseRate) || 0,
    });
  });

  // Build clean, predictable location column list matching dealer network + active branches
  const dealerCols = Array.from(
    new Set(
      subDealers
        .filter((d) => filter.branchId === "ALL" || d.parentBranchId === filter.branchId)
        .map((d) => (d.dealerName || "").trim().toUpperCase())
        .filter(Boolean)
    )
  ).sort((a, b) => a.localeCompare(b));

  const primaryBranches = localBranches
    .filter((b) =>
      filter.branchId === "ALL"
        ? b.isHeadquarters || b.branchCode === "VNB" || usedLocations.has(b.branchName.toUpperCase())
        : b.branchId === filter.branchId
    )
    .map((b) => (b.branchName.toUpperCase() === "OTHER BRANCH" ? "OTHERS" : b.branchName.toUpperCase()));

  const extraUsed = Array.from(usedLocations).filter(
    (loc) => loc !== "OTHERS" && !dealerCols.includes(loc) && !primaryBranches.includes(loc)
  );

  const locationsSet = new Set<string>([...dealerCols, ...primaryBranches, ...extraUsed]);
  if (usedLocations.has("OTHERS") || (filter.branchId === "ALL" && locationsSet.size > 0)) {
    locationsSet.add("OTHERS");
  }
  const locations = Array.from(locationsSet);

  // Order models: canonical 22 models first + any custom models discovered in stock
  const presentCustomModels = Array.from(
    new Set(uploadRows.map((u) => u.masterModel))
  ).filter((m) => !TRACKER_MODEL_CATALOG.some((cat) => cat.modelName === m));

  const allModelsInOrder: { modelName: string; colors: string[] }[] = [
    ...TRACKER_MODEL_CATALOG.map((m) => ({ modelName: m.modelName, colors: [...m.colors] })),
    ...presentCustomModels.map((m) => ({ modelName: m, colors: [] as string[] })),
  ].filter((m) => {
    if (!hasModelFilter && !q) return true;
    return uploadRows.some((u) => u.masterModel === m.modelName);
  });

  // Add any extra discovered color variants cleanly under each model
  uploadRows.forEach((u) => {
    const def = allModelsInOrder.find((m) => m.modelName === u.masterModel);
    if (def && !def.colors.some((c) => c.toUpperCase() === u.masterColor.toUpperCase())) {
      def.colors.push(u.masterColor);
    }
  });

  // Count map: model -> colorUpper -> location -> qty
  const countByModelLoc = new Map<string, Map<string, number>>();
  const countByModelColorLoc = new Map<string, Map<string, number>>();

  uploadRows.forEach((u) => {
    const mMap = countByModelLoc.get(u.masterModel) || new Map<string, number>();
    mMap.set(u.branchLocation, (mMap.get(u.branchLocation) || 0) + 1);
    countByModelLoc.set(u.masterModel, mMap);

    const mcKey = `${u.masterModel}__${u.masterColor.toUpperCase()}`;
    const cMap = countByModelColorLoc.get(mcKey) || new Map<string, number>();
    cMap.set(u.branchLocation, (cMap.get(u.branchLocation) || 0) + 1);
    countByModelColorLoc.set(mcKey, cMap);
  });

  const colorMasterRows: TrackerColorMasterRow[] = [];
  const modelWiseRows: TrackerModelWiseRow[] = [];
  const grandTotalsByLocation: Record<string, number> = {};
  locations.forEach((loc) => {
    grandTotalsByLocation[loc] = 0;
  });

  allModelsInOrder.forEach((modelDef) => {
    const mLocMap = countByModelLoc.get(modelDef.modelName) || new Map<string, number>();
    const modelCounts: Record<string, number> = {};
    let overallTotal = 0;

    locations.forEach((loc) => {
      const c = mLocMap.get(loc) || 0;
      modelCounts[loc] = c;
      overallTotal += c;
      grandTotalsByLocation[loc] = (grandTotalsByLocation[loc] || 0) + c;
    });

    modelWiseRows.push({
      modelName: modelDef.modelName,
      counts: modelCounts,
      overallTotal,
    });

    const colors = modelDef.colors.length > 0 ? modelDef.colors : ["Standard"];
    colors.forEach((color, idx) => {
      const mcKey = `${modelDef.modelName}__${color.toUpperCase()}`;
      const cLocMap = countByModelColorLoc.get(mcKey) || new Map<string, number>();
      const counts: Record<string, number> = {};
      let rowTotal = 0;
      locations.forEach((loc) => {
        const val = cLocMap.get(loc) || 0;
        counts[loc] = val;
        rowTotal += val;
      });
      colorMasterRows.push({
        key: `${modelDef.modelName}__${color}`,
        masterModel: modelDef.modelName,
        color,
        counts,
        rowTotal,
        isFirstOfModel: idx === 0,
        modelRowSpan: colors.length,
      });
    });
  });

  const grandTotal = uploadRows.length;

  return {
    locations,
    uploadRows,
    colorMasterRows,
    colorMasterColumnTotals: grandTotalsByLocation,
    modelWiseRows,
    grandTotalsByLocation,
    grandTotal,
  };
}
