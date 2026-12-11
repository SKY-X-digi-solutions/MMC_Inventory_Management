import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { exportMultiSheetExcel, exportSingleSheetExcel } from "@/shared/utils/excelExport";
import {
  drawMmcPdfHeader,
  exportTablePdf,
  formatPdfInr,
  getLastPdfY,
  stampPdfFooters,
} from "@/shared/utils/pdfExport";
import { SprintTransferRecord } from "./transfers.schema";

function formatDestinationLabel(t: SprintTransferRecord): string {
  if (t.transferType === "BRANCH_TO_BRANCH") {
    return `${t.toBranchName || "Branch"}${t.isRemoteTarget ? " (Remote DB)" : ""}`;
  }
  return t.toSubDealerName || "Dealer";
}

export async function downloadTransferChallanPdf(
  t: SprintTransferRecord
): Promise<void> {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const destLabel = formatDestinationLabel(t);

  const startY = await drawMmcPdfHeader(
    doc,
    `Stock Transfer Delivery Challan - ${t.challanNumber}`,
    `Dispatch Date: ${t.dispatchDate}`,
    [
      { label: "Challan Number", value: t.challanNumber },
      { label: "Transfer Type", value: t.transferType.replace(/_/g, " ") },
      { label: "From Branch", value: `${t.fromBranchName} (${t.fromBranchCode})` },
      { label: "Destination", value: destLabel },
    ]
  );

  let y = startY;
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 12;
  const summaryGap = 4;
  const summaryWidth = (pageWidth - margin * 2 - summaryGap) / 2;

  const drawSummaryBox = (
    x: number,
    boxY: number,
    label: string,
    value: string,
    accent: [number, number, number]
  ) => {
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, boxY, summaryWidth, 13, 1.5, 1.5, "FD");
    doc.setFillColor(accent[0], accent[1], accent[2]);
    doc.rect(x, boxY, 2.2, 13, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text(label.toUpperCase(), x + 5, boxY + 4.5);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text(value, x + 5, boxY + 9.5, { maxWidth: summaryWidth - 8 });
  };

  drawSummaryBox(margin, y, "Status", t.status, [37, 99, 235]);
  drawSummaryBox(
    margin + summaryWidth + summaryGap,
    y,
    "MMC Branch Sync",
    t.syncToMmc ? "Eligible (Own Branch)" : "No (Dealer Folder)",
    [16, 185, 129]
  );
  y += 17;

  drawSummaryBox(margin, y, "Dispatched Units", String(t.totalQuantity), [245, 158, 11]);
  drawSummaryBox(
    margin + summaryWidth + summaryGap,
    y,
    "Challan Value",
    formatPdfInr(t.wholesaleTotalAmount),
    [37, 99, 235]
  );
  y += 17;

  if (t.transporterName || t.vehicleRegNo || t.driverPhone) {
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(margin, y, pageWidth - margin * 2, 13, 1.5, 1.5, "FD");
    const transportItems = [
      ["Transporter", t.transporterName || "-"],
      ["Truck / Vehicle", t.vehicleRegNo || "-"],
      ["Driver Phone", t.driverPhone || "-"],
    ] as const;
    transportItems.forEach(([label, value], index) => {
      const boxWidth = (pageWidth - margin * 2) / transportItems.length;
      const x = margin + index * boxWidth;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7);
      doc.setTextColor(100, 116, 139);
      doc.text(label.toUpperCase(), x + 4, y + 4.5);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(15, 23, 42);
      doc.text(value, x + 4, y + 9.5, { maxWidth: boxWidth - 8 });
    });
    y += 17;
  }
  y += 2;

  autoTable(doc, {
    startY: y,
    head: [["#", "Model", "Code", "Color", "Chassis No (VIN)", "Engine No", "Wholesale Rate"]],
    body: t.items.map((it, idx) => [
      idx + 1,
      it.modelName,
      it.modelCode,
      it.colorName,
      it.chassisNumber,
      it.engineNumber,
      formatPdfInr(it.wholesaleRate),
    ]),
    margin: { left: 12, right: 12, bottom: 24 },
    styles: {
      fontSize: 8,
      cellPadding: 2.2,
      valign: "middle",
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: 0.1,
    },
    headStyles: {
      fillColor: [30, 64, 175],
      textColor: [255, 255, 255],
      fontStyle: "bold",
      valign: "middle",
      halign: "center",
    },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { halign: "center", cellWidth: 9 },
      1: { cellWidth: 58 },
      2: { halign: "center", cellWidth: 24 },
      3: { halign: "left", cellWidth: 28 },
      4: { fontStyle: "bold", cellWidth: 42 },
      5: { fontStyle: "bold", cellWidth: 42 },
      6: { halign: "right", fontStyle: "bold", cellWidth: 33 },
    },
  });

  const afterY = getLastPdfY(doc, y + 30) + 6;
  const footerTop = afterY + 4;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(12, footerTop, pageWidth - 24, 18, 1.5, 1.5, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text("DISPATCHED BY", 16, footerTop + 5);
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text(t.dispatchedBy || "-", 16, footerTop + 11.5);

  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text("RECEIVER SIGNATURE", pageWidth - 16, footerTop + 5, { align: "right" });
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text(
    t.receivedBy ? `${t.receivedBy} (Confirmed)` : "____________________",
    pageWidth - 16,
    footerTop + 11.5,
    { align: "right" }
  );

  stampPdfFooters(doc);
  doc.save(`${t.challanNumber.replace(/[/\\]/g, "_")}.pdf`);
}

export function downloadTransferChallanExcel(t: SprintTransferRecord): void {
  const destLabel = formatDestinationLabel(t);
  exportMultiSheetExcel(`${t.challanNumber.replace(/[/\\]/g, "_")}.xlsx`, [
    {
      name: "Challan Summary",
      headers: [
        "Challan No",
        "Transfer Type",
        "From Branch",
        "Destination",
        "Remote Sync",
        "MMC Sync Flag",
        "Status",
        "Dispatch Date",
        "Dispatched By",
        "Received By",
        "Units",
        "Total Wholesale Value",
        "Transporter",
        "Vehicle Reg No",
      ],
      rows: [
        [
          t.challanNumber,
          t.transferType,
          t.fromBranchName,
          destLabel,
          t.remoteSyncStatus,
          t.syncToMmc ? "YES" : "NO",
          t.status,
          t.dispatchDate,
          t.dispatchedBy,
          t.receivedBy || "",
          t.totalQuantity,
          t.wholesaleTotalAmount,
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
        "Wholesale Rate",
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
        it.wholesaleRate,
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
    "Wholesale Total",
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
      "Wholesale Value",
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

