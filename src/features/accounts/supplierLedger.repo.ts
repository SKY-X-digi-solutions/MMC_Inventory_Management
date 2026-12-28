import { Unsubscribe } from "firebase/firestore";
import { COLLECTIONS } from "@/core/db/collections";
import { FIREBASE_DATABASE_ID } from "@/core/db/firebase-client";
import { FirestoreHelper } from "@/core/db/firestore.helper";
import type { SprintVoucherRecord } from "@/features/purchase-vouchers/purchaseVouchers.schema";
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
      await FirestoreHelper.create(
        COLLECTIONS.SUPPLIER_LEDGER,
        safeSupplierDocId(entry.entryId),
        entry as unknown as Record<string, unknown>
      );
      return {
        synced: true,
        databaseId: FIREBASE_DATABASE_ID,
        writtenOps: 1,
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
