import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import {
  drawMmcPdfHeader,
  exportTablePdf,
  formatPdfInr,
  getLastPdfY,
  stampPdfFooters,
} from "@/shared/utils/pdfExport";
import { SprintVoucherRecord } from "./purchaseVouchers.schema";

/**
 * Generates and downloads an Official Purchase Voucher `.pdf` programmatically via jsPDF + autoTable
 * (replaces browser window.print() dialogs).
 */
export async function downloadOfficialVoucherPdf(
  voucher: SprintVoucherRecord
): Promise<void> {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const startY = await drawMmcPdfHeader(
    doc,
    `Official Purchase Voucher — ${voucher.voucherNumber}`,
    `Invoice: ${voucher.supplierInvoiceNo}`,
    [
      { label: "Voucher Number", value: voucher.voucherNumber },
      { label: "Supplier Invoice & Date", value: `${voucher.supplierInvoiceNo} (${voucher.invoiceDate})` },
      { label: "Dispatch Plant", value: `${voucher.plantLocation}${voucher.partyCode ? ` (${voucher.partyCode})` : ""}` },
      { label: "Receiving Branch", value: `${voucher.branchName} (${voucher.totalQuantity} Units)` },
    ]
  );

  let y = startY;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text(`Supplier: ${voucher.supplierName}`, 12, y);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Entry Mode: ${voucher.entryMode === "BULK_DISPATCH" ? "Bulk Dispatch" : "Single Entry"} | Status: ${voucher.status}`,
    12,
    y + 4.5
  );
  y += 8;

  // 1. Grouped Model / Spec / Color Table
  autoTable(doc, {
    startY: y,
    head: [["Model / Code / Spec", "Color", "Qty", "Gross", "GST", "CESS", "Net Total"]],
    body: voucher.items.map((it) => [
      `${it.modelName}\n${it.modelCode}${it.specCode ? ` / ${it.specCode}` : ""}`,
      `${it.colorName}${it.colorCode ? ` (${it.colorCode})` : ""}`,
      it.quantity,
      formatPdfInr(it.grossAmount),
      formatPdfInr(it.gstAmount),
      formatPdfInr(it.cessAmount),
      formatPdfInr(it.netAmount),
    ]),
    margin: { left: 12, right: 12 },
    styles: { fontSize: 8, cellPadding: 2.2, textColor: [30, 41, 59] },
    headStyles: { fillColor: [30, 64, 175], textColor: [255, 255, 255], fontStyle: "bold" },
    columnStyles: {
      2: { halign: "center" },
      3: { halign: "right" },
      4: { halign: "right" },
      5: { halign: "right" },
      6: { halign: "right", fontStyle: "bold" },
    },
  });

  y = getLastPdfY(doc, y + 30) + 5;

  // 2. Tax Totals Summary Table
  autoTable(doc, {
    startY: y,
    head: [["Gross Taxable Value", "Total GST Amount", "Total CESS", "Grand Net Total"]],
    body: [
      [
        formatPdfInr(voucher.subtotal),
        formatPdfInr(voucher.taxAmount),
        formatPdfInr(voucher.cessAmount),
        formatPdfInr(voucher.grandTotal),
      ],
    ],
    margin: { left: 12, right: 12 },
    styles: { fontSize: 8.5, cellPadding: 2.5, halign: "right", fontStyle: "bold" },
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], halign: "right" },
  });

  y = getLastPdfY(doc, y + 20) + 6;

  // 3. Full VIN & Engine Chassis Register
  const hasPerUnitRefs =
    (voucher.childVouchers?.length ?? 0) > 1 ||
    new Set(
      voucher.items.flatMap((it) => it.chassisList.map((c) => c.sourceInvoiceNo)).filter(Boolean)
    ).size > 1;

  const chassisRows: (string | number)[][] = [];
  let rowIndex = 1;
  voucher.items.forEach((it) => {
    it.chassisList.forEach((c) => {
      const baseRow: (string | number)[] = [
        rowIndex++,
        `${it.modelCode}${it.specCode ? `/${it.specCode}` : ""}`,
        it.colorName,
      ];
      if (hasPerUnitRefs) {
        baseRow.push(
          [c.sourceVoucherNumber, c.sourceInvoiceNo].filter(Boolean).join("\n") || "-"
        );
      }
      baseRow.push(
        c.chassisNumber,
        c.engineNumber,
        c.keyNumber || "-",
        c.batteryNumber || "-"
      );
      chassisRows.push(baseRow);
    });
  });

  const chassisHead = hasPerUnitRefs
    ? [["#", "Model/Spec", "Color", "Voucher / Invoice", "Chassis No (VIN)", "Engine No", "Key No", "Battery No"]]
    : [["#", "Model/Spec", "Color", "Chassis No (VIN)", "Engine No", "Key No", "Battery No"]];

  autoTable(doc, {
    startY: y,
    head: chassisHead,
    body: chassisRows,
    margin: { left: 12, right: 12, bottom: 14 },
    styles: { fontSize: 7.5, cellPadding: 1.8, textColor: [30, 41, 59] },
    headStyles: { fillColor: [51, 65, 85], textColor: [255, 255, 255], fontStyle: "bold" },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: hasPerUnitRefs
      ? {
          0: { halign: "center", cellWidth: 9 },
          4: { fontStyle: "bold" },
        }
      : {
          0: { halign: "center", cellWidth: 9 },
          3: { fontStyle: "bold" },
        },
  });

  stampPdfFooters(doc);
  doc.save(`${voucher.voucherNumber.replace(/[/\\]/g, "_")}.pdf`);
}

/**
 * Generates and downloads the Purchase Vouchers Register report as a landscape `.pdf`.
 */
export async function downloadVoucherRegisterPdf(
  vouchers: SprintVoucherRecord[],
  branchLabel: string = "All Locations"
): Promise<void> {
  const totalUnits = vouchers.reduce((s, v) => s + (v.totalQuantity || 0), 0);
  const totalValue = vouchers.reduce((s, v) => s + (v.grandTotal || 0), 0);

  await exportTablePdf({
    fileName: `MMC_Purchase_Vouchers_Register_${new Date().toISOString().split("T")[0]}.pdf`,
    title: "Purchase Vouchers Register Report",
    subtitle: `Scope: ${branchLabel}`,
    orientation: "landscape",
    meta: [
      { label: "Total Vouchers", value: String(vouchers.length) },
      { label: "Total Units Inwarded", value: String(totalUnits) },
      { label: "Grand Net Spend", value: formatPdfInr(totalValue) },
      { label: "Branch Filter", value: branchLabel },
    ],
    headers: [
      "S.No",
      "Voucher No",
      "Mode",
      "Invoice No",
      "Date",
      "Plant",
      "Branch",
      "Units",
      "Taxable Gross",
      "GST",
      "Grand Total",
    ],
    rows: vouchers.map((v, i) => [
      i + 1,
      v.voucherNumber,
      v.entryMode === "BULK_DISPATCH" ? "Auto-Bulk" : "Single",
      v.supplierInvoiceNo,
      v.invoiceDate || "-",
      v.plantLocation,
      v.branchName,
      v.totalQuantity,
      formatPdfInr(v.subtotal),
      formatPdfInr(v.taxAmount + (v.cessAmount || 0)),
      formatPdfInr(v.grandTotal),
    ]),
    columnStyles: {
      0: { halign: "center" },
      7: { halign: "center" },
      8: { halign: "right" },
      9: { halign: "right" },
      10: { halign: "right", fontStyle: "bold" },
    },
  });
}

