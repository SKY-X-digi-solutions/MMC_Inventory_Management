import { Unsubscribe } from "firebase/firestore";
import { COLLECTIONS } from "@/core/db/collections";
import { FIREBASE_DATABASE_ID } from "@/core/db/firebase-client";
import { FirestoreHelper } from "@/core/db/firestore.helper";
import { PricingModelRecord } from "@/features/pricing-models";
import { SubDealerRecord } from "@/features/ybc-registry";
import { VehicleRecord } from "@/types/inventory";
import {
  AccountsOpResult,
  CreateLedgerEntryInput,
  RecordVehicleReturnInput,
  VehicleReturnRecord,
  YbcLedgerEntryRecord,
} from "./accounts.schema";
import {
  buildLedgerEntryRecord,
  buildLedgerPostBatchOps,
  buildManualDealerSaleBatchOps,
  buildReturnRecordAndBatchOps,
  safeAccountDocId,
} from "./accounts.service";
import { buildRegistrationDoneBatchOps } from "./registration.service";

function sortReturns(rows: VehicleReturnRecord[]): VehicleReturnRecord[] {
  return [...rows].sort(
    (a, b) =>
      new Date(b.returnDate || b.createdAt || 0).getTime() -
      new Date(a.returnDate || a.createdAt || 0).getTime()
  );
}

function sortLedgerEntries(rows: YbcLedgerEntryRecord[]): YbcLedgerEntryRecord[] {
  return [...rows].sort((a, b) => {
    const dt =
      new Date(a.entryDate || a.createdAt || 0).getTime() -
      new Date(b.entryDate || b.createdAt || 0).getTime();
    if (dt !== 0) return dt;
    return new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime();
  });
}

export class AccountsRepo {
  public static subscribeReturns(
    onData: (rows: VehicleReturnRecord[]) => void,
    onError?: (err: Error) => void
  ): Unsubscribe {
    return FirestoreHelper.subscribe<VehicleReturnRecord>(
      COLLECTIONS.VEHICLE_RETURNS,
      undefined,
      (rows) => onData(sortReturns(rows)),
      onError
    );
  }

  public static subscribeLedgerEntries(
    onData: (rows: YbcLedgerEntryRecord[]) => void,
    onError?: (err: Error) => void
  ): Unsubscribe {
    return FirestoreHelper.subscribe<YbcLedgerEntryRecord>(
      COLLECTIONS.YBC_LEDGER,
      undefined,
      (rows) => onData(sortLedgerEntries(rows)),
      onError
    );
  }

  public static async recordVehicleReturn(params: {
    input: RecordVehicleReturnInput;
    pricingModels: PricingModelRecord[];
    existingReturns: VehicleReturnRecord[];
    existingLedgerEntries: YbcLedgerEntryRecord[];
    createdBy: string;
  }): Promise<AccountsOpResult<VehicleReturnRecord>> {
    const { input, pricingModels, existingReturns, existingLedgerEntries, createdBy } = params;
    if (input.vehicleIds.length === 0) {
      return {
        synced: false,
        databaseId: FIREBASE_DATABASE_ID,
        writtenOps: 0,
        error: "Select at least one vehicle to return.",
      };
    }

    try {
      const docIds = input.vehicleIds.map(safeAccountDocId);
      const freshVehicles = await FirestoreHelper.getByIds<VehicleRecord>(
        COLLECTIONS.VEHICLES,
        docIds
      );
      if (freshVehicles.length !== docIds.length) {
        return {
          synced: false,
          databaseId: FIREBASE_DATABASE_ID,
          writtenOps: 0,
          error: "One or more selected vehicles were not found in Firestore.",
        };
      }

      const isDealerReturn = input.sourceType !== "BRANCH";
      let freshDealer: SubDealerRecord | null = null;

      if (isDealerReturn) {
        if (!input.fromSubDealerId) {
          return {
            synced: false,
            databaseId: FIREBASE_DATABASE_ID,
            writtenOps: 0,
            error: "Select the returning YBC / External Sub-Dealer.",
          };
        }
        freshDealer = await FirestoreHelper.getById<SubDealerRecord>(
          COLLECTIONS.SUB_DEALERS,
          safeAccountDocId(input.fromSubDealerId)
        );
        if (!freshDealer) {
          return {
            synced: false,
            databaseId: FIREBASE_DATABASE_ID,
            writtenOps: 0,
            error: "Returning sub-dealer not found in subDealers registry.",
          };
        }

        const invalid = freshVehicles.filter(
          (v) => v.status !== "WITH_DEALER" || v.currentSubDealerId !== freshDealer!.subDealerId
        );
        if (invalid.length > 0) {
          return {
            synced: false,
            databaseId: FIREBASE_DATABASE_ID,
            writtenOps: 0,
            error: `Vehicle ${invalid[0].chassisNumber} is no longer held by ${freshDealer.dealerName}.`,
          };
        }
      } else {
        const invalid = freshVehicles.filter(
          (v) => v.status !== "AVAILABLE" || (input.fromBranchId && v.branchId !== input.fromBranchId)
        );
        if (invalid.length > 0) {
          return {
            synced: false,
            databaseId: FIREBASE_DATABASE_ID,
            writtenOps: 0,
            error: `Vehicle ${invalid[0].chassisNumber} is not AVAILABLE at the selected branch.`,
          };
        }
      }

      const { record, ops } = buildReturnRecordAndBatchOps({
        input,
        vehicles: freshVehicles,
        pricingModels,
        subDealer: freshDealer,
        existingReturns,
        existingLedgerEntries,
        createdBy,
      });

      await FirestoreHelper.commitBatch(ops);
      return {
        synced: true,
        databaseId: FIREBASE_DATABASE_ID,
        writtenOps: ops.length,
        data: record,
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

  public static async postLedgerEntry(params: {
    input: CreateLedgerEntryInput;
    existingEntries: YbcLedgerEntryRecord[];
    createdBy: string;
  }): Promise<AccountsOpResult<YbcLedgerEntryRecord>> {
    const { input, existingEntries, createdBy } = params;
    if (!input.subDealerId) {
      return {
        synced: false,
        databaseId: FIREBASE_DATABASE_ID,
        writtenOps: 0,
        error: "Select a YBC / Sub-Dealer first.",
      };
    }
    if (!Number.isFinite(input.amount) || input.amount <= 0) {
      return {
        synced: false,
        databaseId: FIREBASE_DATABASE_ID,
        writtenOps: 0,
        error: "Enter a valid amount greater than 0.",
      };
    }

    try {
      const freshDealer = await FirestoreHelper.getById<SubDealerRecord>(
        COLLECTIONS.SUB_DEALERS,
        safeAccountDocId(input.subDealerId)
      );
      if (!freshDealer) {
        return {
          synced: false,
          databaseId: FIREBASE_DATABASE_ID,
          writtenOps: 0,
          error: "Sub-dealer account not found in Firestore.",
        };
      }

      const entry = buildLedgerEntryRecord({
        input,
        dealer: freshDealer,
        existingEntries,
        createdBy,
      });
      const ops = buildLedgerPostBatchOps({ entry, dealer: freshDealer });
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

  public static async markRegistrationDone(params: {
    vehicleIds: string[];
    doneDate: string;
    holderLabel: string;
    scopeId: string;
    createdBy: string;
  }): Promise<AccountsOpResult> {
    if (params.vehicleIds.length === 0) {
      return {
        synced: false,
        databaseId: FIREBASE_DATABASE_ID,
        writtenOps: 0,
        error: "Select at least one sold vehicle.",
      };
    }
    try {
      const fresh = await FirestoreHelper.getByIds<VehicleRecord>(
        COLLECTIONS.VEHICLES,
        params.vehicleIds.map(safeAccountDocId)
      );
      const invalid = fresh.find((v) => v.status !== "SOLD" && v.status !== "DELIVERED");
      if (invalid) {
        return {
          synced: false,
          databaseId: FIREBASE_DATABASE_ID,
          writtenOps: 0,
          error: `Vehicle ${invalid.chassisNumber} is not marked as sold yet.`,
        };
      }
      const ops = buildRegistrationDoneBatchOps({
        vehicles: fresh,
        doneDate: params.doneDate,
        scopeId: params.scopeId,
        holderLabel: params.holderLabel,
        createdBy: params.createdBy,
      });
      await FirestoreHelper.commitBatch(ops);
      return { synced: true, databaseId: FIREBASE_DATABASE_ID, writtenOps: ops.length };
    } catch (err: unknown) {
      return {
        synced: false,
        databaseId: FIREBASE_DATABASE_ID,
        writtenOps: 0,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  public static async markDealerVehicleSold(params: {
    vehicleId: string;
    subDealerId: string;
    saleDate: string;
    customerNote?: string;
    createdBy: string;
  }): Promise<AccountsOpResult> {
    try {
      const [veh, dealer] = await Promise.all([
        FirestoreHelper.getById<VehicleRecord>(
          COLLECTIONS.VEHICLES,
          safeAccountDocId(params.vehicleId)
        ),
        FirestoreHelper.getById<SubDealerRecord>(
          COLLECTIONS.SUB_DEALERS,
          safeAccountDocId(params.subDealerId)
        ),
      ]);

      if (!veh || !dealer) {
        return {
          synced: false,
          databaseId: FIREBASE_DATABASE_ID,
          writtenOps: 0,
          error: "Vehicle or Sub-Dealer record not found.",
        };
      }
      if (veh.status !== "WITH_DEALER" || veh.currentSubDealerId !== dealer.subDealerId) {
        return {
          synced: false,
          databaseId: FIREBASE_DATABASE_ID,
          writtenOps: 0,
          error: `Vehicle ${veh.chassisNumber} is no longer in ${dealer.dealerName}'s stock folder.`,
        };
      }

      const ops = buildManualDealerSaleBatchOps({
        vehicle: veh,
        dealer,
        saleDate: params.saleDate,
        customerNote: params.customerNote,
        createdBy: params.createdBy,
      });
      await FirestoreHelper.commitBatch(ops);

      return {
        synced: true,
        databaseId: FIREBASE_DATABASE_ID,
        writtenOps: ops.length,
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

