import { getBranchById } from "@/core/config";

const DEFAULT_BRANCH_ID = "BR001";
import { COLLECTIONS } from "@/core/db/collections";
import { BatchWriteOperation } from "@/core/db/firestore.helper";
import { resolveVehicleWholesaleRate } from "@/features/transfers/transfers.service";
import { SubDealerRecord } from "@/features/ybc-registry";
import { roundInr } from "@/shared/utils/currency";
import { VehicleRecord } from "@/types/inventory";
import {
  CreateLedgerEntryInput,
  DealerAccountSummary,
  RecordVehicleReturnInput,
  ReturnedVehicleItem,
  VehicleReturnRecord,
  YbcLedgerEntryRecord,
  YbcLedgerTxType,
} from "./accounts.schema";

export function safeAccountDocId(raw: string): string {
  return raw.replace(/[^A-Za-z0-9_-]/g, "_");
}

/**
 * `defaultSide` is the STORED accounting side (DR = billed to dealer, CR = received).
 * Labels follow the client Excel ledger, where DEBIT = received and CREDIT = billed.
 */
export const LEDGER_TX_META: Record<
  YbcLedgerTxType,
  { label: string; defaultSide: "DR" | "CR"; badgeClass: string; hint: string }
> = {
  VEHICLE_DISPATCH: {
    label: "Vehicle Billed (Credit)",
    defaultSide: "DR",
    badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
    hint: "Vehicle batch transferred to YBC dealer",
  },
  PAYMENT_RECEIVED: {
    label: "Payment Received (Debit)",
    defaultSide: "CR",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
    hint: "Cash / Bank / UPI / Finance amount received from YBC",
  },
  SPARES_BILLING: {
    label: "Spares Given (Credit)",
    defaultSide: "DR",
    badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
    hint: "Spares billed/supplied to YBC dealer",
  },
  COUPON: {
    label: "Coupon (Debit)",
    defaultSide: "CR",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
    hint: "Coupon debit adjusted to YBC account",
  },
  OFFER_AMOUNT: {
    label: "Offer Amount (Debit)",
    defaultSide: "CR",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
    hint: "Scheme / offer debit given to YBC",
  },
  SPECIAL_OFFER: {
    label: "Special Offer (Debit)",
    defaultSide: "CR",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
    hint: "Special seasonal/volume offer debit",
  },
  VEHICLE_RETURN: {
    label: "Vehicle Return (Debit)",
    defaultSide: "CR",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
    hint: "Auto debit when vehicle returns to Inventory",
  },
  VEHICLE_PURCHASE_FROM_DEALER: {
    label: "Purchased from YBC (Debit)",
    defaultSide: "CR",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
    hint: "Auto debit when vehicle is purchased back from YBC sub-dealer",
  },
  DEALER_PAYOUT: {
    label: "Payout to YBC (Credit)",
    defaultSide: "DR",
    badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
    hint: "Refund / excess paid back from our end to YBC",
  },
  ADJUSTMENT: {
    label: "Misc Adjustment",
    defaultSide: "CR",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
    hint: "Manual debit or credit adjustment",
  },
};

export function buildSequentialReturnNoteNo(
  branchCode: string,
  existing: VehicleReturnRecord[]
): string {
  const now = new Date();
  const ym = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}`;
  const prefix = `RET-${branchCode}-${ym}-`;
  let maxSeq = 0;
  existing.forEach((r) => {
    if (r.returnNoteNo?.startsWith(prefix)) {
      const n = Number.parseInt(r.returnNoteNo.slice(prefix.length), 10);
      if (Number.isFinite(n) && n > maxSeq) maxSeq = n;
    }
  });
  return `${prefix}${String(maxSeq + 1).padStart(4, "0")}`;
}

export function buildSequentialLedgerVoucherNo(
  dealerCode: string,
  existing: YbcLedgerEntryRecord[]
): string {
  const now = new Date();
  const ym = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}`;
  const code = (dealerCode || "YBC").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
  const prefix = `YBC-${code}-${ym}-`;
  let maxSeq = 0;
  existing.forEach((e) => {
    if (e.voucherNo?.startsWith(prefix)) {
      const n = Number.parseInt(e.voucherNo.slice(prefix.length), 10);
      if (Number.isFinite(n) && n > maxSeq) maxSeq = n;
    }
  });
  return `${prefix}${String(maxSeq + 1).padStart(4, "0")}`;
}

export function computeDealerBalance(
  openingBalance: number,
  entries: YbcLedgerEntryRecord[]
): {
  totalDebit: number;
  totalCredit: number;
  closingBalance: number;
  balanceStatus: "RECEIVABLE" | "EXCESS_PAYABLE" | "SETTLED";
} {
  let totalDebit = 0;
  let totalCredit = 0;
  entries.forEach((e) => {
    totalDebit += Number(e.debit) || 0;
    totalCredit += Number(e.credit) || 0;
  });
  totalDebit = roundInr(totalDebit);
  totalCredit = roundInr(totalCredit);
  const closingBalance = roundInr((Number(openingBalance) || 0) + totalDebit - totalCredit);
  const balanceStatus =
    closingBalance > 0.01
      ? "RECEIVABLE"
      : closingBalance < -0.01
      ? "EXCESS_PAYABLE"
      : "SETTLED";
  return { totalDebit, totalCredit, closingBalance, balanceStatus };
}

export function buildDealerSummaries(params: {
  dealers: SubDealerRecord[];
  entries: YbcLedgerEntryRecord[];
  vehicles: VehicleRecord[];
  returns: VehicleReturnRecord[];
}): DealerAccountSummary[] {
  const { dealers, entries, vehicles, returns } = params;
  const today = new Date().toISOString().slice(0, 10);

  return dealers
    .map((d) => {
      const dEntries = entries.filter((e) => e.subDealerId === d.subDealerId);
      const { totalDebit, totalCredit, closingBalance, balanceStatus } =
        computeDealerBalance(d.openingBalance || 0, dEntries);

      const liveHeldCount = vehicles.filter(
        (v) => v.status === "WITH_DEALER" && v.currentSubDealerId === d.subDealerId
      ).length;

      const folder = d.stockFolderSummary || {
        openStock: 0,
        transferredIn: 0,
        returned: 0,
        manualSold: 0,
        closingWithDealer: liveHeldCount,
      };

      const todayEntries = dEntries.filter((e) => (e.entryDate || "").slice(0, 10) === today);
      const todayDispatched = todayEntries
        .filter((e) => e.txType === "VEHICLE_DISPATCH")
        .reduce((s, e) => s + (Number(e.quantity) || 0), 0);
      const todayReturned = returns
        .filter(
          (r) =>
            r.fromSubDealerId === d.subDealerId &&
            (r.returnDate || "").slice(0, 10) === today
        )
        .reduce((s, r) => s + (r.totalQuantity || 0), 0);
      const todayPayments = roundInr(
        todayEntries
          .filter((e) => e.txType === "PAYMENT_RECEIVED")
          .reduce((s, e) => s + (Number(e.credit) || 0), 0)
      );

      return {
        subDealerId: d.subDealerId,
        dealerCode: d.dealerCode,
        dealerName: d.dealerName,
        dealerType: d.dealerType,
        city: d.city,
        mobile: d.mobile,
        parentBranchId: d.parentBranchId,
        parentBranchName: d.parentBranchName,
        openingBalance: roundInr(d.openingBalance || 0),
        totalDebit,
        totalCredit,
        closingBalance,
        balanceStatus,
        openStock: folder.openStock || 0,
        transferredIn: folder.transferredIn || 0,
        returned: folder.returned || 0,
        manualSold: folder.manualSold || 0,
        closingWithDealer: liveHeldCount > 0 ? liveHeldCount : folder.closingWithDealer || 0,
        todayDispatched,
        todayReturned,
        todaySold: 0,
        todayPayments,
        entryCount: dEntries.length,
      };
    })
    .sort((a, b) => Math.abs(b.closingBalance) - Math.abs(a.closingBalance));
}

export function buildLedgerEntryRecord(params: {
  input: CreateLedgerEntryInput;
  dealer: SubDealerRecord;
  existingEntries: YbcLedgerEntryRecord[];
  createdBy: string;
}): YbcLedgerEntryRecord {
  const { input, dealer, existingEntries, createdBy } = params;
  const now = new Date().toISOString();
  const amount = roundInr(Math.max(0, Number(input.amount) || 0));
  const meta = LEDGER_TX_META[input.txType];
  const side = input.txType === "ADJUSTMENT" ? input.direction || "CR" : meta.defaultSide;
  const voucherNo = buildSequentialLedgerVoucherNo(dealer.dealerCode, existingEntries);
  const entryId = `YBCLED-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

  return {
    id: entryId,
    entryId,
    scopeId: dealer.parentBranchId || DEFAULT_BRANCH_ID,
    voucherNo,
    subDealerId: dealer.subDealerId,
    subDealerCode: dealer.dealerCode,
    subDealerName: dealer.dealerName,
    entryDate: input.entryDate || now.slice(0, 10),
    txType: input.txType,
    description: input.description.trim() || meta.label,
    referenceNo: input.referenceNo?.trim() || undefined,
    paymentMode: input.paymentMode,
    debit: side === "DR" ? amount : 0,
    credit: side === "CR" ? amount : 0,
    quantity: input.quantity,
    remarks: input.remarks?.trim() || undefined,
    createdBy: createdBy || "Admin",
    createdAt: now,
    updatedAt: now,
    isActive: true,
  };
}

export function buildLedgerPostBatchOps(params: {
  entry: YbcLedgerEntryRecord;
  dealer: SubDealerRecord;
}): BatchWriteOperation[] {
  const { entry, dealer } = params;
  const now = new Date().toISOString();
  const nextBalance = roundInr((dealer.currentBalance || 0) + entry.debit - entry.credit);

  return [
    {
      collectionName: COLLECTIONS.YBC_LEDGER,
      id: safeAccountDocId(entry.entryId),
      data: entry as unknown as Record<string, unknown>,
    },
    {
      collectionName: COLLECTIONS.SUB_DEALERS,
      id: safeAccountDocId(dealer.subDealerId),
      data: {
        currentBalance: nextBalance,
        updatedAt: now,
      },
    },
  ];
}

export function buildReturnRecordAndBatchOps(params: {
  input: RecordVehicleReturnInput;
  vehicles: VehicleRecord[];
  subDealer: SubDealerRecord | null;
  existingReturns: VehicleReturnRecord[];
  existingLedgerEntries: YbcLedgerEntryRecord[];
  createdBy: string;
}): {
  record: VehicleReturnRecord;
  ledgerEntry: YbcLedgerEntryRecord | null;
  ops: BatchWriteOperation[];
} {
  const {
    input,
    vehicles,
    subDealer,
    existingReturns,
    existingLedgerEntries,
    createdBy,
  } = params;

  const now = new Date().toISOString();
  const destBranch = getBranchById(input.toBranchId || DEFAULT_BRANCH_ID);
  const fromBranch = input.fromBranchId ? getBranchById(input.fromBranchId) : null;
  const isDealerReturn = input.sourceType !== "BRANCH";
  const returnNoteNo = buildSequentialReturnNoteNo(destBranch.branchCode, existingReturns);
  const returnId = `RET-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

  const items: ReturnedVehicleItem[] = vehicles.map((v) => ({
    vehicleId: v.vehicleId,
    chassisNumber: v.chassisNumber,
    engineNumber: v.engineNumber,
    modelCode: v.modelCode || "",
    modelName: v.modelName,
    colorName: v.colorName,
    creditRate: isDealerReturn ? resolveVehicleWholesaleRate(v) : 0,
  }));

  const totalCreditAmount = roundInr(items.reduce((s, it) => s + it.creditRate, 0));

  // One ledger line per returned chassis (client YBC ledger format).
  const ledgerEntries: YbcLedgerEntryRecord[] = [];
  if (isDealerReturn && subDealer && totalCreditAmount > 0) {
    items.forEach((item, idx) => {
      if (item.creditRate <= 0) return;
      const entry = buildLedgerEntryRecord({
        input: {
          subDealerId: subDealer.subDealerId,
          entryDate: input.returnDate || now.slice(0, 10),
          txType: "VEHICLE_RETURN",
          amount: item.creditRate,
          description: `${item.modelName} - ${item.chassisNumber} [RETURN]`,
          referenceNo: returnNoteNo,
          quantity: 1,
          remarks: input.reason || input.remarks,
        },
        dealer: subDealer,
        existingEntries: existingLedgerEntries,
        createdBy,
      });
      const entryId = `YBCLED-RET-${safeAccountDocId(returnId)}-${idx + 1}`;
      ledgerEntries.push({
        ...entry,
        id: entryId,
        entryId,
        voucherNo: returnNoteNo,
        vehicleId: item.vehicleId,
        chassisNumber: item.chassisNumber,
        modelCode: item.modelCode,
        modelName: item.modelName,
      });
    });
  }
  const ledgerEntry = ledgerEntries[0] || null;

  const record: VehicleReturnRecord = {
    id: returnId,
    returnId,
    scopeId: destBranch.branchId,
    returnNoteNo,
    sourceType: input.sourceType,
    fromSubDealerId: subDealer?.subDealerId,
    fromSubDealerName: subDealer?.dealerName,
    fromBranchId: fromBranch?.branchId,
    fromBranchName: fromBranch?.branchName,
    toBranchId: destBranch.branchId,
    toBranchName: destBranch.branchName,
    returnDate: input.returnDate || now.slice(0, 10),
    dcNumber: input.dcNumber?.trim().toUpperCase() || undefined,
    vehicleDetails: input.vehicleDetails?.trim() || undefined,
    reason: input.reason.trim() || "Returned to Inventory",
    remarks: input.remarks?.trim() || undefined,
    items,
    totalQuantity: items.length,
    totalCreditAmount,
    ledgerEntryId: ledgerEntry?.entryId,
    recordedBy: createdBy || "Admin",
    createdBy: createdBy || "Admin",
    createdAt: now,
    updatedAt: now,
    isActive: true,
  };

  const ops: BatchWriteOperation[] = [
    {
      collectionName: COLLECTIONS.VEHICLE_RETURNS,
      id: safeAccountDocId(returnId),
      data: record as unknown as Record<string, unknown>,
    },
  ];

  const fromLabel = subDealer
    ? `${subDealer.dealerName} (${subDealer.dealerCode})`
    : fromBranch
    ? `${fromBranch.branchName} (${fromBranch.branchCode})`
    : "External";

  items.forEach((item, idx) => {
    // Move vehicle cleanly back into Tirupattur Inventory & remove from dealer folder
    ops.push({
      collectionName: COLLECTIONS.VEHICLES,
      id: safeAccountDocId(item.vehicleId),
      data: {
        scopeId: destBranch.branchId,
        branchId: destBranch.branchId,
        branchName: destBranch.branchName,
        currentBranchId: destBranch.branchId,
        currentHolderType: "BRANCH",
        currentSubDealerId: null,
        mmcDealerId: destBranch.mmcDealerId,
        syncToMmc: destBranch.syncToMmc,
        status: "AVAILABLE",
        isReturned: true,
        lastReturnId: returnId,
        updatedAt: now,
      },
    });

    const movId = `MOV-RET-${safeAccountDocId(returnId)}-${idx + 1}`;
    ops.push({
      collectionName: COLLECTIONS.STOCK_MOVEMENTS,
      id: movId,
      data: {
        id: movId,
        movementId: movId,
        scopeId: destBranch.branchId,
        vehicleId: item.vehicleId,
        chassisNumber: item.chassisNumber,
        movementType: isDealerReturn ? "DEALER_RETURN" : "RETURN_IN",
        referenceType: "RETURN",
        referenceId: returnId,
        fromBranchId: fromBranch?.branchId || null,
        fromBranchName: fromLabel,
        toBranchId: destBranch.branchId,
        toBranchName: destBranch.branchName,
        fromHolder: fromLabel,
        toHolder: `${destBranch.branchName} (${destBranch.branchCode})`,
        mmcSynced: false,
        quantity: 1,
        movementDate: now,
        createdBy: createdBy || "Admin",
        createdAt: now,
        updatedAt: now,
        notes: `${returnNoteNo}${record.dcNumber ? ` | DC: ${record.dcNumber}` : ""}${
          record.vehicleDetails ? ` | ${record.vehicleDetails}` : ""
        } | ${record.reason}`,
        isActive: true,
      },
    });
  });

  if (isDealerReturn && subDealer) {
    const prev = subDealer.stockFolderSummary || {
      openStock: 0,
      transferredIn: 0,
      returned: 0,
      manualSold: 0,
      closingWithDealer: 0,
    };
    const qty = items.length;
    const nextBalance = roundInr((subDealer.currentBalance || 0) - totalCreditAmount);

    ops.push({
      collectionName: COLLECTIONS.SUB_DEALERS,
      id: safeAccountDocId(subDealer.subDealerId),
      data: {
        currentBalance: nextBalance,
        stockFolderSummary: {
          ...prev,
          returned: (prev.returned || 0) + qty,
          closingWithDealer: Math.max(0, (prev.closingWithDealer || 0) - qty),
        },
        updatedAt: now,
      },
    });

    ledgerEntries.forEach((entry) => {
      ops.push({
        collectionName: COLLECTIONS.YBC_LEDGER,
        id: safeAccountDocId(entry.entryId),
        data: entry as unknown as Record<string, unknown>,
      });
    });
  }

  return { record, ledgerEntry, ops };
}

export function buildManualDealerSaleBatchOps(params: {
  vehicle: VehicleRecord;
  dealer: SubDealerRecord;
  saleDate: string;
  customerNote?: string;
  createdBy: string;
}): BatchWriteOperation[] {
  const { vehicle, dealer, saleDate, customerNote, createdBy } = params;
  const now = new Date().toISOString();
  const prev = dealer.stockFolderSummary || {
    openStock: 0,
    transferredIn: 0,
    returned: 0,
    manualSold: 0,
    closingWithDealer: 0,
  };
  const movId = `MOV-DSALE-${Date.now()}-${safeAccountDocId(vehicle.vehicleId)}`;

  return [
    {
      collectionName: COLLECTIONS.VEHICLES,
      id: safeAccountDocId(vehicle.vehicleId),
      data: {
        status: "SOLD",
        soldAt: (saleDate || now).slice(0, 10),
        registrationStatus: "PENDING",
        updatedAt: now,
      },
    },
    {
      collectionName: COLLECTIONS.SUB_DEALERS,
      id: safeAccountDocId(dealer.subDealerId),
      data: {
        stockFolderSummary: {
          ...prev,
          manualSold: (prev.manualSold || 0) + 1,
          closingWithDealer: Math.max(0, (prev.closingWithDealer || 0) - 1),
        },
        updatedAt: now,
      },
    },
    {
      collectionName: COLLECTIONS.STOCK_MOVEMENTS,
      id: movId,
      data: {
        id: movId,
        movementId: movId,
        scopeId: dealer.parentBranchId || DEFAULT_BRANCH_ID,
        vehicleId: vehicle.vehicleId,
        chassisNumber: vehicle.chassisNumber,
        movementType: "DEALER_SALE",
        referenceType: "DEALER_FOLDER",
        referenceId: dealer.subDealerId,
        fromHolder: `${dealer.dealerName} (${dealer.dealerCode})`,
        toHolder: customerNote?.trim() || "Retail Customer (YBC Sale)",
        mmcSynced: false,
        quantity: 1,
        movementDate: saleDate || now,
        createdBy: createdBy || "Admin",
        createdAt: now,
        updatedAt: now,
        notes: customerNote?.trim() || `Marked sold in ${dealer.dealerName} folder`,
        isActive: true,
      },
    },
  ];
}

