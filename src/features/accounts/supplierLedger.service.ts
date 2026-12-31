import { COLLECTIONS } from "@/core/db/collections";
import { BatchWriteOperation } from "@/core/db/firestore.helper";
import type { SprintVoucherRecord } from "@/features/purchase-vouchers/purchaseVouchers.schema";
import { roundInr } from "@/shared/utils/currency";
import { exportMultiSheetExcel } from "@/shared/utils/excelExport";
import { exportTablePdf, formatPdfInr } from "@/shared/utils/pdfExport";
import { VehicleRecord } from "@/types/inventory";
import {
  CreateSupplierLedgerEntryInput,
  SupplierLedgerChassisItem,
  SupplierLedgerEntryRecord,
  SupplierLedgerRow,
  SupplierLedgerSummary,
  SupplierLedgerTxType,
} from "./supplierLedger.schema";

export function safeSupplierDocId(raw: string): string {
  return raw.toUpperCase().trim().replace(/[^A-Z0-9_-]/g, "_");
}

export const SUPPLIER_LEDGER_TX_META: Record<
  SupplierLedgerTxType,
  { label: string; side: "DEBIT" | "CREDIT"; badgeClass: string; hint: string }
> = {
  VEHICLE_PURCHASE: {
    label: "Purchase Voucher (Credit)",
    side: "CREDIT",
    badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
    hint: "Single summary entry per Purchase Voucher — click row to view all chassis",
  },
  PAYMENT_TO_OEM: {
    label: "Payment to Yamaha (Debit)",
    side: "DEBIT",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
    hint: "RTGS / NEFT / bank payment reducing payable to India Yamaha Motors",
  },
  CREDIT_NOTE: {
    label: "OEM Credit Note (Debit)",
    side: "DEBIT",
    badgeClass: "bg-teal-50 text-teal-700 border-teal-200",
    hint: "Scheme, rebate, or claim credit note issued by Yamaha",
  },
  ADJUSTMENT: {
    label: "Adjustment",
    side: "DEBIT",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
    hint: "Manual debit or credit adjustment",
  },
};

export function supplierEntryDocIdForVoucher(purchaseId: string): string {
  return `SUPLED-PV-${safeSupplierDocId(purchaseId)}`;
}

function buildChassisItemsFromVoucher(
  voucher: SprintVoucherRecord,
  vehicles?: VehicleRecord[]
): SupplierLedgerChassisItem[] {
  const vehByChassis = new Map<string, VehicleRecord>();
  (vehicles || []).forEach((v) => {
    if (v.chassisNumber) vehByChassis.set(v.chassisNumber.toUpperCase().trim(), v);
  });

  const out: SupplierLedgerChassisItem[] = [];
  (voucher.items || []).forEach((item) => {
    const unitNet = roundInr(
      item.unitNet > 0
        ? item.unitNet
        : item.quantity > 0
        ? item.netAmount / item.quantity
        : 0
    );
    const unitGross = roundInr(item.unitGross || unitNet);
    const unitGst = roundInr(item.unitGst || 0);
    const unitCess = roundInr(item.unitCess || 0);

    (item.chassisList || []).forEach((ch) => {
      const chassisNumber = (ch.chassisNumber || "").toUpperCase().trim();
      const matched = vehByChassis.get(chassisNumber);
      out.push({
        vehicleId: matched?.vehicleId,
        chassisNumber,
        engineNumber: (ch.engineNumber || matched?.engineNumber || "").toUpperCase().trim(),
        modelCode: item.modelCode || matched?.modelCode || "",
        modelName: item.modelName || matched?.modelName || "YAMAHA VEHICLE",
        colorCode: item.colorCode || matched?.colorCode || "",
        colorName: item.colorName || matched?.colorName || "",
        keyNumber: ch.keyNumber || matched?.keyNumber || "",
        batteryNumber: ch.batteryNumber || matched?.batteryNumber || "",
        sourceInvoiceNo: ch.sourceInvoiceNo || matched?.supplierInvoiceNo || voucher.supplierInvoiceNo,
        grossAmount: unitGross,
        gstAmount: unitGst,
        cessAmount: unitCess,
        netAmount: unitNet,
      });
    });
  });

  return out;
}

function buildVoucherEntryRecord(
  voucher: SprintVoucherRecord,
  chassisItems: SupplierLedgerChassisItem[],
  createdBy: string
): SupplierLedgerEntryRecord {
  const now = voucher.createdAt || new Date().toISOString();
  const entryId = supplierEntryDocIdForVoucher(voucher.purchaseId);
  const qty = chassisItems.length || voucher.totalQuantity || 0;
  const distinctModels = Array.from(
    new Set(chassisItems.map((c) => c.modelCode || c.modelName).filter(Boolean))
  );
  const modelLabel =
    distinctModels.length === 1
      ? distinctModels[0]
      : distinctModels.length > 1
      ? `${distinctModels.length} Models`
      : "";
  const credit = roundInr(
    voucher.grandTotal > 0
      ? voucher.grandTotal
      : chassisItems.reduce((s, c) => s + c.netAmount, 0)
  );

  return {
    id: entryId,
    entryId,
    entryGranularity: "VOUCHER",
    scopeId: voucher.branchId,
    voucherNo: voucher.voucherNumber,
    purchaseId: voucher.purchaseId,
    supplierInvoiceNo: voucher.supplierInvoiceNo,
    supplierId: voucher.supplierId || "SUP001",
    supplierName: voucher.supplierName || "M/S India Yamaha Motor P Ltd",
    plantLocation: voucher.plantLocation || "Surajpur",
    branchId: voucher.branchId,
    branchName: voucher.branchName,
    entryDate: (voucher.invoiceDate || now).slice(0, 10),
    txType: "VEHICLE_PURCHASE",
    description: `PURCHASE VOUCHER ${voucher.voucherNumber} (${qty} ${qty === 1 ? "Unit" : "Units"})`,
    referenceNo: voucher.supplierInvoiceNo,
    debit: 0,
    credit,
    quantity: qty,
    grossAmount: roundInr(voucher.subtotal || chassisItems.reduce((s, c) => s + c.grossAmount, 0)),
    gstAmount: roundInr(voucher.taxAmount || chassisItems.reduce((s, c) => s + c.gstAmount, 0)),
    cessAmount: roundInr(voucher.cessAmount || chassisItems.reduce((s, c) => s + c.cessAmount, 0)),
    netAmount: credit,
    chassisItems,
    modelCode: modelLabel,
    modelName: distinctModels.join(", "),
    createdBy: createdBy || voucher.createdBy || "System",
    createdAt: now,
    updatedAt: new Date().toISOString(),
    isActive: true,
  };
}

/**
 * Builds ONE single `supplierLedger` summary entry per Purchase Voucher (containing all chassis items).
 * Skipped automatically if the inward is a YBC sub-dealer buy-back.
 */
export function buildSupplierLedgerOpsForInward(params: {
  voucher: SprintVoucherRecord;
  vehicles: VehicleRecord[];
}): BatchWriteOperation[] {
  const { voucher, vehicles } = params;
  if (voucher.purchaseSource === "YBC_BUYBACK") return [];
  if (roundInr(voucher.grandTotal) <= 0 && vehicles.length === 0) return [];

  const chassisItems = buildChassisItemsFromVoucher(voucher, vehicles);
  const entry = buildVoucherEntryRecord(voucher, chassisItems, voucher.createdBy);

  return [
    {
      collectionName: COLLECTIONS.SUPPLIER_LEDGER,
      id: entry.entryId,
      data: entry as unknown as Record<string, unknown>,
    },
  ];
}

/**
 * Idempotently creates one voucher-level `supplierLedger` entry for every already-posted
 * OEM Purchase Voucher missing its voucher-level doc (`SUPLED-PV-{purchaseId}`).
 */
export function buildBackfillSupplierLedgerOps(params: {
  vouchers: SprintVoucherRecord[];
  existingVoucherEntryIds: Set<string>;
  createdBy?: string;
}): BatchWriteOperation[] {
  const { vouchers, existingVoucherEntryIds, createdBy } = params;
  const ops: BatchWriteOperation[] = [];

  vouchers.forEach((v) => {
    if (v.isActive === false || v.status !== "POSTED" || v.purchaseSource === "YBC_BUYBACK") {
      return;
    }
    const entryId = supplierEntryDocIdForVoucher(v.purchaseId);
    if (existingVoucherEntryIds.has(entryId)) return;

    const chassisItems = buildChassisItemsFromVoucher(v);
    const entry = buildVoucherEntryRecord(v, chassisItems, createdBy || v.createdBy || "Backfill Sync");
    if (entry.credit <= 0) return;

    ops.push({
      collectionName: COLLECTIONS.SUPPLIER_LEDGER,
      id: entryId,
      data: entry as unknown as Record<string, unknown>,
    });
  });

  return ops;
}

export function buildManualSupplierLedgerEntry(params: {
  input: CreateSupplierLedgerEntryInput;
  branchId?: string;
  branchName?: string;
  existingEntries: SupplierLedgerEntryRecord[];
  createdBy: string;
}): SupplierLedgerEntryRecord {
  const { input, existingEntries, createdBy } = params;
  const now = new Date().toISOString();
  const amount = roundInr(Math.max(0, Number(input.amount) || 0));
  const meta = SUPPLIER_LEDGER_TX_META[input.txType];
  const side = input.txType === "ADJUSTMENT" ? input.direction || "DEBIT" : meta.side;

  const ym = (input.entryDate || now).slice(0, 7).replace("-", "");
  const prefix = `OEM-${ym}-`;
  let maxSeq = 0;
  existingEntries.forEach((e) => {
    if (e.voucherNo?.startsWith(prefix)) {
      const n = Number.parseInt(e.voucherNo.slice(prefix.length), 10);
      if (Number.isFinite(n) && n > maxSeq) maxSeq = n;
    }
  });
  const voucherNo = `${prefix}${String(maxSeq + 1).padStart(4, "0")}`;
  const entryId = `SUPLED-MAN-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

  return {
    id: entryId,
    entryId,
    entryGranularity: "VOUCHER",
    scopeId: params.branchId || "BR001",
    voucherNo,
    supplierId: input.subDealerId || "SUP001",
    supplierName: input.subDealerName
      ? input.subDealerName
      : input.plantLocation === "Chennai"
      ? "M/S India Yamaha Motor P Ltd, Chennai, TN"
      : input.plantLocation === "Tiruvannamalai"
      ? "Maruthi Motors (HQ), Tiruvannamalai, TN"
      : input.plantLocation === "Surajpur"
      ? "M/S India Yamaha Motor P Ltd, Surajpur, UP"
      : input.plantLocation,
    subDealerId: input.subDealerId || undefined,
    subDealerCode: input.subDealerCode || undefined,
    subDealerName: input.subDealerName || undefined,
    plantLocation: input.plantLocation,
    branchId: params.branchId || "BR001",
    branchName: params.branchName || "Tirupattur",
    entryDate: input.entryDate || now.slice(0, 10),
    txType: input.txType,
    description: input.description.trim() || meta.label,
    referenceNo: input.referenceNo?.trim() || undefined,
    paymentMode: input.paymentMode,
    debit: side === "DEBIT" ? amount : 0,
    credit: side === "CREDIT" ? amount : 0,
    remarks: input.remarks?.trim() || undefined,
    createdBy: createdBy || "Admin",
    createdAt: now,
    updatedAt: now,
    isActive: true,
  };
}

/**
 * Hides any legacy per-chassis `VEHICLE_PURCHASE` rows once the voucher-level summary entry
 * exists for the same `purchaseId`, guaranteeing clean single-row-per-voucher display.
 */
export function normalizeSupplierLedgerEntries(
  rows: SupplierLedgerEntryRecord[]
): SupplierLedgerEntryRecord[] {
  const voucherEntryPurchaseIds = new Set<string>();
  rows.forEach((r) => {
    if (
      r.txType === "VEHICLE_PURCHASE" &&
      r.purchaseId &&
      (r.entryGranularity === "VOUCHER" || Array.isArray(r.chassisItems))
    ) {
      voucherEntryPurchaseIds.add(r.purchaseId);
    }
  });

  const filtered = rows.filter((r) => {
    if (
      r.txType === "VEHICLE_PURCHASE" &&
      r.purchaseId &&
      r.entryGranularity !== "VOUCHER" &&
      !Array.isArray(r.chassisItems) &&
      voucherEntryPurchaseIds.has(r.purchaseId)
    ) {
      return false;
    }
    return true;
  });

  return sortSupplierLedgerEntries(filtered);
}

export function sortSupplierLedgerEntries(
  rows: SupplierLedgerEntryRecord[]
): SupplierLedgerEntryRecord[] {
  return [...rows].sort((a, b) => {
    const dt = (a.entryDate || "").localeCompare(b.entryDate || "");
    if (dt !== 0) return dt;
    const ct = new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime();
    if (ct !== 0) return ct;
    return (a.entryId || "").localeCompare(b.entryId || "");
  });
}

export function computeSupplierLedgerRowsAndSummary(
  entries: SupplierLedgerEntryRecord[]
): { rows: SupplierLedgerRow[]; summary: SupplierLedgerSummary } {
  const sorted = normalizeSupplierLedgerEntries(entries);
  let balance = 0;
  let totalPurchased = 0;
  let totalPaid = 0;
  let vehicleCount = 0;
  let surajpurNet = 0;
  let chennaiNet = 0;
  let tiruvannamalaiNet = 0;
  const voucherIds = new Set<string>();

  const rows: SupplierLedgerRow[] = sorted.map((e) => {
    const debit = roundInr(Number(e.debit) || 0);
    const credit = roundInr(Number(e.credit) || 0);
    balance = roundInr(balance + debit - credit);
    totalPaid += debit;
    totalPurchased += credit;
    if (e.txType === "VEHICLE_PURCHASE") {
      vehicleCount += e.chassisItems?.length || e.quantity || 1;
      if (e.purchaseId) voucherIds.add(e.purchaseId);
      else voucherIds.add(e.entryId);
    }
    const delta = debit - credit;
    if (e.plantLocation === "Chennai") chennaiNet += delta;
    else if (e.plantLocation === "Tiruvannamalai") tiruvannamalaiNet += delta;
    else surajpurNet += delta;

    return {
      ...e,
      balance: Object.is(balance, -0) ? 0 : balance,
    };
  });

  return {
    rows,
    summary: {
      totalPurchased: roundInr(totalPurchased),
      totalPaid: roundInr(totalPaid),
      netBalance: Object.is(balance, -0) ? 0 : balance,
      vehicleCount,
      voucherCount: voucherIds.size,
      surajpurNet: roundInr(surajpurNet),
      chennaiNet: roundInr(chennaiNet),
      tiruvannamalaiNet: roundInr(tiruvannamalaiNet),
    },
  };
}

export function exportSupplierLedgerExcel(
  rows: SupplierLedgerRow[],
  summary: SupplierLedgerSummary
): void {
  const stamp = new Date().toISOString().slice(0, 10);
  const chassisRows: (string | number)[][] = [];
  rows.forEach((r) => {
    if (r.chassisItems && r.chassisItems.length > 0) {
      r.chassisItems.forEach((c) => {
        chassisRows.push([
          r.entryDate,
          r.voucherNo,
          c.sourceInvoiceNo || r.supplierInvoiceNo || "",
          r.plantLocation,
          c.modelName,
          c.modelCode,
          c.colorName || "",
          c.chassisNumber,
          c.engineNumber,
          c.grossAmount,
          c.gstAmount,
          c.cessAmount,
          c.netAmount,
        ]);
      });
    } else if (r.chassisNumber) {
      chassisRows.push([
        r.entryDate,
        r.voucherNo,
        r.supplierInvoiceNo || "",
        r.plantLocation,
        r.modelName || "",
        r.modelCode || "",
        "",
        r.chassisNumber,
        r.engineNumber || "",
        r.grossAmount || 0,
        r.gstAmount || 0,
        r.cessAmount || 0,
        r.netAmount || r.credit || 0,
      ]);
    }
  });

  exportMultiSheetExcel(`MMC_OEM_Purchase_Ledger_${stamp}.xlsx`, [
    {
      name: "OEM Ledger Summary",
      headers: [
        "Date",
        "Particular",
        "Units",
        "Voucher No",
        "Invoice / Ref No",
        "Plant",
        "Branch",
        "Type",
        "Debit (Paid INR)",
        "Credit (Billed INR)",
        "Balance (INR)",
      ],
      rows: [
        ...rows.map((r) => [
          r.entryDate,
          r.description,
          r.chassisItems?.length || r.quantity || "",
          r.voucherNo,
          r.referenceNo || r.supplierInvoiceNo || "",
          r.plantLocation,
          r.branchName,
          r.txType,
          r.debit || 0,
          r.credit || 0,
          r.balance,
        ]),
        [
          "",
          "TOTAL",
          summary.vehicleCount,
          "",
          "",
          "",
          "",
          "",
          summary.totalPaid,
          summary.totalPurchased,
          summary.netBalance,
        ],
      ],
    },
    {
      name: "Voucher Chassis",
      headers: [
        "Date",
        "Voucher No",
        "Invoice No",
        "Plant",
        "Model Name",
        "Model Code",
        "Color",
        "Chassis No",
        "Engine No",
        "Gross (INR)",
        "GST (INR)",
        "CESS (INR)",
        "Net (INR)",
      ],
      rows: chassisRows,
    },
  ]);
}

export async function exportSupplierLedgerPdf(
  rows: SupplierLedgerRow[],
  summary: SupplierLedgerSummary
): Promise<void> {
  const stamp = new Date().toISOString().slice(0, 10);
  await exportTablePdf({
    fileName: `MMC_OEM_Purchase_Ledger_${stamp}.pdf`,
    title: "OEM / Purchase Ledger — India Yamaha Motors",
    subtitle: `${summary.voucherCount} Vouchers | ${summary.vehicleCount} Vehicles`,
    orientation: "landscape",
    meta: [
      { label: "Total Purchased (Credit)", value: formatPdfInr(summary.totalPurchased) },
      { label: "Total Paid (Debit)", value: formatPdfInr(summary.totalPaid) },
      {
        label: "Net Balance (- = Payable)",
        value: `${summary.netBalance < 0 ? "-" : ""}${formatPdfInr(Math.abs(summary.netBalance))}`,
      },
    ],
    headers: [
      "Date",
      "Particular",
      "Units",
      "Voucher / Inv",
      "Plant",
      "Debit (Paid)",
      "Credit (Billed)",
      "Balance",
    ],
    rows: rows.map((r) => [
      r.entryDate,
      r.description,
      r.chassisItems?.length || r.quantity || "-",
      `${r.voucherNo} / ${r.referenceNo || r.supplierInvoiceNo || "-"}`,
      r.plantLocation,
      r.debit ? formatPdfInr(r.debit) : "-",
      r.credit ? formatPdfInr(r.credit) : "-",
      `${r.balance < 0 ? "-" : ""}${formatPdfInr(Math.abs(r.balance))}`,
    ]),
  });
}
