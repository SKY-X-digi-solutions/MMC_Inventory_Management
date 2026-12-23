import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import {
  drawMmcPdfHeader,
  exportTablePdf,
  formatPdfInr,
  getLastPdfY,
  MMC_PDF_THEME,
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
    orientation: "landscape",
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

  // Full Merged Units & Tax Breakdown Table (matching OfficialVoucherPrint screen view)
  const hasPerUnitRefs =
    (voucher.childVouchers?.length ?? 0) > 1 ||
    new Set(
      voucher.items.flatMap((it) => it.chassisList.map((c) => c.sourceInvoiceNo)).filter(Boolean)
    ).size > 1;

  const unitRows: (string | number)[][] = [];
  let rowIndex = 1;
  voucher.items.forEach((it) => {
    const qty = Math.max(1, it.quantity || it.chassisList.length || 1);
    const gross = it.unitGross || Math.round(((it.grossAmount || 0) / qty) * 100) / 100;
    const gst = it.unitGst || Math.round(((it.gstAmount || 0) / qty) * 100) / 100;
    const cess = it.unitCess ?? Math.round(((it.cessAmount || 0) / qty) * 100) / 100;
    const net = it.unitNet || Math.round(((it.netAmount || 0) / qty) * 100) / 100;

    it.chassisList.forEach((c) => {
      const keyBat = [
        c.keyNumber ? `K: ${c.keyNumber}` : null,
        c.batteryNumber ? `B: ${c.batteryNumber}` : null,
      ]
        .filter(Boolean)
        .join(" | ");

      const row: (string | number)[] = [
        rowIndex++,
        `${it.modelName}\n${it.modelCode}${it.specCode ? ` / ${it.specCode}` : ""}`,
        `${it.colorName || "-"}${it.colorCode ? ` (${it.colorCode})` : ""}`,
      ];
      if (hasPerUnitRefs) {
        row.push(
          [c.sourceVoucherNumber || voucher.voucherNumber, c.sourceInvoiceNo]
            .filter(Boolean)
            .join("\n")
        );
      }
      row.push(
        c.chassisNumber || "-",
        c.engineNumber || "-",
        keyBat || "-",
        formatPdfInr(gross),
        formatPdfInr(gst),
        formatPdfInr(cess),
        formatPdfInr(net)
      );
      unitRows.push(row);
    });
  });

  const unitHead = hasPerUnitRefs
    ? [["S.No", "Model / Code / Spec", "Color", "Voucher / Invoice", "Chassis No (VIN)", "Engine No", "Key / Battery", "Gross", "GST", "CESS", "Net Total"]]
    : [["S.No", "Model / Code / Spec", "Color", "Chassis No (VIN)", "Engine No", "Key / Battery", "Gross", "GST", "CESS", "Net Total"]];

  const grossColIdx = hasPerUnitRefs ? 7 : 6;
  const colStyles: Record<number, { cellWidth?: number; halign?: "left" | "center" | "right"; fontStyle?: "normal" | "bold" }> = hasPerUnitRefs
    ? {
        0: { cellWidth: 10, halign: "center" },
        1: { cellWidth: 34 },
        2: { cellWidth: 26 },
        3: { cellWidth: 30 },
        4: { cellWidth: 34, fontStyle: "bold" },
        5: { cellWidth: 26 },
        6: { cellWidth: 23 },
        7: { cellWidth: 24, halign: "right" },
        8: { cellWidth: 22, halign: "right" },
        9: { cellWidth: 18, halign: "right" },
        10: { cellWidth: 26, halign: "right", fontStyle: "bold" },
      }
    : {
        0: { cellWidth: 10, halign: "center" },
        1: { cellWidth: 42 },
        2: { cellWidth: 34 },
        3: { cellWidth: 38, fontStyle: "bold" },
        4: { cellWidth: 30 },
        5: { cellWidth: 25 },
        6: { cellWidth: 25, halign: "right" },
        7: { cellWidth: 23, halign: "right" },
        8: { cellWidth: 19, halign: "right" },
        9: { cellWidth: 27, halign: "right", fontStyle: "bold" },
      };

  autoTable(doc, {
    startY: y,
    head: unitHead,
    body: unitRows,
    margin: { left: 12, right: 12, bottom: 14 },
    styles: { fontSize: 7.2, cellPadding: 1.8, valign: "middle", textColor: [30, 41, 59] },
    headStyles: { fillColor: [30, 64, 175], textColor: [255, 255, 255], fontStyle: "bold", valign: "middle" },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: colStyles,
    didParseCell: (hookData) => {
      if (hookData.section === "head") {
        if (hookData.column.index === 0) hookData.cell.styles.halign = "center";
        if (hookData.column.index >= grossColIdx) hookData.cell.styles.halign = "right";
      }
    },
  });

  y = getLastPdfY(doc, y + 30) + 5;

  // Tax Totals Summary Table (273mm total landscape width)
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
    margin: { left: 12, right: 12, bottom: 14 },
    styles: {
      fontSize: 8.5,
      cellPadding: 2.5,
      halign: "right",
      valign: "middle",
      fontStyle: "bold",
      textColor: MMC_PDF_THEME.headingText,
      lineColor: MMC_PDF_THEME.surfaceBorder,
      lineWidth: 0.15,
    },
    headStyles: {
      fillColor: MMC_PDF_THEME.summaryHeadFill,
      textColor: MMC_PDF_THEME.summaryHeadText,
      lineColor: MMC_PDF_THEME.headerBorder,
      lineWidth: 0.2,
      halign: "right",
      valign: "middle",
    },
    columnStyles: {
      0: { cellWidth: 68.25 },
      1: { cellWidth: 68.25 },
      2: { cellWidth: 68.25 },
      3: { cellWidth: 68.25 },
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
      0: { cellWidth: 10, halign: "center" },
      1: { cellWidth: 38 },
      2: { cellWidth: 18 },
      3: { cellWidth: 25 },
      4: { cellWidth: 21 },
      5: { cellWidth: 23 },
      6: { cellWidth: 24 },
      7: { cellWidth: 12, halign: "center" },
      8: { cellWidth: 34, halign: "right" },
      9: { cellWidth: 32, halign: "right" },
      10: { cellWidth: 36, halign: "right", fontStyle: "bold" },
    },
  });
}

