import { Unsubscribe } from "firebase/firestore";
import { COLLECTIONS } from "@/core/db/collections";
import { FIREBASE_DATABASE_ID } from "@/core/db/firebase-client";
import { BatchWriteOperation, FirestoreHelper } from "@/core/db/firestore.helper";
import type { SprintVoucherRecord } from "@/features/purchase-vouchers/purchaseVouchers.schema";
import type { SubDealerRecord } from "@/features/ybc-registry";
import { roundInr } from "@/shared/utils/currency";
import { AccountsOpResult } from "./accounts.schema";
import { SupplierLedgerEntryRecord } from "./supplierLedger.schema";
import {
  buildBackfillSupplierLedgerOps,
  normalizeSupplierLedgerEntries,
  safeSupplierDocId,
} from "./supplierLedger.service";

export class SupplierLedgerRepo {
  public static subscribeEntries(
    branchId: string | undefined,
    onData: (rows: SupplierLedgerEntryRecord[]) => void,
    onError?: (err: Error) => void
  ): Unsubscribe {
    return FirestoreHelper.subscribe<SupplierLedgerEntryRecord>(
      COLLECTIONS.SUPPLIER_LEDGER,
      branchId,
      (rows) => onData(normalizeSupplierLedgerEntries(rows)),
      onError
    );
  }

  public static async listEntries(
    branchId?: string
  ): Promise<SupplierLedgerEntryRecord[]> {
    const rows = await FirestoreHelper.list<SupplierLedgerEntryRecord>(
      COLLECTIONS.SUPPLIER_LEDGER,
      branchId
    );
    return normalizeSupplierLedgerEntries(rows);
  }

  public static async saveEntry(
    entry: SupplierLedgerEntryRecord
  ): Promise<AccountsOpResult<SupplierLedgerEntryRecord>> {
    try {
      const ops: BatchWriteOperation[] = [
        {
          collectionName: COLLECTIONS.SUPPLIER_LEDGER,
          id: safeSupplierDocId(entry.entryId),
          data: entry as unknown as Record<string, unknown>,
        },
      ];

      // Mirror entry into YBC sub-dealer ledger & update balance atomically when a sub-dealer is chosen
      if (entry.subDealerId) {
        const dealerDocId = safeSupplierDocId(entry.subDealerId);
        const dealer = await FirestoreHelper.getById<SubDealerRecord>(
          COLLECTIONS.SUB_DEALERS,
          dealerDocId
        );
        if (dealer) {
          const ybcEntryId = `YBCLED-OEM-${safeSupplierDocId(entry.entryId)}`;
          const ybcDebit = roundInr(entry.credit || 0);  // Excel CREDIT (billed) -> stored DR
          const ybcCredit = roundInr(entry.debit || 0);  // Excel DEBIT (received) -> stored CR
          const nextBalance = roundInr((dealer.currentBalance || 0) + ybcDebit - ybcCredit);

          ops.push({
            collectionName: COLLECTIONS.YBC_LEDGER,
            id: ybcEntryId,
            data: {
              id: ybcEntryId,
              entryId: ybcEntryId,
              scopeId: dealer.parentBranchId || entry.branchId || "BR001",
              voucherNo: entry.voucherNo,
              subDealerId: dealer.subDealerId,
              subDealerCode: dealer.dealerCode,
              subDealerName: dealer.dealerName,
              entryDate: entry.entryDate,
              txType: "ADJUSTMENT",
              description: entry.description,
              referenceNo: entry.referenceNo || entry.voucherNo,
              paymentMode: entry.paymentMode,
              debit: ybcDebit,
              credit: ybcCredit,
              remarks: entry.remarks || undefined,
              createdBy: entry.createdBy,
              createdAt: entry.createdAt,
              updatedAt: entry.updatedAt,
              isActive: true,
            },
          });
          ops.push({
            collectionName: COLLECTIONS.SUB_DEALERS,
            id: dealerDocId,
            data: {
              currentBalance: nextBalance,
              updatedAt: entry.updatedAt,
            },
          });
        }
      }

      await FirestoreHelper.commitBatch(ops);
      return {
        synced: true,
        databaseId: FIREBASE_DATABASE_ID,
        writtenOps: ops.length,
        data: entry,
      };
    } catch (err: unknown) {
      return {
        synced: false,
        databaseId: FIREBASE_DATABASE_ID,
        writtenOps: 0,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  public static async backfillFromVouchers(params: {
    vouchers: SprintVoucherRecord[];
    createdBy?: string;
  }): Promise<AccountsOpResult<{ insertedCount: number }>> {
    try {
      const existing = await this.listEntries("ALL");
      const existingVoucherIds = new Set(
        existing
          .filter((e) => e.entryGranularity === "VOUCHER" || Array.isArray(e.chassisItems))
          .map((e) => safeSupplierDocId(e.entryId))
      );
      const ops = buildBackfillSupplierLedgerOps({
        vouchers: params.vouchers,
        existingVoucherEntryIds: existingVoucherIds,
        createdBy: params.createdBy,
      });
      if (ops.length === 0) {
        return {
          synced: true,
          databaseId: FIREBASE_DATABASE_ID,
          writtenOps: 0,
          data: { insertedCount: 0 },
        };
      }
      await FirestoreHelper.commitBatch(ops);
      return {
        synced: true,
        databaseId: FIREBASE_DATABASE_ID,
        writtenOps: ops.length,
        data: { insertedCount: ops.length },
      };
    } catch (err: unknown) {
      return {
        synced: false,
        databaseId: FIREBASE_DATABASE_ID,
        writtenOps: 0,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }
}
