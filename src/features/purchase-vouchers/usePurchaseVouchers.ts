"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import toast from "react-hot-toast";
import { FIREBASE_DATABASE_ID } from "@/core/db/firebase-client";
import { AuthService } from "@/services/auth.service";
import {
  CreateSingleVoucherInput,
  SprintVoucherRecord,
} from "./purchaseVouchers.schema";
import {
  buildCommittedInwardPayload,
  buildSequentialVoucherNumber,
  buildSingleVoucherUnits,
} from "./purchaseVouchers.service";
import { PurchaseVouchersRepo } from "./purchaseVouchers.repo";
import { consolidateBulkBatchVouchers } from "./purchaseVouchers.grouping";
import { getBranchById } from "@/core/config";

export type VoucherModeFilter = "ALL" | "BULK_DISPATCH" | "SINGLE_ENTRY";

const voucherCache = new Map<string, SprintVoucherRecord[]>();

export function usePurchaseVouchers(
  selectedBranch: string,
  onRefresh: () => void,
  initialCreating = false
) {
  const [vouchers, setVouchers] = useState<SprintVoucherRecord[]>(
    () => voucherCache.get(selectedBranch) ?? []
  );
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [modeFilter, setModeFilter] = useState<VoucherModeFilter>("ALL");
  const [selectedVoucher, setSelectedVoucher] = useState<SprintVoucherRecord | null>(null);
  const [isCreating, setIsCreating] = useState(initialCreating);

  const isMountedRef = useRef(true);
  const loadSeqRef = useRef(0);
  const hideTimerRef = useRef<number | null>(null);

  const clearHideTimer = useCallback(() => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, []);

  const scheduleHideLoading = useCallback(
    (seq: number) => {
      clearHideTimer();
      hideTimerRef.current = window.setTimeout(() => {
        hideTimerRef.current = null;
        if (isMountedRef.current && seq === loadSeqRef.current) {
          setIsLoading(false);
        }
      }, 180);
    },
    [clearHideTimer]
  );

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      loadSeqRef.current += 1;
      clearHideTimer();
    };
  }, [clearHideTimer]);

  useEffect(() => {
    setIsCreating(initialCreating);
  }, [initialCreating]);

  const loadVouchers = useCallback(
    async (options?: { keepCurrentLoading?: boolean }) => {
      const seq = ++loadSeqRef.current;
      clearHideTimer();
      if (!options?.keepCurrentLoading) {
        setIsLoading(true);
      }
      setDbError(null);
      try {
        const list = await PurchaseVouchersRepo.listVouchers(selectedBranch);
        if (!isMountedRef.current || seq !== loadSeqRef.current) return;
        voucherCache.set(selectedBranch, list);
        setVouchers(list);
      } catch (err: unknown) {
        if (!isMountedRef.current || seq !== loadSeqRef.current) return;
        setDbError(err instanceof Error ? err.message : "Failed to load vouchers");
      } finally {
        if (isMountedRef.current && seq === loadSeqRef.current) {
          scheduleHideLoading(seq);
        }
      }
    },
    [selectedBranch, clearHideTimer, scheduleHideLoading]
  );

  useEffect(() => {
    const seq = ++loadSeqRef.current;
    let initialSettled = false;
    clearHideTimer();
    setIsLoading(true);
    setDbError(null);

    const unsubscribe = PurchaseVouchersRepo.subscribeVouchers(
      selectedBranch,
      (list) => {
        if (!isMountedRef.current || seq !== loadSeqRef.current) return;
        voucherCache.set(selectedBranch, list);
        setVouchers(list);
        if (!initialSettled) {
          initialSettled = true;
          scheduleHideLoading(seq);
        }
      },
      (err) => {
        if (!isMountedRef.current || seq !== loadSeqRef.current) return;
        initialSettled = true;
        setDbError(err.message || "Live vouchers sync failed");
        void loadVouchers({ keepCurrentLoading: true });
      }
    );

    return () => {
      loadSeqRef.current += 1;
      clearHideTimer();
      unsubscribe();
    };
  }, [selectedBranch, loadVouchers, clearHideTimer, scheduleHideLoading]);

  const consolidatedVouchers = useMemo(
    () => consolidateBulkBatchVouchers(vouchers),
    [vouchers]
  );

  const stats = useMemo(() => {
    const bulkCount = consolidatedVouchers.filter(
      (v) => v.entryMode === "BULK_DISPATCH"
    ).length;
    const singleCount = consolidatedVouchers.filter(
      (v) => v.entryMode === "SINGLE_ENTRY"
    ).length;
    const totalUnits = consolidatedVouchers.reduce(
      (s, v) => s + (v.totalQuantity || 0),
      0
    );
    const totalValue = consolidatedVouchers.reduce(
      (s, v) => s + (v.grandTotal || 0),
      0
    );
    return {
      totalCount: consolidatedVouchers.length,
      bulkCount,
      singleCount,
      totalUnits,
      totalValue,
    };
  }, [consolidatedVouchers]);

  const filteredVouchers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return consolidatedVouchers.filter((v) => {
      if (modeFilter !== "ALL" && v.entryMode !== modeFilter) return false;
      if (!q) return true;
      return (
        v.voucherNumber.toLowerCase().includes(q) ||
        v.supplierInvoiceNo.toLowerCase().includes(q) ||
        v.supplierName.toLowerCase().includes(q) ||
        v.branchName.toLowerCase().includes(q) ||
        Boolean(
          v.childVouchers?.some(
            (cv) =>
              cv.voucherNumber.toLowerCase().includes(q) ||
              cv.supplierInvoiceNo.toLowerCase().includes(q) ||
              cv.supplierName.toLowerCase().includes(q)
          )
        )
      );
    });
  }, [consolidatedVouchers, searchTerm, modeFilter]);

  const createSingleVoucher = async (input: CreateSingleVoucherInput): Promise<boolean> => {
    if (isSaving) return false;
    setIsSaving(true);
    try {
      const { chassisSet, engineSet } = await PurchaseVouchersRepo.getExistingIdentifiers();
      const fileChassis = new Set<string>();
      const fileEngines = new Set<string>();

      for (const u of input.units) {
        const ch = u.chassisNumber.toUpperCase().trim();
        const eng = u.engineNumber.toUpperCase().trim();
        if (!ch || !eng) {
          toast.error("Both Chassis No. and Engine No. are required for every unit.");
          return false;
        }
        if (chassisSet.has(ch) || fileChassis.has(ch)) {
          toast.error(`Duplicate Chassis No. detected: ${ch}`);
          return false;
        }
        if (engineSet.has(eng) || fileEngines.has(eng)) {
          toast.error(`Duplicate Engine No. detected: ${eng}`);
          return false;
        }
        fileChassis.add(ch);
        fileEngines.add(eng);
      }

      const currentUser = AuthService.getCurrentUser();
      const normalizedUnits = buildSingleVoucherUnits(input);
      const branch = getBranchById(input.branchId);
      const cleanVoucherNo =
        input.voucherNumber.trim() ||
        buildSequentialVoucherNumber(branch.branchCode, input.invoiceDate, vouchers);

      const bundle = buildCommittedInwardPayload({
        units: normalizedUnits,
        branchId: input.branchId,
        plantId: input.plantId,
        entryMode: "SINGLE_ENTRY",
        voucherNumber: cleanVoucherNo,
        supplierInvoiceNo: input.supplierInvoiceNo,
        invoiceDate: input.invoiceDate,
        invoiceDocumentUrl: input.invoiceDocumentUrl,
        createdBy: currentUser?.name || "Inventory Staff",
      });

      const res = await PurchaseVouchersRepo.commitInwardBundle(bundle);
      if (!res.synced) {
        toast.error(
          `Firestore (${res.databaseId}) posting failed: ${res.error || "Check browser console"}`
        );
        return false;
      }
      setSelectedVoucher(bundle.voucher);
      setIsCreating(false);
      onRefresh();
      toast.success(
        `Voucher ${res.voucherNumber} & ${res.postedVehicles} AVAILABLE unit(s) posted to ${res.branchName} (Firestore ${res.databaseId}).`
      );
      return true;
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to save Purchase Voucher");
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  return {
    allVouchers: consolidatedVouchers,
    vouchers: filteredVouchers,
    databaseId: FIREBASE_DATABASE_ID,
    stats,
    isLoading,
    isSaving,
    dbError,
    searchTerm,
    setSearchTerm,
    modeFilter,
    setModeFilter,
    selectedVoucher,
    setSelectedVoucher,
    isCreating,
    setIsCreating,
    createSingleVoucher,
    reloadVouchers: loadVouchers,
  };
}


