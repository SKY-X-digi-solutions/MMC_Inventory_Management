import { buildSafeCsvContent } from "@/shared/utils/csvExport";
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
    plantLocation: v.supplierName.toLowerCase().includes("chennai") ? "Chennai" : "Surajpur",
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

export function downloadSafeVoucherCsv(voucher: SprintVoucherRecord): void {
  const headers = [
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
    "Chassis No",
    "Engine No",
    "Gross Amount",
    "GST Amount",
    "CESS Amount",
    "Net Amount",
  ];

  const rows: unknown[][] = [];
  voucher.items.forEach((it) => {
    it.chassisList.forEach((ch) => {
      rows.push([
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
        it.unitGross,
        it.unitGst,
        it.unitCess,
        it.unitNet,
      ]);
    });
  });

  const csv = buildSafeCsvContent(headers, rows);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${voucher.voucherNumber.replace(/[/\\]/g, "_")}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

