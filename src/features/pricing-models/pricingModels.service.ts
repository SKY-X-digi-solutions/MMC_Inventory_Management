import { roundInr } from "@/shared/utils/currency";
import { exportSingleSheetExcel } from "@/shared/utils/excelExport";
import { exportTablePdf, formatPdfInr } from "@/shared/utils/pdfExport";
import {
  ComputedPricingBreakdown,
  PricingModelInput,
  PricingModelRecord,
} from "./pricingModels.schema";

export function safePricingModelId(raw: string): string {
  return raw.toUpperCase().trim().replace(/[^A-Z0-9_-]/g, "_");
}

/**
 * Pure On-Road & YBC Wholesale calculator.
 * Ex-Showroom = Base + GST; On-Road = Ex-Showroom + TN RTO + Insurance + Accessories + Misc.
 */
export function calculatePricingBreakdown(input: {
  exShowroomBase: number;
  gstRate: number;
  rtoRoadTax: number;
  insurance1Plus5: number;
  mandatoryAccessories: number;
  handlingAndMisc?: number;
  optionalExtraFitting?: number;
  optionalRsaAndPp?: number;
  subDealerWholesaleRate: number;
}): ComputedPricingBreakdown {
  const base = Math.max(0, Number(input.exShowroomBase) || 0);
  const rate = Math.max(0, Number(input.gstRate) || 0);
  const rto = Math.max(0, Number(input.rtoRoadTax) || 0);
  const ins = Math.max(0, Number(input.insurance1Plus5) || 0);
  const acc = Math.max(0, Number(input.mandatoryAccessories) || 0);
  const misc = Math.max(0, Number(input.handlingAndMisc) || 0);
  const optFit = Math.max(0, Number(input.optionalExtraFitting) || 0);
  const optRsa = Math.max(0, Number(input.optionalRsaAndPp) || 0);
  const wholesale = Math.max(0, Number(input.subDealerWholesaleRate) || 0);

  const gstAmount = roundInr((base * rate) / 100);
  const exShowroomPrice = roundInr(base + gstAmount);
  const totalOnRoadPrice = roundInr(exShowroomPrice + rto + ins + acc + misc);
  const grandTotalWithOptionals = roundInr(totalOnRoadPrice + optFit + optRsa);
  const subDealerMargin = roundInr(Math.max(0, exShowroomPrice - wholesale));

  return {
    gstAmount,
    exShowroomPrice,
    totalOnRoadPrice,
    grandTotalWithOptionals,
    subDealerMargin,
  };
}

export function buildPricingModelRecord(
  input: PricingModelInput,
  createdBy: string,
  existingCreatedAt?: string
): PricingModelRecord {
  const now = new Date().toISOString();
  const cleanCode = input.modelCode.toUpperCase().trim();
  const cleanSpec = (input.specCode || "STD").toUpperCase().trim();
  const modelId = input.modelId
    ? safePricingModelId(input.modelId)
    : safePricingModelId(`${cleanCode}_${cleanSpec}`);

  const calc = calculatePricingBreakdown(input);

  return {
    id: modelId,
    scopeId: "GLOBAL",
    createdAt: existingCreatedAt || now,
    updatedAt: now,
    createdBy: createdBy || "Admin",
    isActive: true,
    modelId,
    modelCode: cleanCode,
    specCode: cleanSpec,
    modelName: input.modelName.trim(),
    variantName: input.variantName.trim(),
    category: input.category,
    hsnCode: (input.hsnCode || "8711").trim(),
    description: (input.description || "").trim(),
    colors:
      input.colors.length > 0
        ? input.colors
        : [{ colorId: "STD", colorCode: "STD", colorName: "Standard", hexCode: "#1F2937" }],
    cc: (input.cc || "").trim() || undefined,
    oemPurchaseCost: roundInr(Number(input.oemPurchaseCost) || 0),
    exShowroomBase: roundInr(Number(input.exShowroomBase) || 0),
    gstRate: Number(input.gstRate) || 18,
    gstAmount: calc.gstAmount,
    exShowroomPrice: calc.exShowroomPrice,
    rtoRoadTax: roundInr(Number(input.rtoRoadTax) || 0),
    insurance1Plus5: roundInr(Number(input.insurance1Plus5) || 0),
    mandatoryAccessories: roundInr(Number(input.mandatoryAccessories) || 0),
    handlingAndMisc: roundInr(Number(input.handlingAndMisc) || 0),
    totalOnRoadPrice: calc.totalOnRoadPrice,
    optionalExtraFitting: roundInr(Number(input.optionalExtraFitting) || 0),
    optionalRsaAndPp: roundInr(Number(input.optionalRsaAndPp) || 0),
    grandTotalWithOptionals: calc.grandTotalWithOptionals,
    effectiveFrom: (input.effectiveFrom || "").trim() || undefined,
    ybcLtrt: input.ybcLtrt !== undefined ? roundInr(Number(input.ybcLtrt) || 0) : undefined,
    subDealerWholesaleRate: roundInr(Number(input.subDealerWholesaleRate) || 0),
    subDealerMargin: calc.subDealerMargin,
  };
}

/**
 * Default Yamaha catalog seeded cleanly into `pricingModels`, including real PUR INVOICE.xlsx
 * MT-15 variants (BXUD00/010A & BXUC00/010F) plus standard Maruthi Motors showroom models.
 */
export function buildDefaultYamahaPricingModels(
  createdBy: string = "System Seed"
): PricingModelRecord[] {
  const seeds: PricingModelInput[] = [
    {
      modelId: "MOD_BXUD00_010A",
      modelCode: "BXUD00",
      specCode: "010A",
      modelName: "YAMAHA MT-15",
      variantName: "V2 Standard Dual ABS (010A)",
      category: "SPORTS",
      hsnCode: "8711",
      description: "Yamaha MT-15 V2 factory dispatch spec 010A",
      colors: [
        { colorId: "SMX", colorCode: "SMX", colorName: "METALLIC BLACK", hexCode: "#111827" },
        { colorId: "DRMK", colorCode: "DRMK", colorName: "Racing Blue", hexCode: "#2563EB" },
        { colorId: "IFV", colorCode: "IFV", colorName: "Ice Fluo-Vermillion", hexCode: "#E11D48" },
      ],
      oemPurchaseCost: 128365.54,
      exShowroomBase: 143800,
      gstRate: 18,
      rtoRoadTax: 18950,
      insurance1Plus5: 10850,
      mandatoryAccessories: 4500,
      handlingAndMisc: 1500,
      subDealerWholesaleRate: 165200,
    },
    {
      modelId: "MOD_BXUC00_010F",
      modelCode: "BXUC00",
      specCode: "010F",
      modelName: "YAMAHA MT-15",
      variantName: "V2 Deluxe TFT / ABS (010F)",
      category: "SPORTS",
      hsnCode: "8711",
      description: "Yamaha MT-15 V2 Deluxe factory dispatch spec 010F",
      colors: [
        { colorId: "SMX", colorCode: "SMX", colorName: "METALLIC BLACK", hexCode: "#111827" },
        { colorId: "CYBG", colorCode: "CYBG", colorName: "Cyber Green", hexCode: "#10B981" },
        { colorId: "DRMK", colorCode: "DRMK", colorName: "Racing Blue", hexCode: "#2563EB" },
      ],
      oemPurchaseCost: 136432.29,
      exShowroomBase: 151600,
      gstRate: 18,
      rtoRoadTax: 19850,
      insurance1Plus5: 11250,
      mandatoryAccessories: 4500,
      handlingAndMisc: 1500,
      subDealerWholesaleRate: 174400,
    },
    {
      modelId: "MOD001",
      modelCode: "DG51",
      specCode: "BGP4",
      modelName: "Fascino 125 Fi",
      variantName: "Hybrid Disc DLX",
      category: "SCOOTER",
      hsnCode: "8711",
      description: "Yamaha Fascino 125 Fi Hybrid Disc Deluxe",
      colors: [
        { colorId: "CLR01", colorCode: "CYB", colorName: "Cyan Blue", hexCode: "#00BCD4" },
        { colorId: "CLR02", colorCode: "MBK", colorName: "Matte Black", hexCode: "#1F2937" },
        { colorId: "CLR03", colorCode: "AMB", colorName: "Armada Blue", hexCode: "#1E3A8A" },
        { colorId: "CLR04", colorCode: "MRD", colorName: "Metallic Red", hexCode: "#DC2626" },
      ],
      oemPurchaseCost: 65590,
      exShowroomBase: 76771,
      gstRate: 18,
      rtoRoadTax: 13734,
      insurance1Plus5: 7018,
      mandatoryAccessories: 4890,
      handlingAndMisc: 0,
      subDealerWholesaleRate: 88090,
    },
    {
      modelId: "MOD002",
      modelCode: "BGPE",
      specCode: "DG54",
      modelName: "RayZR 125 Fi",
      variantName: "Hybrid Disc Edition",
      category: "SCOOTER",
      hsnCode: "8711",
      description: "Yamaha RayZR 125 Fi Hybrid Disc",
      colors: [
        { colorId: "CLR05", colorCode: "MCP", colorName: "Matte Copper", hexCode: "#B45309" },
        { colorId: "CLR06", colorCode: "RBL", colorName: "Racing Blue", hexCode: "#2563EB" },
        { colorId: "CLR02", colorCode: "MBK", colorName: "Matte Black", hexCode: "#1F2937" },
      ],
      oemPurchaseCost: 64200,
      exShowroomBase: 75169,
      gstRate: 18,
      rtoRoadTax: 13450,
      insurance1Plus5: 6950,
      mandatoryAccessories: 4650,
      handlingAndMisc: 0,
      subDealerWholesaleRate: 86200,
    },
    {
      modelId: "MOD003",
      modelCode: "B3P1",
      specCode: "V4DLX",
      modelName: "FZ-S Fi V4.0",
      variantName: "Deluxe Traction Control",
      category: "FZ SERIES",
      hsnCode: "8711",
      description: "Yamaha FZ-S Fi Version 4.0 Deluxe",
      colors: [
        { colorId: "CLR07", colorCode: "MGY", colorName: "Metallic Grey", hexCode: "#4B5563" },
        { colorId: "CLR06", colorCode: "RBL", colorName: "Racing Blue", hexCode: "#2563EB" },
        { colorId: "CLR08", colorCode: "MJR", colorName: "Majesty Red", hexCode: "#991B1B" },
      ],
      oemPurchaseCost: 95400,
      exShowroomBase: 109915,
      gstRate: 18,
      rtoRoadTax: 15800,
      insurance1Plus5: 9200,
      mandatoryAccessories: 4500,
      handlingAndMisc: 0,
      subDealerWholesaleRate: 126500,
    },
    {
      modelId: "MOD005",
      modelCode: "B741",
      specCode: "R15V4",
      modelName: "YZF R15 V4",
      variantName: "Racing Quickshifter",
      category: "RACING",
      hsnCode: "8711",
      description: "Yamaha YZF R15 Version 4 Quickshifter Edition",
      colors: [
        { colorId: "CLR06", colorCode: "RBL", colorName: "Racing Blue", hexCode: "#2563EB" },
        { colorId: "CLR12", colorCode: "VMG", colorName: "Vivid Magenta", hexCode: "#C026D3" },
        { colorId: "SMX", colorCode: "SMX", colorName: "METALLIC BLACK", hexCode: "#111827" },
      ],
      oemPurchaseCost: 135000,
      exShowroomBase: 156356,
      gstRate: 18,
      rtoRoadTax: 20400,
      insurance1Plus5: 11800,
      mandatoryAccessories: 4900,
      handlingAndMisc: 0,
      subDealerWholesaleRate: 180500,
    },
    {
      modelId: "MOD006",
      modelCode: "B651",
      specCode: "VERS",
      modelName: "Aerox 155",
      variantName: "Version S Smart Key",
      category: "SCOOTER",
      hsnCode: "8711",
      description: "Yamaha Aerox 155 Maxi Scooter Keyless Smart Key",
      colors: [
        { colorId: "CLR06", colorCode: "RBL", colorName: "Racing Blue", hexCode: "#2563EB" },
        { colorId: "CLR13", colorCode: "SLS", colorName: "Silver Star", hexCode: "#9CA3AF" },
      ],
      oemPurchaseCost: 110500,
      exShowroomBase: 126102,
      gstRate: 18,
      rtoRoadTax: 17100,
      insurance1Plus5: 9850,
      mandatoryAccessories: 4600,
      handlingAndMisc: 0,
      subDealerWholesaleRate: 145500,
    },
  ];

  return seeds.map((s) => buildPricingModelRecord(s, createdBy));
}

export function exportPricingCatalogExcel(models: PricingModelRecord[]): void {
  const headers = [
    "Model ID",
    "Model Code",
    "Spec Code",
    "Model Name",
    "Variant",
    "Category",
    "HSN",
    "OEM Cost",
    "Ex-Showroom Base",
    "GST %",
    "GST Amount",
    "Ex-Showroom Price",
    "TN RTO Tax",
    "Insurance (1+5)",
    "Accessories",
    "Total On-Road",
    "YBC Wholesale Rate",
    "Sub-Dealer Margin",
  ];
  const rows = models.map((m) => [
    m.modelId,
    m.modelCode,
    m.specCode,
    m.modelName,
    m.variantName,
    m.category,
    m.hsnCode,
    m.oemPurchaseCost,
    m.exShowroomBase,
    m.gstRate,
    m.gstAmount,
    m.exShowroomPrice,
    m.rtoRoadTax,
    m.insurance1Plus5,
    m.mandatoryAccessories,
    m.totalOnRoadPrice,
    m.subDealerWholesaleRate,
    m.subDealerMargin,
  ]);
  exportSingleSheetExcel(
    `MMC_Yamaha_Pricing_OnRoad_${new Date().toISOString().split("T")[0]}.xlsx`,
    "Pricing & On-Road",
    headers,
    rows
  );
}

export async function exportPricingCatalogPdf(models: PricingModelRecord[]): Promise<void> {
  await exportTablePdf({
    fileName: `MMC_Yamaha_Pricing_OnRoad_${new Date().toISOString().split("T")[0]}.pdf`,
    title: "Yamaha Pricing & TN On-Road Rate Card",
    subtitle: `${models.length} Active Models`,
    orientation: "landscape",
    meta: [
      { label: "Total Models", value: String(models.length) },
      { label: "Catalog Source", value: "Live Firestore (pricingModels)" },
    ],
    headers: [
      "Model / Code / Spec",
      "Category",
      "OEM Cost",
      "Ex-Showroom",
      "TN RTO",
      "Ins (1+5)",
      "Acc",
      "Total On-Road",
      "YBC Wholesale",
    ],
    rows: models.map((m) => [
      `${m.modelName} (${m.modelCode}/${m.specCode})`,
      m.category,
      formatPdfInr(m.oemPurchaseCost),
      formatPdfInr(m.exShowroomPrice),
      formatPdfInr(m.rtoRoadTax),
      formatPdfInr(m.insurance1Plus5),
      formatPdfInr(m.mandatoryAccessories),
      formatPdfInr(m.totalOnRoadPrice),
      formatPdfInr(m.subDealerWholesaleRate),
    ]),
    columnStyles: {
      0: { cellWidth: 47 },
      1: { cellWidth: 22 },
      2: { cellWidth: 29, halign: "right" },
      3: { cellWidth: 29, halign: "right" },
      4: { cellWidth: 27, halign: "right" },
      5: { cellWidth: 27, halign: "right" },
      6: { cellWidth: 25, halign: "right" },
      7: { cellWidth: 34, halign: "right", fontStyle: "bold" },
      8: { cellWidth: 33, halign: "right" },
    },
  });
}

