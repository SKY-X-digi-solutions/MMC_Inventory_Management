import { Unsubscribe } from "firebase/firestore";
import { COLLECTIONS } from "@/core/db/collections";
import {
  BatchWriteOperation,
  FirestoreHelper,
} from "@/core/db/firestore.helper";
import { SubDealerRecord } from "./ybcRegistry.schema";
import {
  buildDefaultMaruthiYbcDealers,
  safeSubDealerId,
} from "./ybcRegistry.service";

function sortDealers(list: SubDealerRecord[]): SubDealerRecord[] {
  return [...list].sort((a, b) =>
    (a.dealerName || "").localeCompare(b.dealerName || "")
  );
}

export class YbcRegistryRepo {
  public static async listSubDealers(
    parentBranchId?: string
  ): Promise<SubDealerRecord[]> {
    const rows = await FirestoreHelper.list<SubDealerRecord>(
      COLLECTIONS.SUB_DEALERS,
      parentBranchId
    );
    return sortDealers(rows);
  }

  public static subscribeSubDealers(
    parentBranchId: string | undefined,
    onData: (dealers: SubDealerRecord[]) => void,
    onError?: (err: Error) => void
  ): Unsubscribe {
    return FirestoreHelper.subscribe<SubDealerRecord>(
      COLLECTIONS.SUB_DEALERS,
      parentBranchId,
      (rows) => onData(sortDealers(rows)),
      onError
    );
  }

  public static async saveSubDealer(record: SubDealerRecord): Promise<void> {
    const docId = safeSubDealerId(record.subDealerId || record.id);
    await FirestoreHelper.create(
      COLLECTIONS.SUB_DEALERS,
      docId,
      record as unknown as Record<string, unknown>
    );
  }

  public static async archiveSubDealer(subDealerId: string): Promise<void> {
    const docId = safeSubDealerId(subDealerId);
    await FirestoreHelper.softDelete(COLLECTIONS.SUB_DEALERS, docId);
  }

  /**
   * Seeds missing Maruthi Motors YBC sub-dealers into Firestore `subDealers`
   * without overwriting any existing customized dealer documents.
   */
  public static async seedDefaultDealers(createdBy: string): Promise<number> {
    const existing = await this.listSubDealers();
    const existingIds = new Set(existing.map((d) => d.subDealerId));
    const defaults = buildDefaultMaruthiYbcDealers(createdBy);
    const toInsert = defaults.filter((d) => !existingIds.has(d.subDealerId));

    if (toInsert.length === 0) return 0;

    const ops: BatchWriteOperation[] = toInsert.map((d) => ({
      collectionName: COLLECTIONS.SUB_DEALERS,
      id: safeSubDealerId(d.subDealerId),
      data: d as unknown as Record<string, unknown>,
    }));

    await FirestoreHelper.commitBatch(ops);
    return toInsert.length;
  }
}

