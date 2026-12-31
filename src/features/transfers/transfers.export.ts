import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { getBranchById } from "@/core/config";
import type { SubDealerRecord } from "@/features/ybc-registry";
import { exportMultiSheetExcel, exportSingleSheetExcel } from "@/shared/utils/excelExport";
import {
  exportTablePdf,
  formatPdfInr,
  getLastPdfY,
} from "@/shared/utils/pdfExport";
import { SprintTransferRecord } from "./transfers.schema";

const MMC_COMPANY_DETAILS = {
  name: "MARUTHI MOTORS",
  subtitle: "Authorized Main Dealer - India Yamaha Motor Pvt. Ltd.",
  addressLine1: "1/10,Vaniyambadi Main Road,",
  addressLine2: "Don Bosco Nagar,",
  addressLine3: "Tirupattur, Pin Code: 635601",
  address: "1/10, Vaniyambadi Main Road, Don Bosco Nagar, Tirupattur, Pin Code: 635601",
  gstin: "33AHFPA3257M1ZH",
  state: "33 (Tamil Nadu)",
  phone: "8870883336",
  email: "maruthiyamaha2003@gmail.com",
};

function formatDateDMY(raw?: string): string {
  if (!raw) return "-";
  const d = raw.slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(d)) {
    const [y, m, day] = d.split("-");
    return `${day}-${m}-${y}`;
  }
  return d;
}

interface GroupedTransferLine {
  vehicleModel: string;
  chassisNos: string[];
  engineNos: string[];
  color: string;
  qty: number;
  rate: number;
  gross: number;
}

function groupTransferItemsForPrint(t: SprintTransferRecord): GroupedTransferLine[] {
  const map = new Map<string, GroupedTransferLine>();
  t.items.forEach((it) => {
    const rate = Math.round(getItemYbcPrice(it) * 100) / 100;
    const modelLabel = `${(it.modelCode || "").trim()} ${(it.modelName || "").trim()}`.trim();
    const color = (it.colorName || "-").trim().toUpperCase();
    const key = `${modelLabel.toUpperCase()}__${color}__${rate.toFixed(2)}`;

    const existing = map.get(key) || {
      vehicleModel: modelLabel,
      chassisNos: [],
      engineNos: [],
      color,
      qty: 0,
      rate,
      gross: 0,
    };
    existing.chassisNos.push((it.chassisNumber || "").trim());
    existing.engineNos.push((it.engineNumber || "-").trim());
    existing.qty += 1;
    existing.gross = Math.round(existing.qty * existing.rate * 100) / 100;
    map.set(key, existing);
  });
  return Array.from(map.values());
}

function formatDestinationLabel(t: SprintTransferRecord): string {
  if (t.transferType === "BRANCH_TO_BRANCH") {
    return `${t.toBranchName || "Branch"}${t.isRemoteTarget ? " (Remote DB)" : ""}`;
  }
  return t.toSubDealerName || "Dealer";
}

function resolveTransferParties(
  t: SprintTransferRecord,
  subDealers: SubDealerRecord[] = []
) {
  const fromBranch = getBranchById(t.fromBranchId);
  const fromAddress = t.fromBranchAddress || fromBranch?.address || MMC_COMPANY_DETAILS.address;
  const fromPhone = t.fromBranchPhone || fromBranch?.phone || MMC_COMPANY_DETAILS.phone;

  if (t.transferType === "BRANCH_TO_BRANCH") {
    const toBranch = t.toBranchId ? getBranchById(t.toBranchId) : null;
    return {
      fromName: `${MMC_COMPANY_DETAILS.name}`,
      fromSub: `${t.fromBranchName} (${t.fromBranchCode})`,
      fromAddress,
      fromPhone,
      toLabel: "RECEIVING BRANCH",
      toName: formatDestinationLabel(t),
      toCode: t.toBranchCode || toBranch?.branchCode || "",
      toAddress: t.toBranchAddress || toBranch?.address || toBranch?.city || "-",
      toContact: "",
      toPhone: t.toBranchPhone || toBranch?.phone || "-",
      toExtra: t.isRemoteTarget ? "Remote DB Target" : "Own Dealership Branch",
    };
  }

  const matchedDealer = subDealers.find(
    (d) =>
      (t.toSubDealerId && d.subDealerId === t.toSubDealerId) ||
      (t.toSubDealerCode && d.dealerCode === t.toSubDealerCode)
  );
  const addressParts = [
    t.toSubDealerAddress || matchedDealer?.address,
    t.toSubDealerCity || matchedDealer?.city,
    (t.toSubDealerRtoZone || matchedDealer?.rtoZone)
      ? `RTO: ${t.toSubDealerRtoZone || matchedDealer?.rtoZone}`
      : "",
  ].filter(Boolean);

  return {
    fromName: MMC_COMPANY_DETAILS.name,
    fromSub: `${t.fromBranchName} (${t.fromBranchCode})`,
    fromAddress,
    fromPhone,
    toLabel: t.transferType === "SUB_DEALER" ? "YBC SUB-DEALER DETAILS" : "DEALER DETAILS",
    toName: t.toSubDealerName || matchedDealer?.dealerName || "Dealer",
    toCode: t.toSubDealerCode || matchedDealer?.dealerCode || "",
    toAddress: addressParts.length > 0 ? addressParts.join(", ") : "-",
    toContact: t.toSubDealerContactPerson || matchedDealer?.contactPerson || "-",
    toPhone: t.toSubDealerMobile || matchedDealer?.mobile || "-",
    toExtra: t.transferType === "SUB_DEALER" ? "YBC Sub-Dealer Account" : "External Dealer",
  };
}

function getItemYbcPrice(it: SprintTransferRecord["items"][number]): number {
  if (typeof it.ybcPrice === "number" && Number.isFinite(it.ybcPrice)) return it.ybcPrice;
  return Number(it.wholesaleRate) || 0;
}

export async function downloadTransferChallanPdf(
  t: SprintTransferRecord,
  subDealers: SubDealerRecord[] = []
): Promise<void> {
  // Portrait A4 matching client VEHICLE STOCK TRANSFERS sample (210 x 297 mm)
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const parties = resolveTransferParties(t, subDealers);
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 10;
  const contentWidth = pageWidth - margin * 2;
  const groupedRows = groupTransferItemsForPrint(t);
  const totalYbcValue = Math.round(groupedRows.reduce((s, r) => s + r.gross, 0) * 100) / 100;
  const totalQty = groupedRows.reduce((s, r) => s + r.qty, 0) || t.totalQuantity;
  const dateDmy = formatDateDMY(t.dispatchDate);

  let y = margin;

  // Outer header box
  doc.setDrawColor(30, 41, 59);
  doc.setLineWidth(0.35);
  doc.rect(margin, y, contentWidth, 27);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.2);
  doc.setTextColor(15, 23, 42);
  doc.text(`Mobile: ${MMC_COMPANY_DETAILS.phone}`, pageWidth - margin - 14, y + 6, {
    align: "right",
  });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.text(MMC_COMPANY_DETAILS.name, pageWidth / 2, y + 8, { align: "center" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text(MMC_COMPANY_DETAILS.addressLine1, pageWidth / 2, y + 13.5, { align: "center" });
  doc.text(MMC_COMPANY_DETAILS.addressLine2, pageWidth / 2, y + 18, { align: "center" });
  doc.text(MMC_COMPANY_DETAILS.addressLine3, pageWidth / 2, y + 23, { align: "center" });
  doc.setFontSize(8.2);
  doc.text(`GST: ${MMC_COMPANY_DETAILS.gstin}`, pageWidth - margin - 14, y + 23, {
    align: "right",
  });

  y += 27;

  // Title banner
  doc.rect(margin, y, contentWidth, 9);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("VEHICLE STOCK TRANSFERS", pageWidth / 2, y + 6.3, { align: "center" });
  y += 9;

  // Two-column From/To & ST Metadata box
  const metaH = 34;
  doc.rect(margin, y, contentWidth, metaH);
  const leftColW = contentWidth * 0.56;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.2);
  doc.text("From Branch:", margin + 2.5, y + 6);
  doc.setFont("helvetica", "normal");
  const fromBranchUpper = (t.fromBranchName || "TIRUPATTUR").toUpperCase();
  doc.text(fromBranchUpper, margin + 2.5, y + 11.5);
  doc.text(`${fromBranchUpper} Loc`, margin + 35, y + 11.5);

  doc.setFont("helvetica", "bold");
  doc.text("To Branch:", margin + 2.5, y + 19.5);
  doc.setFont("helvetica", "normal");
  doc.text(parties.toName.toUpperCase(), margin + 2.5, y + 25, { maxWidth: leftColW - 40 });
  doc.text(
    `Mob : ${parties.toPhone && parties.toPhone !== "-" ? parties.toPhone : ""}`,
    margin + 52,
    y + 19.5
  );
  if (parties.toAddress && parties.toAddress !== "-") {
    doc.setFontSize(7);
    doc.setTextColor(71, 85, 105);
    doc.text(parties.toAddress, margin + 2.5, y + 30.2, { maxWidth: leftColW - 6 });
    doc.setTextColor(15, 23, 42);
    doc.setFontSize(8.2);
  }

  // Right side metadata rows
  const rxLabel = margin + leftColW + 4;
  const rxVal = rxLabel + 25;
  const metaRows: [string, string][] = [
    ["ST No.", t.challanNumber],
    ["DATE", dateDmy],
    ["Ref. No.", t.vehicleRegNo || ""],
    ["Ref. Date", dateDmy],
    ["Remarks", t.remarks || "STOCK TRANSFER"],
  ];
  metaRows.forEach(([label, val], idx) => {
    const ry = y + 6 + idx * 5.8;
    doc.setFont("helvetica", "bold");
    doc.text(label, rxLabel, ry);
    doc.setFont("helvetica", "normal");
    doc.text(`: ${val}`, rxVal, ry, { maxWidth: contentWidth - (rxVal - margin) - 2 });
  });

  y += metaH + 3;

  // Grouped VEHICLE STOCK TRANSFERS table (sum of column widths = 190 mm)
  autoTable(doc, {
    startY: y,
    showHead: "everyPage",
    head: [["RNo", "VehicleModel", "ChassisNos", "EngineNos", "Color", "Qty", "Rate", "Gross"]],
    body: groupedRows.map((row, idx) => [
      String(idx + 1),
      row.vehicleModel,
      row.chassisNos.join(",\n"),
      row.engineNos.join(",\n"),
      row.color,
      row.qty.toFixed(2),
      row.rate.toFixed(2),
      row.gross.toFixed(2),
    ]),
    margin: { left: margin, right: margin, bottom: 38 },
    theme: "grid",
    styles: {
      fontSize: 7.4,
      cellPadding: 1.8,
      valign: "top",
      textColor: [15, 23, 42],
      lineColor: [30, 41, 59],
      lineWidth: 0.2,
      overflow: "linebreak",
    },
    headStyles: {
      fillColor: [255, 255, 255],
      textColor: [15, 23, 42],
      fontStyle: "bold",
      lineColor: [30, 41, 59],
      lineWidth: 0.25,
      halign: "left",
      valign: "middle",
      fontSize: 7.6,
    },
    columnStyles: {
      0: { cellWidth: 9, halign: "center" },
      1: { cellWidth: 36 },
      2: { cellWidth: 40, fontSize: 6.9 },
      3: { cellWidth: 31, fontSize: 6.9 },
      4: { cellWidth: 20 },
      5: { cellWidth: 14, halign: "right" },
      6: { cellWidth: 19, halign: "right" },
      7: { cellWidth: 21, halign: "right", fontStyle: "bold" },
    },
  });

  // Ensure table bottom visually extends nicely like the sample voucher when short
  const tableEndY = getLastPdfY(doc, y + 60);
  const minTableBottom = Math.min(pageHeight - 52, Math.max(tableEndY, y + 95));
  if (minTableBottom > tableEndY) {
    const colXs = [margin, margin + 9, margin + 45, margin + 85, margin + 116, margin + 136, margin + 150, margin + 169, margin + 190];
    doc.setDrawColor(30, 41, 59);
    doc.setLineWidth(0.2);
    colXs.forEach((cx) => doc.line(cx, tableEndY, cx, minTableBottom));
    doc.line(margin, minTableBottom, margin + contentWidth, minTableBottom);
  }

  let footY = minTableBottom + 3;
  const footBlockH = 30;
  if (footY + footBlockH > pageHeight - 8) {
    doc.addPage();
    footY = margin + 4;
  }

  // Footer Totals & Signatures box matching sample PDF
  doc.setDrawColor(30, 41, 59);
  doc.setLineWidth(0.25);
  doc.rect(margin, footY, contentWidth, footBlockH);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.2);
  doc.text(`Remarks: ${t.remarks || "STOCK TRANSFER"}`, margin + 2.5, footY + 6, {
    maxWidth: 112,
  });
  doc.setFont("helvetica", "bold");
  doc.text(`Qty: ${totalQty.toFixed(2)}`, margin + 138, footY + 6);
  doc.text(totalYbcValue.toFixed(2), margin + contentWidth - 2.5, footY + 6, { align: "right" });

  // Signature area grid (bottom half of footer box)
  const sigTop = footY + 14;
  const sigMid = footY + 21.5;
  const sigBoxLeft = margin + contentWidth * 0.48;
  const sigValSplit = margin + contentWidth * 0.72;

  doc.setLineWidth(0.2);
  doc.line(sigBoxLeft, sigTop, margin + contentWidth, sigTop);
  doc.line(sigBoxLeft, sigMid, margin + contentWidth, sigMid);
  doc.line(sigBoxLeft, sigTop, sigBoxLeft, footY + footBlockH);
  doc.line(sigValSplit, sigTop, sigValSplit, footY + footBlockH);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.2);
  doc.text("Goods Delivered by Signature", margin + 2.5, sigTop + 5);
  doc.text("Full Name", margin + 2.5, sigMid + 5.5);

  doc.text("Goods Received by Signature", sigBoxLeft + 2.5, sigTop + 5);
  doc.text("Full Name", sigBoxLeft + 2.5, sigMid + 5.5);

  if (t.receivedBy) {
    doc.setFont("helvetica", "bold");
    doc.text(t.receivedBy, sigValSplit + 2.5, sigMid + 5.5, { maxWidth: 48 });
  }

  doc.save(`${t.challanNumber.replace(/[/\\]/g, "_")}.pdf`);
}

export function downloadTransferChallanExcel(
  t: SprintTransferRecord,
  subDealers: SubDealerRecord[] = []
): void {
  const parties = resolveTransferParties(t, subDealers);
  const totalYbcValue = t.items.reduce((s, it) => s + getItemYbcPrice(it), 0);
  exportMultiSheetExcel(`${t.challanNumber.replace(/[/\\]/g, "_")}.xlsx`, [
    {
      name: "Challan Summary",
      headers: [
        "Challan No",
        "Transfer Type",
        "MM Company Name",
        "MM GSTIN",
        "From Branch",
        "From Address",
        "From Phone",
        "Destination Name",
        "Destination Code",
        "Destination Address",
        "Contact Person",
        "Contact Phone",
        "Remote Sync",
        "MMC Sync Flag",
        "Status",
        "Dispatch Date",
        "Dispatched By",
        "Received By",
        "Units",
        "Total YBC / Transfer Value",
        "Transporter",
        "Vehicle Reg No",
      ],
      rows: [
        [
          t.challanNumber,
          t.transferType,
          MMC_COMPANY_DETAILS.name,
          MMC_COMPANY_DETAILS.gstin,
          t.fromBranchName,
          parties.fromAddress,
          parties.fromPhone,
          parties.toName,
          parties.toCode,
          parties.toAddress,
          parties.toContact,
          parties.toPhone,
          t.remoteSyncStatus,
          t.syncToMmc ? "YES" : "NO",
          t.status,
          t.dispatchDate,
          t.dispatchedBy,
          t.receivedBy || "",
          t.totalQuantity,
          totalYbcValue || t.wholesaleTotalAmount,
          t.transporterName || "",
          t.vehicleRegNo || "",
        ],
      ],
    },
    {
      name: "Dispatched Vehicles",
      headers: [
        "S.No",
        "Challan No",
        "Chassis No (VIN)",
        "Engine No",
        "Model Code",
        "Model Name",
        "Color",
        "Purchase Cost",
        "YBC Price",
        "Item Status",
      ],
      rows: t.items.map((it, idx) => [
        idx + 1,
        t.challanNumber,
        it.chassisNumber,
        it.engineNumber,
        it.modelCode,
        it.modelName,
        it.colorName,
        it.purchaseRate,
        getItemYbcPrice(it),
        it.itemStatus,
      ]),
    },
  ]);
}

export function downloadTransfersRegisterExcel(transfers: SprintTransferRecord[]): void {
  const headers = [
    "Challan No",
    "Transfer Type",
    "From Branch",
    "Destination",
    "Remote Sync",
    "Units",
    "YBC / Transfer Total",
    "Status",
    "Dispatch Date",
    "Received Date",
  ];
  const rows = transfers.map((t) => [
    t.challanNumber,
    t.transferType,
    t.fromBranchName,
    formatDestinationLabel(t),
    t.remoteSyncStatus,
    t.totalQuantity,
    t.wholesaleTotalAmount,
    t.status,
    t.dispatchDate,
    t.receivedAt ? t.receivedAt.split("T")[0] : "",
  ]);
  exportSingleSheetExcel(
    `MMC_Stock_Transfers_${new Date().toISOString().split("T")[0]}.xlsx`,
    "Transfers Register",
    headers,
    rows
  );
}

export async function downloadTransfersRegisterPdf(
  transfers: SprintTransferRecord[],
  branchLabel: string = "All Locations"
): Promise<void> {
  const totalUnits = transfers.reduce((s, t) => s + (t.totalQuantity || 0), 0);
  const inTransitCount = transfers.filter((t) => t.status === "IN_TRANSIT").length;

  await exportTablePdf({
    fileName: `MMC_Stock_Transfers_${new Date().toISOString().split("T")[0]}.pdf`,
    title: "Stock Transfers & Dispatch Register",
    subtitle: `Scope: ${branchLabel}`,
    orientation: "landscape",
    meta: [
      { label: "Total Challans", value: String(transfers.length) },
      { label: "In-Transit Challans", value: String(inTransitCount) },
      { label: "Total Units Moved", value: String(totalUnits) },
      { label: "Branch Scope", value: branchLabel },
    ],
    headers: [
      "S.No",
      "Challan No",
      "Type",
      "From Branch",
      "Destination",
      "Units",
      "YBC / Transfer Value",
      "Status",
      "Dispatch Date",
    ],
    rows: transfers.map((t, idx) => [
      idx + 1,
      t.challanNumber,
      t.transferType,
      t.fromBranchName,
      formatDestinationLabel(t),
      t.totalQuantity,
      formatPdfInr(t.wholesaleTotalAmount),
      t.status,
      t.dispatchDate || "-",
    ]),
    columnStyles: {
      0: { halign: "center" },
      5: { halign: "center" },
      6: { halign: "right", fontStyle: "bold" },
    },
  });
}
