import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx-js-style";
import { collection, onSnapshot, Unsubscribe } from "firebase/firestore";
import { db } from "@/core/db/firebase-client";

export interface MarginCatalogSeedRow {
  sNo: number;
  category: string;
  modelCode: string;
  cc: string;
  displayName: string;
  exShowroom: number;
  insurance: number;
  extraFitting: number;
  rsaPp: number;
  maruthiLtRtOverride?: number;
}

export interface ComputedMarginRow extends MarginCatalogSeedRow {
  maruthiLtRt: number;
  onRoadPrice: number;
  totalPrice: number;
  margin4Pct: number;
  marginBaseLtRt: number;
  ybcLtRt: number;
  ybcExPlusLtRt: number;
  margin70Pct: number;
  mainDealerWithTax: number;
  ybc70Net: number;
  kandhili50Margin: number;
  kandhili50Net: number;
}

export const MARGIN_EFFECTIVE_DATE = "08/12/2026";

export const MARGIN_CATEGORY_ORDER = [
  "SCOOTER",
  "FZ SERIES",
  "RETRO - 155",
  "SPORTS - 155 CC",
  "RACING - 150CC",
  "SPORTS - SCOOTER",
  "ELECTRIC SCOOTER",
  "RACING - 200 CC",
];

const FOOTNOTE_1 =
  "Excess in LTRT Breakup( Tax 10% & 12% + 1025 RTO Fees paid through Vahan + RTO Bribe 550 + Number Plate 400 + Dealer fees for paper prepare 500 + Excess for our Price List 550) = 3025";
const FOOTNOTE_2 =
  "FOR EC 06 - (TAX 480 + 900 BRIBE + 400 NUMBER PLATE + 500 PAPER PREPARATION)";

/**
 * Exact official 40-model price list from client PDFs effective 8-Dec-2026:
 * MARGIN PRICE 8.12.26.pdf | YBC MARGIN 8.12.26.pdf | MARGIN 8.12.26.pdf
 */
export const DEFAULT_MARGIN_CATALOG_2026_12_08: MarginCatalogSeedRow[] = [
  // SCOOTER (8)
  { sNo: 1, category: "SCOOTER", modelCode: "DG59/BGPK", cc: "125CC", displayName: "NEW Fascino Drum DLX ( RED, WHITE, BLACK)", exShowroom: 84220, insurance: 6854, extraFitting: 5999, rsaPp: 917, maruthiLtRtOverride: 12597 },
  { sNo: 2, category: "SCOOTER", modelCode: "DG51/BGP4", cc: "125CC", displayName: "Fascino 125 Fi Hybrid Disc DLX (GRN,ARM,C.BLUE)", exShowroom: 90590, insurance: 7018, extraFitting: 5999, rsaPp: 917 },
  { sNo: 3, category: "SCOOTER", modelCode: "BGPL/DG58", cc: "125 CC", displayName: "NEW Fascino DISC (Green, G.Blue, Armada)", exShowroom: 94640, insurance: 7084, extraFitting: 5999, rsaPp: 917 },
  { sNo: 4, category: "SCOOTER", modelCode: "BGPJ/ DG57", cc: "125CC", displayName: "NEW Fascino S 125 DISC TFT", exShowroom: 99990, insurance: 7217, extraFitting: 5999, rsaPp: 917 },
  { sNo: 5, category: "SCOOTER", modelCode: "BKXE/ BKXP", cc: "125CC", displayName: "RayZR 125 Fi Hybrid Drum", exShowroom: 83170, insurance: 6832, extraFitting: 5999, rsaPp: 917 },
  { sNo: 6, category: "SCOOTER", modelCode: "BKXD/ BKXN", cc: "125CC", displayName: "RayZR 125 Fi Hybrid Disc", exShowroom: 91470, insurance: 7014, extraFitting: 5999, rsaPp: 917 },
  { sNo: 7, category: "SCOOTER", modelCode: "BKXF/ BKXR", cc: "125CC", displayName: "RayZR 125 Fi ( New SR White) LCD", exShowroom: 96860, insurance: 7135, extraFitting: 5999, rsaPp: 917 },
  { sNo: 8, category: "SCOOTER", modelCode: "BKXM", cc: "125CC", displayName: "RAY ZR SR (TFT)", exShowroom: 99990, insurance: 7217, extraFitting: 5999, rsaPp: 917 },
  // FZ SERIES (10)
  { sNo: 9, category: "FZ SERIES", modelCode: "BFJ2/ D732/D704", cc: "150CC", displayName: "YAMAHA FZ FI Version 3.0 (CYAN, BLACK)", exShowroom: 118050, insurance: 7603, extraFitting: 4999, rsaPp: 1139 },
  { sNo: 10, category: "FZ SERIES", modelCode: "DOO1", cc: "150CC", displayName: "FZ FFV", exShowroom: 126770, insurance: 7797, extraFitting: 4999, rsaPp: 1139 },
  { sNo: 11, category: "FZ SERIES", modelCode: "BFH7", cc: "150CC", displayName: "YAMAHA FZS Version 4.0 DLX- NEW", exShowroom: 120982, insurance: 7668, extraFitting: 4999, rsaPp: 1139 },
  { sNo: 12, category: "FZ SERIES", modelCode: "BXP1/BXP2/BXP3", cc: "150CC", displayName: "YAMAHA FZS HYBRID STD-BLK, GREY,", exShowroom: 132170, insurance: 7916, extraFitting: 4999, rsaPp: 1139 },
  { sNo: 13, category: "FZ SERIES", modelCode: "BJEA/BJEB/BJEC", cc: "150CC", displayName: "YAMAHA FZS HYBRID STD-BLK, GREY,", exShowroom: 132170, insurance: 7916, extraFitting: 4999, rsaPp: 1139 },
  { sNo: 14, category: "FZ SERIES", modelCode: "BST1/BST3", cc: "150CC", displayName: "YAMAHA FZS HYBRID DLX- GREY, RACING BLUE", exShowroom: 142490, insurance: 8145, extraFitting: 4999, rsaPp: 1139 },
  { sNo: 15, category: "FZ SERIES", modelCode: "D705/D735", cc: "150CC", displayName: "FZ RAVE (MT2/SMX)", exShowroom: 126370, insurance: 7788, extraFitting: 4999, rsaPp: 1139 },
  { sNo: 16, category: "FZ SERIES", modelCode: "D531", cc: "150CC", displayName: "FZ X OBD SMX/ MDBPM1 (STD)", exShowroom: 127860, insurance: 7820, extraFitting: 4999, rsaPp: 1139 },
  { sNo: 17, category: "FZ SERIES", modelCode: "BXX1/BKH6", cc: "150CC", displayName: "FZX OBD II ARMADA", exShowroom: 133910, insurance: 7990, extraFitting: 4999, rsaPp: 1139 },
  { sNo: 18, category: "FZ SERIES", modelCode: "D521", cc: "155CC", displayName: "FZ X HYBRID", exShowroom: 147300, insurance: 8251, extraFitting: 4999, rsaPp: 1139 },
  // RETRO - 155 (4)
  { sNo: 19, category: "RETRO - 155", modelCode: "DD41", cc: "155CC", displayName: "XSR 155 BLUE", exShowroom: 151493, insurance: 12632, extraFitting: 3999, rsaPp: 1139 },
  { sNo: 20, category: "RETRO - 155", modelCode: "DD41", cc: "155CC", displayName: "XSR 155 RED", exShowroom: 159390, insurance: 12881, extraFitting: 3999, rsaPp: 1139 },
  { sNo: 21, category: "RETRO - 155", modelCode: "DD41", cc: "155CC", displayName: "XSR 155 SILVER", exShowroom: 163390, insurance: 12885, extraFitting: 3999, rsaPp: 1139 },
  { sNo: 22, category: "RETRO - 155", modelCode: "DD41", cc: "155CC", displayName: "XSR 155 GREEN & BLACK", exShowroom: 165390, insurance: 12955, extraFitting: 3999, rsaPp: 1139 },
  // SPORTS - 155 CC (4)
  { sNo: 23, category: "SPORTS - 155 CC", modelCode: "BXUB", cc: "155CC", displayName: "MT-15 V2 MGP Edition", exShowroom: 171200, insurance: 13088, extraFitting: 2141, rsaPp: 1139 },
  { sNo: 24, category: "SPORTS - 155 CC", modelCode: "BXUD", cc: "155CC", displayName: "MT15 OBD II DLX (GREY CYAN NEW)", exShowroom: 169700, insurance: 13054, extraFitting: 2141, rsaPp: 1139 },
  { sNo: 25, category: "SPORTS - 155 CC", modelCode: "BXUD", cc: "155CC", displayName: "MT15 OBD II (BLACK )", exShowroom: 168800, insurance: 13034, extraFitting: 2141, rsaPp: 1139 },
  { sNo: 26, category: "SPORTS - 155 CC", modelCode: "BXU3/ BXUC", cc: "155CC", displayName: "MT 15 DLX (BLK ORG,CYAN WHITE,VIOLET NEW)", exShowroom: 178920, insurance: 13266, extraFitting: 2141, rsaPp: 1139 },
  // RACING - 150CC (7)
  { sNo: 27, category: "RACING - 150CC", modelCode: "DM44/B0T5", cc: "150CC", displayName: "R15S OBDII", exShowroom: 162260, insurance: 12881, extraFitting: 2141, rsaPp: 1139 },
  { sNo: 28, category: "RACING - 150CC", modelCode: "DM45/DM4A", cc: "150CC", displayName: "YAMAHA R15 (VRC1/SMX/W.ORANGR) WO.QSH", exShowroom: 177940, insurance: 13245, extraFitting: 2141, rsaPp: 1139 },
  { sNo: 29, category: "RACING - 150CC", modelCode: "BPDE/BPDU", cc: "150CC", displayName: "YAMAHA R15 (BLACK GOLD)", exShowroom: 173590, insurance: 13299, extraFitting: 2141, rsaPp: 1139 },
  { sNo: 30, category: "RACING - 150CC", modelCode: "D6K1/DM46", cc: "150CC", displayName: "YAMAHA R15V4 (W.ORANGE/W.BLUE/R.BLUE)", exShowroom: 182590, insurance: 13317, extraFitting: 2141, rsaPp: 1139 },
  { sNo: 31, category: "RACING - 150CC", modelCode: "DM41/DM43", cc: "150CC", displayName: "YAMAHA R15M (METALIC GREY)", exShowroom: 193420, insurance: 13601, extraFitting: 2141, rsaPp: 1139 },
  { sNo: 32, category: "RACING - 150CC", modelCode: "BPDT", cc: "150CC", displayName: "R15 M ICONIC PERFORMANCE", exShowroom: 203630, insurance: 13837, extraFitting: 2141, rsaPp: 1139 },
  { sNo: 33, category: "RACING - 150CC", modelCode: "DM4B", cc: "150CC", displayName: "R15 M MOTO GP", exShowroom: 179140, insurance: 13272, extraFitting: 2141, rsaPp: 1139 },
  // SPORTS - SCOOTER (2)
  { sNo: 34, category: "SPORTS - SCOOTER", modelCode: "BLV3/ BLV7", cc: "150CC", displayName: "AEROX", exShowroom: 147820, insurance: 12549, extraFitting: 0, rsaPp: 1139 },
  { sNo: 35, category: "SPORTS - SCOOTER", modelCode: "BLV2/BLV8", cc: "150CC", displayName: "AEROX 155 S NEW KEY LESS", exShowroom: 151840, insurance: 12641, extraFitting: 0, rsaPp: 1139 },
  // ELECTRIC SCOOTER (2)
  { sNo: 36, category: "ELECTRIC SCOOTER", modelCode: "BWP3(010A)", cc: "4 KW", displayName: "EC-06(EV)", exShowroom: 169590, insurance: 8063, extraFitting: 0, rsaPp: 1139 },
  { sNo: 37, category: "ELECTRIC SCOOTER", modelCode: "DH71", cc: "6 KW", displayName: "AEROX E", exShowroom: 282390, insurance: 11120, extraFitting: 0, rsaPp: 1139 },
  // RACING - 200 CC (3)
  { sNo: 38, category: "RACING - 200 CC", modelCode: "BTA1", cc: "200CC", displayName: "R2 STANDARD", exShowroom: 232090, insurance: 14494, extraFitting: 0, rsaPp: 1139, maruthiLtRtOverride: 31026 },
  { sNo: 39, category: "RACING - 200 CC", modelCode: "BTA2", cc: "200CC", displayName: "R2 QUICK SHIFT", exShowroom: 241090, insurance: 14703, extraFitting: 0, rsaPp: 1139, maruthiLtRtOverride: 32106 },
  { sNo: 40, category: "RACING - 200 CC", modelCode: "D921", cc: "200CC", displayName: "R2 M", exShowroom: 254590, insurance: 15014, extraFitting: 0, rsaPp: 1139, maruthiLtRtOverride: 33726 },
];

function normalizeCat(raw?: string): string {
  const c = (raw || "OTHER").toUpperCase().replace(/\s*-\s*/g, " - ").replace(/\s+/g, " ").trim();
  if (c === "SPORTS - 155CC") return "SPORTS - 155 CC";
  if (c === "RACING - 150 CC") return "RACING - 150CC";
  if (c === "RACING - 200CC") return "RACING - 200 CC";
  return c;
}

export function computeMarginRow(row: MarginCatalogSeedRow): ComputedMarginRow {
  const cat = normalizeCat(row.category);
  const isEv = cat.includes("ELECTRIC") || row.displayName.toUpperCase().includes("(EV)") || row.modelCode.toUpperCase().includes("BWP3") || row.modelCode.toUpperCase().includes("DH71");
  const isScooter = !isEv && cat === "SCOOTER";
  const pct = isEv ? 0 : isScooter ? 0.1 : 0.12;
  const ex = Math.max(0, Math.round(Number(row.exShowroom) || 0));
  const ins = Math.max(0, Math.round(Number(row.insurance) || 0));
  const extra = Math.max(0, Math.round(Number(row.extraFitting) || 0));
  const rsa = Math.max(0, Math.round(Number(row.rsaPp) || (isScooter ? 917 : 1139)));

  const maruthiLtRt =
    ex <= 0
      ? 0
      : row.maruthiLtRtOverride !== undefined
      ? Math.round(row.maruthiLtRtOverride)
      : isEv
      ? 2500
      : Math.round(ex * pct + 4675);
  const onRoadPrice = ex <= 0 ? 0 : ex + maruthiLtRt + ins;
  const totalPrice = ex <= 0 ? 0 : onRoadPrice + extra + rsa;

  const margin4Pct = ex <= 0 ? 0 : Math.round(ex * 0.04);
  const marginBaseLtRt = ex <= 0 ? 0 : isEv ? 2500 : Math.round(ex * pct + 775);
  const ybcLtRt = ex <= 0 ? 0 : isEv ? 2500 : Math.round(ex * pct + 3075);
  const ybcExPlusLtRt = ex <= 0 ? 0 : ex + ybcLtRt;
  const margin70Pct = ex <= 0 ? 0 : Math.round(ex * 0.0476 * 0.7);
  const mainDealerWithTax = ex <= 0 ? 0 : Math.round(ex - margin4Pct + marginBaseLtRt + 850);
  const ybc70Net = ex <= 0 ? 0 : ybcExPlusLtRt - margin70Pct;
  const kandhili50Margin = ex <= 0 ? 0 : Math.round(ex * 0.0476 * 0.5);
  const kandhili50Net = ex <= 0 ? 0 : ybcExPlusLtRt - kandhili50Margin + ins;

  return {
    ...row,
    category: cat,
    exShowroom: ex,
    insurance: ins,
    extraFitting: extra,
    rsaPp: rsa,
    maruthiLtRt,
    onRoadPrice,
    totalPrice,
    margin4Pct,
    marginBaseLtRt,
    ybcLtRt,
    ybcExPlusLtRt,
    margin70Pct,
    mainDealerWithTax,
    ybc70Net,
    kandhili50Margin,
    kandhili50Net,
  };
}

/**
 * Subscribes live to MMC's `companies/maruthi-motors-yamaha/dealership_vehicles` catalog
 * so Inventory always reflects updates made in Admin Panel, falling back to 8-Dec-2026 seed data.
 */
export function subscribeMarginCatalogRows(
  onData: (rows: ComputedMarginRow[], source: "live" | "default") => void
): Unsubscribe {
  try {
    const colRef = collection(db, "companies", "maruthi-motors-yamaha", "dealership_vehicles");
    return onSnapshot(
      colRef,
      (snap) => {
        const live = snap.docs
          .map((d) => d.data() as Record<string, any>)
          .filter((d) => d.isActive !== false && (Number(d.exShowroom) || 0) > 0)
          .sort((a, b) => (Number(a.sNo) || 999) - (Number(b.sNo) || 999));

        if (live.length === 0) {
          onData(DEFAULT_MARGIN_CATALOG_2026_12_08.map(computeMarginRow), "default");
          return;
        }

        const mapped: ComputedMarginRow[] = live.map((d, i) =>
          computeMarginRow({
            sNo: Number(d.sNo) || i + 1,
            category: String(d.category || "SCOOTER"),
            modelCode: String(d.modelCode || "-"),
            cc: String(d.cc || "-"),
            displayName: String(d.description || [d.modelName, d.variantName].filter(Boolean).join(" ") || d.modelCode || "-"),
            exShowroom: Number(d.exShowroom) || 0,
            insurance: Number(d.insurance) || 0,
            extraFitting: Number(d.extraFitting) || 0,
            rsaPp: Number(d.rsaPp) || 0,
            maruthiLtRtOverride:
              d.maruthiLtRtOverride !== undefined && d.maruthiLtRtOverride !== null
                ? Number(d.maruthiLtRtOverride)
                : undefined,
          })
        );
        onData(mapped, "live");
      },
      () => {
        onData(DEFAULT_MARGIN_CATALOG_2026_12_08.map(computeMarginRow), "default");
      }
    );
  } catch {
    onData(DEFAULT_MARGIN_CATALOG_2026_12_08.map(computeMarginRow), "default");
    return () => {};
  }
}

function fmtNum(n: number): string {
  return Math.round(n || 0).toLocaleString("en-IN");
}

function groupByCat(rows: ComputedMarginRow[]) {
  const order = new Map(MARGIN_CATEGORY_ORDER.map((c, i) => [normalizeCat(c), i]));
  const map = new Map<string, ComputedMarginRow[]>();
  rows.forEach((r) => {
    const key = normalizeCat(r.category);
    const list = map.get(key) || [];
    list.push(r);
    map.set(key, list);
  });
  return Array.from(map.entries()).sort(([a], [b]) => (order.get(a) ?? 99) - (order.get(b) ?? 99));
}

export function exportInvMarginPricePdf(rows: ComputedMarginRow[], dateLabel = MARGIN_EFFECTIVE_DATE): void {
  const grouped = groupByCat(rows);
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const pw = doc.internal.pageSize.getWidth();
  const margin = 8;

  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.35);
  doc.rect(margin, 7, pw - margin * 2, 10);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text("YAMAHA TAMIL NADU ON ROAD PRICE", pw / 2, 13.7, { align: "center" });

  const body: any[] = [];
  grouped.forEach(([cat, items]) => {
    body.push([
      {
        content: cat,
        colSpan: 11,
        styles: { fillColor: [254, 240, 138], textColor: [15, 23, 42], fontStyle: "bold", halign: "center", fontSize: 6.5, cellPadding: 1 },
      },
    ]);
    items.forEach((r) => {
      body.push([r.sNo, r.modelCode, r.cc, r.displayName, r.exShowroom, r.maruthiLtRt, r.insurance, fmtNum(r.onRoadPrice), r.extraFitting, r.rsaPp, fmtNum(r.totalPrice)]);
    });
  });

  autoTable(doc, {
    startY: 18,
    head: [["S.No", "Model Code", "CC", "BS6 / Model & Variant", "Ex Showroom", "(Mandatory -\nLT/RT + HSRP)\nProcessing Fee", "Five Year\nInsurance +\nProcessing Fee", "On Road\nPrice", "OPTIONAL\nEXTRA FITTING\n+ CHARGES", "Optional\nRSA and PP\n(555+777)", "TOTAL"]],
    body,
    margin: { left: margin, right: margin, bottom: 14 },
    theme: "grid",
    styles: { fontSize: 6.4, cellPadding: 1.05, valign: "middle", textColor: [15, 23, 42], lineColor: [71, 85, 105], lineWidth: 0.15 },
    headStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: "bold", halign: "center", fontSize: 6, cellPadding: 1.2 },
    columnStyles: {
      0: { cellWidth: 10, halign: "center" },
      1: { cellWidth: 28, halign: "center" },
      2: { cellWidth: 14, halign: "center" },
      3: { cellWidth: 79, halign: "left" },
      4: { cellWidth: 22, halign: "right" },
      5: { cellWidth: 22, halign: "right" },
      6: { cellWidth: 22, halign: "right" },
      7: { cellWidth: 24, halign: "right", fontStyle: "bold", fillColor: [239, 246, 255] },
      8: { cellWidth: 22, halign: "right" },
      9: { cellWidth: 18, halign: "right" },
      10: { cellWidth: 20, halign: "right", fontStyle: "bold", fillColor: [220, 252, 231] },
    },
  });

  const endY = Math.min(((doc as any).lastAutoTable?.finalY || 190) + 4, 200);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.5);
  doc.text(`On Road Price w.e.f. ${dateLabel}`, margin, endY);
  doc.setFont("helvetica", "normal");
  doc.text("# Mandatory accessories include Helmet, Mirrors. HSRP is charged separately Rs.400/-  |  3 Years Extended Warranty: Rs.777/- (Motorcycles), Rs.555/- (Scooters)", pw - margin, endY, { align: "right" });

  doc.save(`MARGIN_PRICE_${dateLabel.replace(/[\/]/g, ".")}.pdf`);
}

export function exportInvYbcMarginPdf(rows: ComputedMarginRow[], dateLabel = MARGIN_EFFECTIVE_DATE): void {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const pw = doc.internal.pageSize.getWidth();
  const margin = 8;

  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.35);
  doc.rect(margin, 7, pw - margin * 2, 10);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text("YAMAHA TAMIL NADU MARGIN PRICE FOR SUB DEALER", pw / 2, 13.7, { align: "center" });

  autoTable(doc, {
    startY: 18,
    head: [
      [
        { content: "S.No", rowSpan: 2, styles: { valign: "middle" } },
        { content: "Model Code", rowSpan: 2, styles: { valign: "middle" } },
        { content: "CC", rowSpan: 2, styles: { valign: "middle" } },
        { content: dateLabel, rowSpan: 2, styles: { valign: "middle" } },
        { content: "Ex Showroom", rowSpan: 2, styles: { valign: "middle" } },
        { content: "LTRT for\nYBC", rowSpan: 2, styles: { valign: "middle" } },
        { content: "With Tax", rowSpan: 2, styles: { valign: "middle" } },
        { content: "Margin", styles: { fillColor: [254, 240, 138] } },
        { content: "YBC", rowSpan: 2, styles: { valign: "middle", fillColor: [220, 252, 231] } },
      ],
      [{ content: "70%", styles: { fillColor: [254, 240, 138] } }],
    ],
    body: rows.map((r) => [r.sNo, r.modelCode, r.cc, r.displayName, r.exShowroom, r.ybcLtRt, r.ybcExPlusLtRt, r.margin70Pct, r.ybc70Net]),
    margin: { left: margin, right: margin, bottom: 16 },
    theme: "grid",
    styles: { fontSize: 6.8, cellPadding: 1.05, valign: "middle", textColor: [15, 23, 42], lineColor: [71, 85, 105], lineWidth: 0.15 },
    headStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: "bold", halign: "center", fontSize: 6.8, cellPadding: 1.2 },
    columnStyles: {
      0: { cellWidth: 12, halign: "center" },
      1: { cellWidth: 32, halign: "center" },
      2: { cellWidth: 18, halign: "center" },
      3: { cellWidth: 109, halign: "left" },
      4: { cellWidth: 25, halign: "right" },
      5: { cellWidth: 21, halign: "right" },
      6: { cellWidth: 22, halign: "right" },
      7: { cellWidth: 20, halign: "right", fillColor: [254, 249, 195] },
      8: { cellWidth: 22, halign: "right", fontStyle: "bold", fillColor: [220, 252, 231] },
    },
  });

  const endY = Math.min(((doc as any).lastAutoTable?.finalY || 190) + 4, 198);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6);
  doc.text(FOOTNOTE_1, pw / 2, endY, { align: "center" });
  doc.text(FOOTNOTE_2, pw / 2, endY + 3.2, { align: "center" });

  doc.save(`YBC_MARGIN_${dateLabel.replace(/[\/]/g, ".")}.pdf`);
}

export function exportInvFullMarginPdf(rows: ComputedMarginRow[], dateLabel = MARGIN_EFFECTIVE_DATE): void {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const pw = doc.internal.pageSize.getWidth();
  const margin = 6;

  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.35);
  doc.rect(margin, 7, pw - margin * 2, 10);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text("YAMAHA TAMIL NADU MARGIN PRICE FOR SUB DEALER", pw / 2, 13.7, { align: "center" });

  autoTable(doc, {
    startY: 18,
    head: [
      [
        { content: "S.No", rowSpan: 2, styles: { valign: "middle" } },
        { content: "Model Code", rowSpan: 2, styles: { valign: "middle" } },
        { content: "CC", rowSpan: 2, styles: { valign: "middle" } },
        { content: dateLabel, rowSpan: 2, styles: { valign: "middle" } },
        { content: "EX\nSHOWROOM", rowSpan: 2, styles: { valign: "middle" } },
        { content: "4%\nMargin", rowSpan: 2, styles: { valign: "middle" } },
        { content: "LTRT", rowSpan: 2, styles: { valign: "middle" } },
        { content: "LTRT for\nYBC", rowSpan: 2, styles: { valign: "middle" } },
        { content: "With\nTax", rowSpan: 2, styles: { valign: "middle" } },
        { content: "Margin" },
        { content: "MAIN\nDEALER" },
        { content: "YBC", styles: { fillColor: [220, 252, 231] } },
        { content: "kandhili" },
        { content: "INSURANCE", rowSpan: 2, styles: { valign: "middle" } },
        { content: "KANDHILI", styles: { fillColor: [254, 243, 199] } },
      ],
      ["70%", "WITH TAX", { content: "70%", styles: { fillColor: [220, 252, 231] } }, "50%", { content: "50%", styles: { fillColor: [254, 243, 199] } }],
    ],
    body: rows.map((r) => [r.sNo, r.modelCode, r.cc, r.displayName, r.exShowroom, r.margin4Pct, r.marginBaseLtRt, r.ybcLtRt, r.ybcExPlusLtRt, r.margin70Pct, r.mainDealerWithTax, r.ybc70Net, r.kandhili50Margin, r.insurance, r.kandhili50Net]),
    margin: { left: margin, right: margin, bottom: 16 },
    theme: "grid",
    styles: { fontSize: 6.1, cellPadding: 0.95, valign: "middle", textColor: [15, 23, 42], lineColor: [71, 85, 105], lineWidth: 0.14 },
    headStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: "bold", halign: "center", fontSize: 5.9, cellPadding: 1.0 },
    columnStyles: {
      0: { cellWidth: 9, halign: "center" },
      1: { cellWidth: 25, halign: "center" },
      2: { cellWidth: 12, halign: "center" },
      3: { cellWidth: 67, halign: "left" },
      4: { cellWidth: 18, halign: "right" },
      5: { cellWidth: 14, halign: "right" },
      6: { cellWidth: 14, halign: "right" },
      7: { cellWidth: 15, halign: "right" },
      8: { cellWidth: 16, halign: "right" },
      9: { cellWidth: 14, halign: "right" },
      10: { cellWidth: 18, halign: "right", fontStyle: "bold", fillColor: [239, 246, 255] },
      11: { cellWidth: 17, halign: "right", fontStyle: "bold", fillColor: [220, 252, 231] },
      12: { cellWidth: 14, halign: "right" },
      13: { cellWidth: 15, halign: "right" },
      14: { cellWidth: 17, halign: "right", fontStyle: "bold", fillColor: [254, 243, 199] },
    },
  });

  const endY = Math.min(((doc as any).lastAutoTable?.finalY || 190) + 4, 198);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(5.9);
  doc.text(FOOTNOTE_1, pw / 2, endY, { align: "center" });
  doc.text(FOOTNOTE_2, pw / 2, endY + 3.2, { align: "center" });

  doc.save(`MARGIN_${dateLabel.replace(/[\/]/g, ".")}.pdf`);
}

export function exportInvMarginWorkbookExcel(rows: ComputedMarginRow[], dateLabel = MARGIN_EFFECTIVE_DATE): void {
  const wb = XLSX.utils.book_new();
  const s1 = XLSX.utils.aoa_to_sheet([
    ["YAMAHA TAMIL NADU ON ROAD PRICE", `w.e.f. ${dateLabel}`],
    ["S.No", "Category", "Model Code", "CC", "BS6 / Model & Variant", "Ex Showroom", "LT/RT + HSRP", "5-Yr Insurance", "On Road Price", "Extra Fitting", "RSA & PP", "TOTAL"],
    ...rows.map((r) => [r.sNo, r.category, r.modelCode, r.cc, r.displayName, r.exShowroom, r.maruthiLtRt, r.insurance, r.onRoadPrice, r.extraFitting, r.rsaPp, r.totalPrice]),
  ]);
  s1["!cols"] = [{ wch: 6 }, { wch: 18 }, { wch: 18 }, { wch: 8 }, { wch: 42 }, { wch: 13 }, { wch: 13 }, { wch: 13 }, { wch: 14 }, { wch: 13 }, { wch: 10 }, { wch: 14 }];
  XLSX.utils.book_append_sheet(wb, s1, "MARUTHI PRICE");

  const s2 = XLSX.utils.aoa_to_sheet([
    ["YAMAHA TAMIL NADU MARGIN PRICE FOR SUB DEALER", dateLabel],
    ["S.No", "Model Code", "CC", "Model", "Ex Showroom", "LTRT for YBC", "With Tax", "Margin 70%", "YBC"],
    ...rows.map((r) => [r.sNo, r.modelCode, r.cc, r.displayName, r.exShowroom, r.ybcLtRt, r.ybcExPlusLtRt, r.margin70Pct, r.ybc70Net]),
  ]);
  s2["!cols"] = [{ wch: 6 }, { wch: 18 }, { wch: 8 }, { wch: 42 }, { wch: 13 }, { wch: 13 }, { wch: 13 }, { wch: 13 }, { wch: 13 }];
  XLSX.utils.book_append_sheet(wb, s2, "Margin YBC");

  const s3 = XLSX.utils.aoa_to_sheet([
    ["YAMAHA TAMIL NADU MARGIN PRICE FOR SUB DEALER (FULL)", dateLabel],
    ["S.No", "Model Code", "CC", "Model", "Ex Showroom", "4% Margin", "LTRT", "LTRT for YBC", "With Tax", "Margin 70%", "Main Dealer With Tax", "YBC 70%", "Kandhili 50%", "Insurance", "Kandhili Net 50%"],
    ...rows.map((r) => [r.sNo, r.modelCode, r.cc, r.displayName, r.exShowroom, r.margin4Pct, r.marginBaseLtRt, r.ybcLtRt, r.ybcExPlusLtRt, r.margin70Pct, r.mainDealerWithTax, r.ybc70Net, r.kandhili50Margin, r.insurance, r.kandhili50Net]),
  ]);
  s3["!cols"] = [{ wch: 6 }, { wch: 18 }, { wch: 8 }, { wch: 42 }, { wch: 13 }, { wch: 12 }, { wch: 12 }, { wch: 13 }, { wch: 13 }, { wch: 12 }, { wch: 18 }, { wch: 13 }, { wch: 13 }, { wch: 13 }, { wch: 16 }];
  XLSX.utils.book_append_sheet(wb, s3, "MARGIN");

  XLSX.writeFile(wb, `Yamaha_Margin_Reports_${dateLabel.replace(/[\/]/g, ".")}.xlsx`);
}

