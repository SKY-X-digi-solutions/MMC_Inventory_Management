import {
  getBranchById,
  getLocalDealershipBranches,
} from "@/core/config";
import { COLLECTIONS } from "@/core/db/collections";
import { BatchWriteOperation } from "@/core/db/firestore.helper";
import { buildSupplierLedgerOpsForInward } from "@/features/accounts/supplierLedger.service";
import { CommittedInwardPayload } from "@/features/purchase-vouchers/purchaseVouchers.schema";
import { roundInr } from "@/shared/utils/currency";
import { InventorySummary, VehicleRecord } from "@/types/inventory";
import { BranchStockSnapshot, BranchVehicleDoc } from "./branchStock.schema";

export function safeFirestoreDocId(raw: string): string {
  return raw.toUpperCase().trim().replace(/[^A-Z0-9_-]/g, "_");
}

/**
 * Builds the atomic multi-collection batch for Day 5 Inward-to-Branch Stock Sync:
 * 1. branches/{branchId} — active branch master metadata + last inward timestamp
 * 2. purchaseVouchers/{purchaseId} — full purchase voucher & grouped items
 * 3. vehicles/{vehicleId} — live AVAILABLE branch stock records
 * 4. vehicleIdentifiers/CHASSIS_* & ENGINE_* — global duplicate guard locks
 * 5. stockMovements/{movementId} — opening INWARD/PURCHASE timeline audit logs
 */
export function buildBranchStockBatchOps(
  payload: CommittedInwardPayload
): BatchWriteOperation[] {
  const { voucher, legacyVehicles, legacyMovements } = payload;
  const branch = getBranchById(voucher.branchId);
  const now = new Date().toISOString();

  const ops: BatchWriteOperation[] = [
    {
      collectionName: COLLECTIONS.BRANCHES,
      id: safeFirestoreDocId(branch.branchId),
      data: {
        id: branch.branchId,
        scopeId: branch.branchId,
        branchId: branch.branchId,
        branchCode: branch.branchCode,
        branchName: branch.branchName,
        mmcDealerId: branch.mmcDealerId,
        syncToMmc: branch.syncToMmc,
        isHeadquarters: branch.isHeadquarters,
        city: branch.city,
        address: branch.address,
        phone: branch.phone,
        lastInwardAt: now,
        lastVoucherNumber: voucher.voucherNumber,
        isActive: true,
        updatedAt: now,
        createdBy: voucher.createdBy,
      },
    },
    {
      collectionName: COLLECTIONS.PURCHASE_VOUCHERS,
      id: safeFirestoreDocId(voucher.purchaseId),
      data: {
        ...voucher,
        mmcDealerId: branch.mmcDealerId,
        syncToMmc: branch.syncToMmc,
      } as unknown as Record<string, unknown>,
    },
  ];

  legacyVehicles.forEach((veh) => {
    const vehicleDoc: BranchVehicleDoc = {
      ...veh,
      id: veh.vehicleId,
      scopeId: branch.branchId,
      createdBy: voucher.createdBy,
      isActive: true,
      branchId: branch.branchId,
      branchName: branch.branchName,
      homeBranchId: branch.branchId,
      currentHolderType: "BRANCH",
      currentBranchId: branch.branchId,
      currentSubDealerId: null,
      lastTransferId: null,
      plantLocation: voucher.plantLocation,
      invoiceDocumentUrl: voucher.invoiceDocumentUrl,
      inwardDate: voucher.invoiceDate,
      mmcDealerId: branch.mmcDealerId,
      syncToMmc: branch.syncToMmc,
      mmcSynced: false,
      status: "AVAILABLE",
    };

    ops.push({
      collectionName: COLLECTIONS.VEHICLES,
      id: safeFirestoreDocId(veh.vehicleId),
      data: vehicleDoc as unknown as Record<string, unknown>,
    });

    if (veh.chassisNumber) {
      const chNorm = veh.chassisNumber.toUpperCase().trim();
      const chKey = `CHASSIS_${safeFirestoreDocId(chNorm)}`;
      ops.push({
        collectionName: COLLECTIONS.VEHICLE_IDENTIFIERS,
        id: chKey,
        data: {
          id: chKey,
          scopeId: branch.branchId,
          branchId: branch.branchId,
          identifierType: "CHASSIS",
          normalizedValue: chNorm,
          vehicleId: veh.vehicleId,
          purchaseId: voucher.purchaseId,
          createdAt: veh.createdAt,
          updatedAt: veh.updatedAt,
          createdBy: voucher.createdBy,
          isActive: true,
        },
      });
    }

    if (veh.engineNumber) {
      const engNorm = veh.engineNumber.toUpperCase().trim();
      const engKey = `ENGINE_${safeFirestoreDocId(engNorm)}`;
      ops.push({
        collectionName: COLLECTIONS.VEHICLE_IDENTIFIERS,
        id: engKey,
        data: {
          id: engKey,
          scopeId: branch.branchId,
          branchId: branch.branchId,
          identifierType: "ENGINE",
          normalizedValue: engNorm,
          vehicleId: veh.vehicleId,
          purchaseId: voucher.purchaseId,
          createdAt: veh.createdAt,
          updatedAt: veh.updatedAt,
          createdBy: voucher.createdBy,
          isActive: true,
        },
      });
    }
  });

  legacyMovements.forEach((mov) => {
    const isBuyback = voucher.purchaseSource === "YBC_BUYBACK" && payload.buybackSubDealer;
    ops.push({
      collectionName: COLLECTIONS.STOCK_MOVEMENTS,
      id: safeFirestoreDocId(mov.movementId),
      data: {
        ...mov,
        id: mov.movementId,
        scopeId: branch.branchId,
        fromHolder: isBuyback
          ? `${payload.buybackSubDealer!.dealerName} (${payload.buybackSubDealer!.dealerCode})`
          : `India Yamaha Motors (${voucher.plantLocation})`,
        toHolder: `${branch.branchName} (${branch.branchCode})`,
        mmcSynced: false,
        createdBy: voucher.createdBy,
        updatedAt: mov.createdAt,
        isActive: true,
      },
    });
  });

  // Auto-post financial ledger entry atomically inside the same inward batch:
  // - YBC Sub-Dealer buy-back => YBC_LEDGER ([PURCHASED VEHICLE]) + decrement dealer due
  // - India Yamaha Motors OEM inward => SUPPLIER_LEDGER per-chassis purchase entry
  if (voucher.purchaseSource === "YBC_BUYBACK" && payload.buybackSubDealer) {
    const dealer = payload.buybackSubDealer;
    let totalBuybackCredit = 0;

    legacyVehicles.forEach((veh, idx) => {
      const rate = roundInr(Number(veh.purchaseRate) || 0);
      if (rate <= 0) return;
      totalBuybackCredit = roundInr(totalBuybackCredit + rate);
      const ledgerId = `YBCLED-BUY-${safeFirestoreDocId(voucher.purchaseId)}-${idx + 1}`;
      ops.push({
        collectionName: COLLECTIONS.YBC_LEDGER,
        id: ledgerId,
        data: {
          id: ledgerId,
          entryId: ledgerId,
          scopeId: branch.branchId,
          voucherNo: voucher.voucherNumber,
          subDealerId: dealer.subDealerId,
          subDealerCode: dealer.dealerCode,
          subDealerName: dealer.dealerName,
          entryDate: (voucher.invoiceDate || now).slice(0, 10),
          txType: "VEHICLE_PURCHASE_FROM_DEALER",
          description: `${veh.modelName} - ${veh.chassisNumber} - [PURCHASED VEHICLE]`,
          referenceNo: voucher.supplierInvoiceNo || voucher.voucherNumber,
          debit: 0,
          credit: rate,
          quantity: 1,
          vehicleId: veh.vehicleId,
          chassisNumber: veh.chassisNumber,
          modelCode: veh.modelCode,
          modelName: veh.modelName,
          createdBy: voucher.createdBy,
          createdAt: now,
          updatedAt: now,
          isActive: true,
        },
      });
    });

    if (totalBuybackCredit > 0) {
      ops.push({
        collectionName: COLLECTIONS.SUB_DEALERS,
        id: safeFirestoreDocId(dealer.subDealerId),
        data: {
          currentBalance: roundInr((dealer.currentBalance || 0) - totalBuybackCredit),
          updatedAt: now,
        },
      });
    }
  } else {
    ops.push(
      ...buildSupplierLedgerOpsForInward({
        voucher,
        vehicles: legacyVehicles,
      })
    );
  }

  return ops;
}

/**
 * Computes live Stock Yard InventorySummary cards directly from Firestore vehicle records.
 */
export function computeInventorySummaries(vehicles: VehicleRecord[]): InventorySummary[] {
  const map = new Map<string, InventorySummary>();

  vehicles.forEach((v) => {
    const key = `${v.branchId}_${v.modelId}_${v.colorId}`;
    let entry = map.get(key);
    if (!entry) {
      entry = {
        summaryId: key,
        branchId: v.branchId,
        branchName: v.branchName,
        modelId: v.modelId,
        modelName: v.modelName,
        colorId: v.colorId,
        colorName: v.colorName,
        colorCode: v.colorCode,
        availableQuantity: 0,
        reservedQuantity: 0,
        inTransitQuantity: 0,
        soldQuantity: 0,
        damagedQuantity: 0,
        updatedAt: v.updatedAt || v.createdAt,
      };
      map.set(key, entry);
    }

    if (v.status === "AVAILABLE") entry.availableQuantity += 1;
    else if (v.status === "RESERVED") entry.reservedQuantity += 1;
    else if (v.status === "IN_TRANSIT" || v.status === "TRANSFER_PENDING") entry.inTransitQuantity += 1;
    else if (v.status === "SOLD" || v.status === "DELIVERED") entry.soldQuantity += 1;
    else if (v.status === "DAMAGED") entry.damagedQuantity = (entry.damagedQuantity || 0) + 1;

    if (v.updatedAt && v.updatedAt > entry.updatedAt) {
      entry.updatedAt = v.updatedAt;
    }
  });

  return Array.from(map.values()).sort((a, b) => b.availableQuantity - a.availableQuantity);
}

/**
 * Computes per-branch availability snapshots for all configured dealership branches.
 */
export function computeBranchStockSnapshots(
  vehicles: VehicleRecord[]
): BranchStockSnapshot[] {
  return getLocalDealershipBranches().map((branch) => {
    const branchUnits = vehicles.filter((v) => v.branchId === branch.branchId);
    return {
      branchId: branch.branchId,
      branchCode: branch.branchCode,
      branchName: branch.branchName,
      mmcDealerId: branch.mmcDealerId,
      syncToMmc: branch.syncToMmc,
      totalUnits: branchUnits.length,
      availableUnits: branchUnits.filter((v) => v.status === "AVAILABLE").length,
      reservedUnits: branchUnits.filter((v) => v.status === "RESERVED").length,
      inTransitUnits: branchUnits.filter(
        (v) => v.status === "IN_TRANSIT" || v.status === "TRANSFER_PENDING"
      ).length,
      soldUnits: branchUnits.filter((v) => v.status === "SOLD" || v.status === "DELIVERED").length,
    };
  });
}

