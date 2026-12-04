"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import toast from "react-hot-toast";
import { AuthService } from "@/services/auth.service";
import {
  CreateSingleVoucherInput,
  SprintVoucherRecord,
} from "./purchaseVouchers.schema";
import {
  buildCommittedInwardPayload,
  buildSingleVoucherUnits,
} from "./purchaseVouchers.service";
import { PurchaseVouchersRepo } from "./purchaseVouchers.repo";

export function usePurchaseVouchers(selectedBranch: string, onRefresh: () => void) {
  const [vouchers, setVouchers] = useState<SprintVoucherRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedVoucher, setSelectedVoucher] = useState<SprintVoucherRecord | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  const loadVouchers = useCallback(async () => {
    setIsLoading(true);
    try {
      const list = await PurchaseVouchersRepo.listVouchers(selectedBranch);
      setVouchers(list);
    } finally {
      setIsLoading(false);
    }
  }, [selectedBranch]);

  useEffect(() => {
    loadVouchers();
  }, [loadVouchers]);

  const filteredVouchers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return vouchers;
    return vouchers.filter(
      (v) =>
        v.voucherNumber.toLowerCase().includes(q) ||
        v.supplierInvoiceNo.toLowerCase().includes(q) ||
        v.supplierName.toLowerCase().includes(q) ||
        v.branchName.toLowerCase().includes(q)
    );
  }, [vouchers, searchTerm]);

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
      const bundle = buildCommittedInwardPayload({
        units: normalizedUnits,
        branchId: input.branchId,
        plantId: input.plantId,
        entryMode: "SINGLE_ENTRY",
        voucherNumber: input.voucherNumber,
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
      await loadVouchers();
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
    vouchers: filteredVouchers,
    totalCount: vouchers.length,
    isLoading,
    isSaving,
    searchTerm,
    setSearchTerm,
    selectedVoucher,
    setSelectedVoucher,
    isCreating,
    setIsCreating,
    createSingleVoucher,
  };
}

