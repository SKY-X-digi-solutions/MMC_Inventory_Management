import {
  getBranchById,
  getSupplierPlantById,
} from "@/core/config";
import { roundInr } from "@/shared/utils/currency";
import { PurchaseVoucher, StockMovement, VehicleRecord } from "@/types/inventory";
import {
  CommittedInwardPayload,
  CreateSingleVoucherInput,
  NormalizedInwardUnit,
  SprintVoucherRecord,
  VoucherGroupItem,
} from "./purchaseVouchers.schema";

/**
 * Groups units strictly by Model Code + Spec Code + Color Code so distinct variants
 * like BXUD00/010A vs BXUC00/010F never merge together.
 */
export function groupUnitsIntoVoucherItems(
  units: NormalizedInwardUnit[]
): VoucherGroupItem[] {
  const map = new Map<string, VoucherGroupItem>();

  units.forEach((u) => {
    const mCode = (u.modelCode || u.modelName).toUpperCase().trim();
    const sCode = (u.specCode || "STD").toUpperCase().trim();
    const cCode = (u.colorCode || u.colorName || "STD").toUpperCase().trim();
    const key = `${mCode}__${sCode}__${cCode}`;

    let group = map.get(key);
    if (!group) {
      group = {
        itemId: `ITM-${key}`,
        modelId: mCode,
        modelCode: u.modelCode || mCode,
        specCode: u.specCode || sCode,
        modelName: u.modelName || "Yamaha Motorcycle",
        colorId: cCode,
        colorCode: u.colorCode || cCode,
        colorName: u.colorName || "Standard",
        quantity: 0,
        unitGross: roundInr(u.grossAmount),
        unitGst: roundInr(u.gstAmount),
        unitCess: roundInr(u.cessAmount),
        unitNet: roundInr(u.netAmount),
        grossAmount: 0,
        gstAmount: 0,
        cessAmount: 0,
        netAmount: 0,
        chassisList: [],
      };
      map.set(key, group);
    }

    group.quantity += 1;
    group.grossAmount = roundInr(group.grossAmount + u.grossAmount);
    group.gstAmount = roundInr(group.gstAmount + u.gstAmount);
    group.cessAmount = roundInr(group.cessAmount + u.cessAmount);
    group.netAmount = roundInr(group.netAmount + u.netAmount);
    group.chassisList.push({
      chassisNumber: u.chassisNumber,
      engineNumber: u.engineNumber,
      keyNumber: u.keyNumber,
      batteryNumber: u.batteryNumber,
      sourceInvoiceNo: u.invoiceNo,
    });
  });

  return Array.from(map.values());
}

export function buildSequentialVoucherNumber(
  branchCode: string,
  invoiceDate: string,
  existingVouchers: { voucherNumber: string }[],
  offset: number = 0
): string {
  const ym = /^\d{4}-\d{2}/.test(invoiceDate)
    ? invoiceDate.slice(0, 7).replace("-", "")
    : new Date().toISOString().slice(0, 7).replace("-", "");
  const prefix = `MMC/${branchCode}/PV/${ym}/`;
  let maxSeq = 0;
  existingVouchers.forEach((v) => {
    if (v.voucherNumber?.startsWith(prefix)) {
      const tail = Number(v.voucherNumber.slice(prefix.length));
      if (!Number.isNaN(tail) && tail > maxSeq) maxSeq = tail;
    }
  });
  const nextSeq = String(maxSeq + 1 + offset).padStart(4, "0");
  return `${prefix}${nextSeq}`;
}

export function buildCommittedInwardPayload(params: {
  units: NormalizedInwardUnit[];
  branchId: string;
  plantId: string;
  entryMode: "BULK_DISPATCH" | "SINGLE_ENTRY";
  purchaseSource?: "OEM" | "YBC_BUYBACK";
  buybackSubDealer?: {
    subDealerId: string;
    dealerCode: string;
    dealerName: string;
    currentBalance: number;
  } | null;
  batchId?: string;
  voucherNumber?: string;
  supplierInvoiceNo?: string;
  invoiceDate?: string;
  invoiceDocumentUrl?: string;
  partyCode?: string;
  partyName?: string;
  createdBy: string;
  batchIndex?: number;
}): CommittedInwardPayload {
  const { units, branchId, plantId, entryMode, createdBy } = params;
  const purchaseSource = params.purchaseSource === "YBC_BUYBACK" ? "YBC_BUYBACK" : "OEM";
  const buybackDealer = purchaseSource === "YBC_BUYBACK" ? params.buybackSubDealer || null : null;
  if (!units.length) {
    throw new Error("At least one valid vehicle is required to create a Purchase Voucher.");
  }

  const branch = getBranchById(branchId);
  const plant = getSupplierPlantById(plantId);
  const now = new Date().toISOString();
  const stamp = Date.now().toString().slice(-6);
  const seqTag = String((params.batchIndex ?? 0) + 1).padStart(2, "0");

  const invoiceNo =
    (params.supplierInvoiceNo || units[0].invoiceNo || `YMH-INV-${stamp}`).trim();
  const cleanInvTag = invoiceNo.replace(/[^A-Z0-9]/gi, "").toUpperCase().slice(-8) || stamp;
  const invoiceDate = params.invoiceDate || units[0].invoiceDate || now.split("T")[0];
  const purchaseId = `PV-${branch.branchCode}-${cleanInvTag}-${stamp}-${seqTag}`;
  const voucherNumber = (
    params.voucherNumber || `MMC/${branch.branchCode}/PV/${stamp}-${seqTag}`
  ).trim();

  const items = groupUnitsIntoVoucherItems(units);
  const subtotal = roundInr(items.reduce((s, it) => s + it.grossAmount, 0));
  const taxAmount = roundInr(items.reduce((s, it) => s + it.gstAmount, 0));
  const cessAmount = roundInr(items.reduce((s, it) => s + it.cessAmount, 0));
  const grandTotal = roundInr(items.reduce((s, it) => s + it.netAmount, 0));

  const partyName = buybackDealer
    ? buybackDealer.dealerName
    : (params.partyName || units[0].partyName || plant.supplierName).trim();
  const partyCode = buybackDealer
    ? buybackDealer.dealerCode
    : (params.partyCode || units[0].partyCode || plant.defaultPartyCode).trim();

  const voucher: SprintVoucherRecord = {
    id: purchaseId,
    scopeId: branch.branchId,
    createdAt: now,
    updatedAt: now,
    createdBy,
    isActive: true,
    purchaseId,
    voucherNumber,
    batchId: params.batchId,
    entryMode,
    purchaseSource,
    sourceSubDealerId: buybackDealer?.subDealerId,
    sourceSubDealerCode: buybackDealer?.dealerCode,
    sourceSubDealerName: buybackDealer?.dealerName,
    supplierId: buybackDealer ? buybackDealer.subDealerId : plant.supplierId,
    supplierName: partyName,
    plantLocation: plant.plantLocation,
    partyCode,
    supplierInvoiceNo: invoiceNo,
    invoiceDate,
    invoiceDocumentUrl: params.invoiceDocumentUrl,
    branchId: branch.branchId,
    branchName: branch.branchName,
    totalQuantity: units.length,
    subtotal,
    taxAmount,
    cessAmount,
    grandTotal,
    status: "POSTED",
    items,
  };

  const legacyVoucher: PurchaseVoucher = {
    purchaseId,
    voucherNumber,
    supplierId: plant.supplierId,
    supplierName: partyName,
    supplierInvoiceNo: invoiceNo,
    purchaseDate: invoiceDate,
    branchId: branch.branchId,
    branchName: branch.branchName,
    locationId: "",
    locationName: `${branch.branchName} Branch`,
    storageBinId: "",
    binCode: branch.branchCode,
    taxClassId: plant.taxMode,
    totalQuantity: units.length,
    subtotal,
    discountTotal: 0,
    taxAmount: roundInr(taxAmount + cessAmount),
    grandTotal,
    status: "POSTED",
    createdBy,
    createdAt: now,
    postedAt: now,
    items: items.map((it) => ({
      itemId: it.itemId,
      modelId: it.modelId,
      modelName: `${it.modelName}${it.specCode ? ` (${it.specCode})` : ""}`,
      modelCode: it.modelCode,
      colorId: it.colorId,
      colorName: `${it.colorName}${it.colorCode ? ` (${it.colorCode})` : ""}`,
      quantity: it.quantity,
      purchaseRate: it.unitNet || it.unitGross,
      grossAmount: it.netAmount,
      chassisList: it.chassisList.map((ch) => ({
        chassisNumber: ch.chassisNumber,
        engineNumber: ch.engineNumber,
        keyNumber: ch.keyNumber,
        batteryNumber: ch.batteryNumber,
      })),
    })),
  };

  const legacyVehicles: VehicleRecord[] = [];
  const legacyMovements: StockMovement[] = [];

  units.forEach((u, idx) => {
    const vehicleId = `VEH-${purchaseId}-${idx + 1}`;
    legacyVehicles.push({
      vehicleId,
      chassisNumber: u.chassisNumber,
      engineNumber: u.engineNumber,
      modelId: u.modelCode || u.modelName,
      modelName: `${u.modelName}${u.specCode ? ` (${u.specCode})` : ""}`,
      modelCode: u.modelCode || "STD",
      colorId: u.colorCode || u.colorName,
      colorName: u.colorName || "Standard",
      purchaseId,
      supplierInvoiceNo: u.invoiceNo || invoiceNo,
      supplierId: plant.supplierId,
      purchaseRate: roundInr(u.netAmount || u.grossAmount),
      branchId: branch.branchId,
      branchName: branch.branchName,
      locationId: "",
      locationName: `${branch.branchName} Branch`,
      storageBinId: "",
      binCode: branch.branchCode,
      keyNumber: u.keyNumber || "",
      batteryNumber: u.batteryNumber || "",
      manufacturingDate: invoiceDate,
      status: "AVAILABLE",
      remarks: `Plant: ${plant.plantLocation} | Party Code: ${partyCode || "—"}`,
      createdAt: now,
      updatedAt: now,
    });

    legacyMovements.push({
      movementId: `MOV-${purchaseId}-${idx + 1}`,
      vehicleId,
      chassisNumber: u.chassisNumber,
      movementType: "PURCHASE",
      referenceType: "PURCHASE_VOUCHER",
      referenceId: purchaseId,
      toBranchId: branch.branchId,
      toBranchName: branch.branchName,
      quantity: 1,
      movementDate: now,
      createdBy,
      notes: `${entryMode === "BULK_DISPATCH" ? "Bulk Inward" : "Single Entry"} | ${plant.plantLocation} | Inv: ${invoiceNo}`,
      createdAt: now,
    });
  });

  return { voucher, legacyVoucher, legacyVehicles, legacyMovements, buybackSubDealer: buybackDealer };
}

export function buildSingleVoucherUnits(input: CreateSingleVoucherInput): NormalizedInwardUnit[] {
  const gross = roundInr(input.unitGross);
  const gst = roundInr((gross * input.gstPercent) / 100);
  const cess = roundInr(input.cessAmount);
  const net = roundInr(gross + gst + cess);

  return input.units.map((u) => ({
    chassisNumber: u.chassisNumber.toUpperCase().trim(),
    engineNumber: u.engineNumber.toUpperCase().trim(),
    modelCode: input.modelCode.toUpperCase().trim(),
    specCode: input.specCode.toUpperCase().trim(),
    modelName: input.modelName.trim(),
    colorCode: input.colorCode.toUpperCase().trim(),
    colorName: input.colorName.trim(),
    grossAmount: gross,
    gstAmount: gst,
    cessAmount: cess,
    netAmount: net,
    keyNumber: u.keyNumber?.trim() || "",
    batteryNumber: u.batteryNumber?.trim() || "",
    invoiceNo: input.supplierInvoiceNo.trim(),
    invoiceDate: input.invoiceDate,
  }));
}

