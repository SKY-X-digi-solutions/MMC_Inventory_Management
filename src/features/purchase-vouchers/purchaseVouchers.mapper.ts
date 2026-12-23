import { SupplierPlantLocation } from "@/core/config";
import { exportMultiSheetExcel } from "@/shared/utils/excelExport";
import { PurchaseVoucher } from "@/types/inventory";
import { SprintVoucherRecord } from "./purchaseVouchers.schema";

export function mapLegacyToSprintVoucher(v: PurchaseVoucher): SprintVoucherRecord {
  const netSum = v.grandTotal || v.subtotal || 0;
  return {
    id: v.purchaseId,
    scopeId: v.branchId,
    createdAt: v.createdAt,
    updatedAt: v.createdAt,
    createdBy: v.createdBy || "Inventory Staff",
    isActive: true,
    purchaseId: v.purchaseId,
    voucherNumber: v.voucherNumber,
    entryMode: (v.totalQuantity || 0) > 1 ? "BULK_DISPATCH" : "SINGLE_ENTRY",
    supplierId: v.supplierId,
    supplierName: v.supplierName,
    plantLocation: ((): SupplierPlantLocation => {
      const lower = v.supplierName.toLowerCase();
      if (lower.includes("tiruvannamalai") || lower.includes("thiruvannamalai")) {
        return "Tiruvannamalai";
      }
      if (lower.includes("chennai")) return "Chennai";
      return "Surajpur";
    })(),
    partyCode: "",
    supplierInvoiceNo: v.supplierInvoiceNo,
    invoiceDate: v.purchaseDate,
    branchId: v.branchId,
    branchName: v.branchName || "Tirupattur",
    totalQuantity: v.totalQuantity,
    subtotal: v.subtotal,
    taxAmount: v.taxAmount,
    cessAmount: 0,
    grandTotal: netSum,
    status: v.status,
    items: (v.items || []).map((it) => ({
      itemId: it.itemId,
      modelId: it.modelId,
      modelCode: it.modelCode,
      specCode: "",
      modelName: it.modelName,
      colorId: it.colorId,
      colorCode: "",
      colorName: it.colorName,
      quantity: it.quantity,
      unitGross: it.purchaseRate,
      unitGst: 0,
      unitCess: 0,
      unitNet: it.purchaseRate,
      grossAmount: it.grossAmount,
      gstAmount: 0,
      cessAmount: 0,
      netAmount: it.grossAmount,
      chassisList: (it.chassisList || []).map((c) => ({
        chassisNumber: c.chassisNumber || "",
        engineNumber: c.engineNumber || "",
        keyNumber: c.keyNumber,
        batteryNumber: c.batteryNumber,
      })),
    })),
  };
}

/**
 * Exports a single Official Purchase Voucher as a multi-sheet `.xlsx` Excel workbook.
 */
export function downloadVoucherExcel(voucher: SprintVoucherRecord): void {
  const safeName = `${voucher.voucherNumber.replace(/[/\\]/g, "_")}.xlsx`;

  const summaryRows = [
    [
      voucher.voucherNumber,
      voucher.entryMode === "BULK_DISPATCH" ? "Auto-Bulk Dispatch" : "Single Entry",
      voucher.supplierName,
      voucher.plantLocation,
      voucher.partyCode,
      voucher.supplierInvoiceNo,
      voucher.invoiceDate,
      voucher.branchName,
      voucher.totalQuantity,
      voucher.subtotal,
      voucher.taxAmount,
      voucher.cessAmount,
      voucher.grandTotal,
      voucher.status,
      voucher.invoiceDocumentUrl || "",
    ],
  ];

  const groupRows = voucher.items.map((it) => [
    it.modelName,
    it.modelCode,
    it.specCode,
    it.colorCode,
    it.colorName,
    it.quantity,
    it.unitGross,
    it.unitGst,
    it.unitNet,
    it.grossAmount,
    it.gstAmount,
    it.cessAmount,
    it.netAmount,
  ]);

  const chassisRows: (string | number)[][] = [];
  voucher.items.forEach((it) => {
    it.chassisList.forEach((ch) => {
      chassisRows.push([
        voucher.voucherNumber,
        voucher.supplierInvoiceNo,
        voucher.invoiceDate,
        voucher.plantLocation,
        voucher.branchName,
        it.modelCode,
        it.specCode,
        it.modelName,
        it.colorCode,
        it.colorName,
        ch.chassisNumber,
        ch.engineNumber,
        ch.keyNumber || "",
        ch.batteryNumber || "",
        it.unitGross,
        it.unitGst,
        it.unitCess,
        it.unitNet,
      ]);
    });
  });

  exportMultiSheetExcel(safeName, [
    {
      name: "Voucher Summary",
      headers: [
        "Voucher Number",
        "Entry Mode",
        "Supplier Name",
        "Dispatch Plant",
        "Party Code",
        "Invoice No",
        "Invoice Date",
        "Branch",
        "Total Units",
        "Gross Subtotal",
        "GST Total",
        "CESS Total",
        "Grand Total",
        "Status",
        "Invoice Doc URL",
      ],
      rows: summaryRows,
    },
    {
      name: "Model Breakdown",
      headers: [
        "Model Name",
        "Model Code",
        "Spec Code",
        "Color Code",
        "Color Name",
        "Qty",
        "Unit Gross",
        "Unit GST",
        "Unit Net",
        "Group Gross",
        "Group GST",
        "Group CESS",
        "Group Net",
      ],
      rows: groupRows,
    },
    {
      name: "Chassis Register",
      headers: [
        "Voucher Number",
        "Yamaha Invoice No",
        "Invoice Date",
        "Dispatch Plant",
        "Branch",
        "Model Code",
        "Spec Code",
        "Model Name",
        "Color Code",
        "Color Name",
        "Chassis No (VIN)",
        "Engine No",
        "Key No",
        "Battery No",
        "Gross Amount",
        "GST Amount",
        "CESS Amount",
        "Net Amount",
      ],
      rows: chassisRows,
    },
  ]);
}

/**
 * Exports the Purchase Vouchers Register table as a formatted `.xlsx` workbook.
 */
export function downloadVoucherRegisterExcel(vouchers: SprintVoucherRecord[]): void {
  const headers = [
    "Voucher Number",
    "Entry Mode",
    "Supplier",
    "Dispatch Plant",
    "Party Code",
    "Yamaha Invoice No",
    "Invoice Date",
    "Branch",
    "Units",
    "Taxable Subtotal",
    "GST Amount",
    "CESS Amount",
    "Grand Total",
    "Status",
  ];

  const rows = vouchers.map((v) => [
    v.voucherNumber,
    v.entryMode === "BULK_DISPATCH" ? "Auto-Bulk Dispatch" : "Manual Single Entry",
    v.supplierName,
    v.plantLocation,
    v.partyCode,
    v.supplierInvoiceNo,
    v.invoiceDate,
    v.branchName,
    v.totalQuantity,
    v.subtotal,
    v.taxAmount,
    v.cessAmount,
    v.grandTotal,
    v.status,
  ]);

  exportMultiSheetExcel(
    `MMC_Purchase_Vouchers_Register_${new Date().toISOString().split("T")[0]}.xlsx`,
    [{ name: "Purchase Vouchers", headers, rows }]
  );
}
