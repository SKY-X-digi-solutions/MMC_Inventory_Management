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
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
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
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  doc.text(
    `Status: ${t.status} | Units: ${t.totalQuantity} | MMC Branch Sync: ${t.syncToMmc ? "Eligible (Own Branch)" : "No (Dealer Folder)"}`,
    12,
    y
  );
  if (t.transporterName || t.vehicleRegNo || t.driverPhone) {
    y += 4.5;
    doc.text(
      `Transport: ${t.transporterName || "-"} | Truck: ${t.vehicleRegNo || "-"} | Driver: ${t.driverPhone || "-"}`,
      12,
      y
    );
  }
  y += 6;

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
    styles: { fontSize: 7.8, cellPadding: 2, textColor: [30, 41, 59] },
    headStyles: { fillColor: [30, 64, 175], textColor: [255, 255, 255], fontStyle: "bold" },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { halign: "center", cellWidth: 9 },
      4: { fontStyle: "bold" },
      6: { halign: "right", fontStyle: "bold" },
    },
  });

  const afterY = getLastPdfY(doc, y + 30) + 6;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text(
    `Total Dispatched Units: ${t.totalQuantity}   |   Total Challan Value: ${formatPdfInr(t.wholesaleTotalAmount)}`,
    12,
    afterY
  );

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(`Dispatched By: ${t.dispatchedBy}`, 12, afterY + 12);
  doc.text(
    `Receiver Signature: ${t.receivedBy ? `${t.receivedBy} (Confirmed)` : "____________________"}`,
    125,
    afterY + 12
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

