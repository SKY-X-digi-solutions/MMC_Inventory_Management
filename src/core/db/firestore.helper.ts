import {
  collection,
  doc,
  documentId,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  QueryConstraint,
  Unsubscribe,
} from "firebase/firestore";
import { db } from "./firebase-client";

export interface CanonicalRecord {
  id: string;
  scopeId: string;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  isActive: boolean;
}

export interface BatchWriteOperation {
  collectionName: string;
  id: string;
  data: Record<string, unknown>;
}

/**
 * Shared Firestore helper enforcing canonical record metadata and safe scope isolation.
 */
export class FirestoreHelper {
  private static sanitizeValue(value: unknown): unknown {
    if (Array.isArray(value)) {
      return value
        .filter((item) => item !== undefined)
        .map((item) => this.sanitizeValue(item));
    }
    if (value !== null && typeof value === "object" && !(value instanceof Date)) {
      return this.stripUndefined(value as Record<string, unknown>);
    }
    return value;
  }

  private static stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
    const clean: Record<string, unknown> = {};
    Object.entries(obj).forEach(([k, v]) => {
      if (v !== undefined) clean[k] = this.sanitizeValue(v);
    });
    return clean;
  }

  public static buildMeta(scopeId: string, createdBy: string, id?: string): CanonicalRecord {
    const now = new Date().toISOString();
    return {
      id: id || `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      scopeId,
      createdAt: now,
      updatedAt: now,
      createdBy: createdBy || "system",
      isActive: true,
    };
  }

  public static async getById<T>(collectionName: string, id: string): Promise<T | null> {
    const snap = await getDoc(doc(db, collectionName, id));
    if (!snap.exists()) return null;
    return snap.data() as T;
  }

  /**
   * Targeted batch document lookup using `documentId() in [...]` (chunks of 30)
   * to avoid costly full-collection scans on Firebase free-tier / Blaze quotas.
   */
  public static async getByIds<T>(collectionName: string, ids: string[]): Promise<T[]> {
    const unique = Array.from(new Set(ids.map((id) => id.trim()).filter(Boolean)));
    if (unique.length === 0) return [];

    const colRef = collection(db, collectionName);
    const results: T[] = [];
    const CHUNK = 30;

    for (let i = 0; i < unique.length; i += CHUNK) {
      const slice = unique.slice(i, i + CHUNK);
      const snap = await getDocs(query(colRef, where(documentId(), "in", slice)));
      snap.docs.forEach((d) => {
        const data = d.data() as T & { isActive?: boolean };
        if (data.isActive !== false) {
          results.push(data);
        }
      });
    }
    return results;
  }

  public static async list<T>(
    collectionName: string,
    scopeId?: string,
    extraConstraints: QueryConstraint[] = []
  ): Promise<T[]> {
    const colRef = collection(db, collectionName);
    const constraints: QueryConstraint[] = [where("isActive", "==", true), ...extraConstraints];
    if (scopeId && scopeId !== "ALL") {
      constraints.unshift(where("scopeId", "==", scopeId));
    }
    const snap = await getDocs(query(colRef, ...constraints));
    return snap.docs.map((d) => d.data() as T);
  }

  public static subscribe<T>(
    collectionName: string,
    scopeId: string | undefined,
    onData: (rows: T[]) => void,
    onError?: (err: Error) => void
  ): Unsubscribe {
    const colRef = collection(db, collectionName);
    const constraints: QueryConstraint[] = [where("isActive", "==", true)];
    if (scopeId && scopeId !== "ALL") {
      constraints.unshift(where("scopeId", "==", scopeId));
    }
    return onSnapshot(
      query(colRef, ...constraints),
      (snap) => {
        onData(snap.docs.map((d) => d.data() as T));
      },
      (err) => {
        console.error(`[Firestore] subscribe(${collectionName}) failed:`, err);
        onError?.(err);
      }
    );
  }

  public static async create<T extends Record<string, unknown>>(
    collectionName: string,
    id: string,
    payload: T
  ): Promise<void> {
    const now = new Date().toISOString();
    const docData = this.stripUndefined({
      ...payload,
      id,
      isActive: payload.isActive ?? true,
      createdAt: payload.createdAt ?? now,
      updatedAt: now,
    });
    await setDoc(doc(db, collectionName, id), docData);
  }

  public static async update(
    collectionName: string,
    id: string,
    changes: Record<string, unknown>
  ): Promise<void> {
    await updateDoc(
      doc(db, collectionName, id),
      this.stripUndefined({ ...changes, updatedAt: new Date().toISOString() })
    );
  }

  public static async softDelete(collectionName: string, id: string): Promise<void> {
    await this.update(collectionName, id, { isActive: false });
  }

  public static async commitBatch(operations: BatchWriteOperation[]): Promise<void> {
    const CHUNK = 400;
    for (let i = 0; i < operations.length; i += CHUNK) {
      const batch = writeBatch(db);
      for (const op of operations.slice(i, i + CHUNK)) {
        batch.set(doc(db, op.collectionName, op.id), this.stripUndefined(op.data), { merge: true });
      }
      await batch.commit();
    }
  }
}

