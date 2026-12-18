import * as XLSX from "xlsx";
import { roundInr } from "@/shared/utils/currency";
import { ModelCategory, PricingModelRecord } from "./pricingModels.schema";
import { buildPricingModelRecord, safePricingModelId } from "./pricingModels.service";

const OFFICIAL_CATEGORIES: ModelCategory[] = [
  "SCOOTER",
  "FZ SERIES",
  "RETRO -155",
  "SPORTS - 155 CC",
  "RACING - 150CC",
  "SPORTS - SCOOTER",
  "ELECTRIC SCOOTER",
  "RACING - 200 CC",
];

const CATEGORY_COLORS: Record<string, [number, number, number]> = {
  SCOOTER: [255, 217, 102],
  "FZ SERIES": [255, 242, 204],
  "RETRO -155": [244, 176, 132],
  "SPORTS - 155 CC": [217, 210, 233],
  "RACING - 150CC": [180, 198, 231],
  "SPORTS - SCOOTER": [234, 209, 220],
  "ELECTRIC SCOOTER": [238, 238, 238],
  "RACING - 200 CC": [217, 234, 211],
};

function normalizeCategory(raw: string): ModelCategory | null {
  const s = raw.toUpperCase().replace(/\s+/g, " ").trim();
  if (s === "SCOOTER") return "SCOOTER";
  if (s === "FZ SERIES") return "FZ SERIES";
  if (s.startsWith("RETRO")) return "RETRO -155";
  if (s.includes("SPORTS") && s.includes("155")) return "SPORTS - 155 CC";
  if (s.includes("RACING") && s.includes("150")) return "RACING - 150CC";
  if (s.includes("SPORTS") && s.includes("SCOOTER")) return "SPORTS - SCOOTER";
  if (s.includes("ELECTRIC")) return "ELECTRIC SCOOTER";
  if (s.includes("RACING") && s.includes("200")) return "RACING - 200 CC";
  return null;
}

/**
 * Parses `PRICE LIST YAMAHA (1).xlsx` (`MARUTHI PRICE` / `PRICE LIST` + `Margin YBC`)
 * into canonical `PricingModelRecord[]` ready for Firestore upsert.
 */
export function parseYamahaPriceListWorkbook(
  buffer: ArrayBuffer,
  createdBy: string
): { models: PricingModelRecord[]; effectiveFrom: string } {
  const wb = XLSX.read(buffer, { type: "array" });
  const priceSheetName =
    wb.SheetNames.find((n) => n.trim().toUpperCase() === "MARUTHI PRICE") ||
    wb.SheetNames.find((n) => n.trim().toUpperCase() === "PRICE LIST") ||
    wb.SheetNames[0];

  const ybcSheetName = wb.SheetNames.find((n) =>
    n.trim().toUpperCase().includes("MARGIN YBC")
  );

  // Map YBC wholesale rates by S.No and by Model Code
  const ybcByKey = new Map<string, { ybcLtrt: number; ybcRate: number }>();
  if (ybcSheetName) {
    const ybcRows = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[ybcSheetName], {
      header: 1,
      defval: "",
    });
    for (const row of ybcRows) {
      const sno = Number(row[0]);
      const code = String(row[1] || "").trim().toUpperCase();
      const ybcLtrt = Number(row[5]) || 0;
      const ybcRate = Number(row[8]) || 0;
      if (sno > 0 && code && ybcRate > 0) {
        ybcByKey.set(`${sno}_${code}`, { ybcLtrt: roundInr(ybcLtrt), ybcRate: roundInr(ybcRate) });
        ybcByKey.set(code, { ybcLtrt: roundInr(ybcLtrt), ybcRate: roundInr(ybcRate) });
      }
    }
  }

  const rows = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[priceSheetName], {
    header: 1,
    defval: "",
  });

  let effectiveFrom = "01/10/2026";
  for (const row of rows) {
    const joined = row.map((c) => String(c || "")).join(" ");
    const m = joined.match(/w\.e\.f\.?\s*([0-9./-]+)/i);
    if (m?.[1]) {
      effectiveFrom = m[1];
      break;
    }
  }

  let currentCat: ModelCategory = "SCOOTER";
  const models: PricingModelRecord[] = [];

  for (const row of rows) {
    const col0 = String(row[0] || "").trim();
    const maybeCat = normalizeCategory(col0);
    if (maybeCat && !String(row[1] || "").trim()) {
      currentCat = maybeCat;
      continue;
    }

    const sno = Number(col0);
    const modelCode = String(row[1] || "").trim();
    const bs6Name = String(row[3] || "").trim();
    if (!sno || !modelCode || !bs6Name) continue;

    const cc = String(row[2] || "").trim();
    const exShowroom = roundInr(Number(row[4]) || 0);
    const rtoRoadTax = roundInr(Number(row[5]) || 0);
    const insurance1Plus5 = roundInr(Number(row[6]) || 0);
    const optionalExtraFitting = roundInr(Number(row[8]) || 0);
    const optionalRsaAndPp = roundInr(Number(row[9]) || 0);

    const gstRate = 18;
    const exShowroomBase = roundInr(exShowroom / (1 + gstRate / 100));
    const ybcMatch =
      ybcByKey.get(`${sno}_${modelCode.toUpperCase()}`) ||
      ybcByKey.get(modelCode.toUpperCase());

    const subDealerWholesaleRate =
      ybcMatch?.ybcRate || roundInr(exShowroom * 0.96);

    const record = buildPricingModelRecord(
      {
        modelId: safePricingModelId(`${sno}_${modelCode.split("/")[0]}`),
        modelCode,
        specCode: "BS6",
        modelName: bs6Name,
        variantName: cc || bs6Name,
        category: currentCat,
        hsnCode: "8711",
        cc,
        colors: [{ colorId: "STD", colorCode: "STD", colorName: "Standard", hexCode: "#1F2937" }],
        oemPurchaseCost: roundInr(exShowroomBase * 0.92),
        exShowroomBase,
        gstRate,
        rtoRoadTax,
        insurance1Plus5,
        mandatoryAccessories: 0,
        handlingAndMisc: 0,
        optionalExtraFitting,
        optionalRsaAndPp,
        effectiveFrom,
        ybcLtrt: ybcMatch?.ybcLtrt,
        subDealerWholesaleRate,
      },
      createdBy
    );

    models.push(record);
  }

  return { models, effectiveFrom };
}

function inferCc(m: PricingModelRecord): string {
  if (m.cc) return m.cc;
  const name = m.modelName.toUpperCase();
  if (name.includes("125") || m.category === "SCOOTER") return "125CC";
  if (name.includes("155") || name.includes("MT-15") || name.includes("MT15") || name.includes("XSR")) return "155CC";
  if (name.includes("200") || name.includes("R2")) return "200CC";
  if (name.includes("R15") || name.includes("FZ") || name.includes("AEROX")) return "150CC";
  return "";
}

/**
 * Generates the official `YAMAHA TAMIL NADU ON ROAD PRICE` PDF matching
 * `PRICE LIST YAMAHA 01.10.2026 (1).pdf` with 8 category banners and 11 columns.
 */
export async function exportOfficialTamilNaduPriceListPdf(
  models: PricingModelRecord[],
  effectiveDate?: string
): Promise<void> {
  const { default: jsPDF } = await import("jspdf");
  const { default: autoTable } = await import("jspdf-autotable");

  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const pageMargin = 8;
  const wef =
    effectiveDate ||
    models.find((m) => m.effectiveFrom)?.effectiveFrom ||
    "01/10/2026";

  const ROW_FILLS: Record<string, [number, number, number] | undefined> = {
    "RETRO -155": [232, 130, 99],
    "SPORTS - 155 CC": [237, 226, 240],
    "RACING - 150CC": [204, 219, 241],
    "SPORTS - SCOOTER": [242, 220, 225],
    "RACING - 200 CC": [226, 239, 218],
  };

  const body: any[] = [];
  let sno = 1;

  const pricedModels = models.filter(
    (m) => m.totalOnRoadPrice > 0 && m.subDealerWholesaleRate > 0
  );

  for (const cat of OFFICIAL_CATEGORIES) {
    const catModels = pricedModels.filter((m) => m.category === cat);
    if (catModels.length === 0) continue;
    const bannerFill = CATEGORY_COLORS[cat] || [235, 240, 245];
    const rowFill = ROW_FILLS[cat];

    body.push([
      {
        content: cat,
        colSpan: 11,
        styles: {
          halign: "center",
          fontStyle: "bolditalic",
          fillColor: bannerFill,
          textColor: [0, 0, 0],
          fontSize: 7.5,
          cellPadding: 1.2,
        },
      },
    ]);

    for (const m of catModels) {
      const optFit = Math.round(m.optionalExtraFitting ?? 0);
      const optRsa = Math.round(m.optionalRsaAndPp ?? 0);
      const onRoad = Math.round(m.totalOnRoadPrice);
      const grandTotal = Math.round(
        m.grandTotalWithOptionals ?? onRoad + optFit + optRsa
      );
      const isTftHighlight =
        m.modelName.toUpperCase().includes("TFT") ||
        m.modelCode.toUpperCase().includes("DG57") ||
        m.modelCode.toUpperCase().includes("BKXM");
      const effectiveRowFill = isTftHighlight ? [169, 208, 142] : rowFill;
      const baseStyle = effectiveRowFill ? { fillColor: effectiveRowFill } : {};
      const italicStyle = { ...baseStyle, fontStyle: "italic" as const };

      body.push([
        { content: sno++, styles: baseStyle },
        { content: m.modelCode, styles: italicStyle },
        { content: inferCc(m), styles: italicStyle },
        { content: m.modelName, styles: italicStyle },
        { content: Math.round(m.exShowroomPrice), styles: baseStyle },
        { content: Math.round(m.rtoRoadTax), styles: italicStyle },
        { content: Math.round(m.insurance1Plus5), styles: italicStyle },
        { content: onRoad.toLocaleString("en-IN"), styles: { ...baseStyle, fontStyle: "bold" } },
        { content: optFit, styles: effectiveRowFill ? baseStyle : { fillColor: [252, 228, 214] } },
        { content: optRsa, styles: baseStyle },
        {
          content: grandTotal,
          styles: { fontStyle: "bold", fillColor: effectiveRowFill || [217, 179, 200] },
        },
      ]);
    }
  }

  autoTable(doc, {
    startY: 8,
    margin: { left: pageMargin, right: pageMargin, bottom: 12 },
    head: [
      [
        {
          content: "YAMAHA TAMIL NADU ON ROAD PRICE",
          colSpan: 11,
          styles: {
            halign: "center",
            fontStyle: "bold",
            fontSize: 11,
            fillColor: [255, 255, 255],
            textColor: [0, 0, 0],
            cellPadding: 2,
          },
        },
      ],
      [
        "S.No",
        "Model Code",
        "CC",
        "BS6",
        "Ex Showroom",
        "(Mandatory - LT/RT\n+ HSRP)\nProcessing Fee (OPT)",
        "Five Year Insurance\n+ Processing Fee (OPT)",
        "On Road Price",
        { content: "OPTIONAL EXTRA\nFITTING + CHARGES", styles: { fillColor: [252, 228, 214] } },
        "Optional RSA and PP\n(555 + 777)",
        { content: "TOTAL", styles: { fillColor: [217, 179, 200] } },
      ],
    ],
    body,
    theme: "grid",
    styles: {
      fontSize: 6.5,
      cellPadding: 1.3,
      lineColor: [0, 0, 0],
      lineWidth: 0.2,
      textColor: [0, 0, 0],
      valign: "middle",
      overflow: "linebreak",
    },
    headStyles: {
      fillColor: [255, 255, 255],
      textColor: [0, 0, 0],
      fontStyle: "bold",
      halign: "center",
      valign: "middle",
      fontSize: 6.5,
    },
    columnStyles: {
      0: { halign: "center", cellWidth: 9 },
      1: { halign: "center", cellWidth: 30 },
      2: { halign: "center", cellWidth: 13 },
      3: { halign: "left", cellWidth: 65 },
      4: { halign: "right", cellWidth: 21 },
      5: { halign: "right", cellWidth: 28 },
      6: { halign: "right", cellWidth: 27 },
      7: { halign: "right", cellWidth: 24 },
      8: { halign: "right", cellWidth: 23 },
      9: { halign: "right", cellWidth: 22 },
      10: { halign: "right", cellWidth: 19 },
    },
  });

  const finalY = (doc as any).lastAutoTable?.finalY || 195;
  const pageWidth = doc.internal.pageSize.getWidth();
  const footerRight = pageWidth - pageMargin;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.text(`On Road Price w.e.f. ${wef}`, pageMargin, finalY + 5);
  doc.text(
    "# Mandatory accessories include Helmet, Mirrors. HSRP is charged separately Rs.400/-",
    footerRight,
    finalY + 5,
    { align: "right" }
  );
  doc.text(
    "# 3 Years Extended Warranty now @ Rs.777/- For Motorcycles & Rs 555/-For Scooters",
    footerRight,
    finalY + 9,
    { align: "right" }
  );

  doc.save(`YAMAHA_TN_ON_ROAD_PRICE_${wef.replace(/\//g, "-")}.pdf`);
}

function codeMatchesPdf(modelCode: string, pdfCodeCell: string): boolean {
  const cleanModel = modelCode.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const tokens = pdfCodeCell
    .toUpperCase()
    .split(/[/,\s]+/)
    .map((t) => t.replace(/[^A-Z0-9]/g, ""))
    .filter(Boolean);

  return tokens.some(
    (t) =>
      cleanModel === t ||
      cleanModel.startsWith(t) ||
      t.startsWith(cleanModel)
  );
}

/**
 * Parses an official Yamaha Tamil Nadu On-Road Price PDF and matches rows
 * against existing inwarded/pricing models, updating Ex-Showroom, LT/RT,
 * Insurance, Optional charges, and auto-computed YBC Wholesale Rate.
 */
export async function parseYamahaPriceListPdf(
  buffer: ArrayBuffer,
  existingModels: PricingModelRecord[],
  createdBy: string
): Promise<{ updatedModels: PricingModelRecord[]; matchedCount: number; effectiveFrom: string }> {
  const pdfjsLib = await import("pdfjs-dist");
  if (typeof window !== "undefined" && !pdfjsLib.GlobalWorkerOptions.workerSrc) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;
  }

  const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(buffer) }).promise;
  const allLines: string[] = [];

  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    const byY = new Map<number, { x: number; str: string }[]>();

    for (const item of content.items as any[]) {
      const str = String(item.str || "").trim();
      if (!str) continue;
      const y = Math.round((item.transform?.[5] || 0) / 3) * 3;
      const x = item.transform?.[4] || 0;
      const arr = byY.get(y) || [];
      arr.push({ x, str });
      byY.set(y, arr);
    }

    const sortedYs = Array.from(byY.keys()).sort((a, b) => b - a);
    for (const y of sortedYs) {
      const rowText = (byY.get(y) || [])
        .sort((a, b) => a.x - b.x)
        .map((t) => t.str)
        .join(" ");
      allLines.push(rowText);
    }
  }

  let effectiveFrom = "01/10/2026";
  for (const line of allLines) {
    const m = line.match(/w\.e\.f\.?\s*([0-9./-]+)/i);
    if (m?.[1]) {
      effectiveFrom = m[1];
      break;
    }
  }

  let currentCat: ModelCategory = "SCOOTER";
  const parsedRows: {
    codeCell: string;
    cc: string;
    category: ModelCategory;
    exShowroom: number;
    rto: number;
    ins: number;
    optFit: number;
    optRsa: number;
  }[] = [];

  for (const line of allLines) {
    const cat = normalizeCategory(line);
    if (cat && !/^\d+\s+/.test(line)) {
      currentCat = cat;
      continue;
    }

    // Match lines starting with S.No and ending with numeric price columns
    const rowMatch = line.match(
      /^\d+\s+([A-Z0-9/() -]+?)\s+(\d+\s*CC|\d+\s*KW)?\s+.*?\s+([\d,]+)\s+([\d,]+)\s+([\d,]+)\s+([\d,]+)\s+([\d,]+)\s+([\d,]+)\s+([\d,]+)$/i
    );
    if (!rowMatch) continue;

    const toNum = (s: string) => roundInr(Number(s.replace(/,/g, "")) || 0);
    parsedRows.push({
      codeCell: rowMatch[1].trim(),
      cc: (rowMatch[2] || "").replace(/\s+/g, "").toUpperCase(),
      category: currentCat,
      exShowroom: toNum(rowMatch[3]),
      rto: toNum(rowMatch[4]),
      ins: toNum(rowMatch[5]),
      optFit: toNum(rowMatch[7]),
      optRsa: toNum(rowMatch[8]),
    });
  }

  const updatedModels: PricingModelRecord[] = [];
  for (const m of existingModels) {
    const match = parsedRows.find((r) => codeMatchesPdf(m.modelCode, r.codeCell));
    if (!match) continue;

    const gstRate = m.gstRate || 18;
    const exShowroomBase = roundInr(match.exShowroom / (1 + gstRate / 100));
    const ybcLtrt = Math.max(0, match.rto - 1600);
    const ybcMargin = roundInr(match.exShowroom * 0.033);
    const subDealerWholesaleRate = roundInr(Math.max(0, match.exShowroom + ybcLtrt - ybcMargin));

    updatedModels.push(
      buildPricingModelRecord(
        {
          modelId: m.modelId,
          modelCode: m.modelCode,
          specCode: m.specCode,
          modelName: m.modelName,
          variantName: m.variantName,
          category: match.category,
          hsnCode: m.hsnCode,
          cc: match.cc || m.cc,
          colors: m.colors,
          oemPurchaseCost: m.oemPurchaseCost,
          exShowroomBase,
          gstRate,
          rtoRoadTax: match.rto,
          insurance1Plus5: match.ins,
          mandatoryAccessories: m.mandatoryAccessories,
          handlingAndMisc: m.handlingAndMisc,
          optionalExtraFitting: match.optFit,
          optionalRsaAndPp: match.optRsa,
          effectiveFrom,
          ybcLtrt,
          subDealerWholesaleRate,
        },
        createdBy,
        m.createdAt
      )
    );
  }

  return { updatedModels, matchedCount: updatedModels.length, effectiveFrom };
}

