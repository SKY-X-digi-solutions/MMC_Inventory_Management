"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { DEALERSHIP_BRANCHES, getBranchById, getSupplierPlantById } from "@/core/config";
import { COLLECTIONS } from "@/core/db/collections";
import { FirestoreHelper } from "@/core/db/firestore.helper";
import { roundInr } from "@/shared/utils/currency";
import { AuthService } from "@/services/auth.service";
import {
  buildCommittedInwardPayload,
  buildSequentialVoucherNumber,
} from "../purchase-vouchers/purchaseVouchers.service";
import { consolidateBulkBatchVouchers } from "../purchase-vouchers/purchaseVouchers.grouping";
import { SprintVoucherRecord } from "../purchase-vouchers/purchaseVouchers.schema";
import { PurchaseVouchersRepo } from "../purchase-vouchers/purchaseVouchers.repo";
import { InwardRepo } from "./inward.repo";
import { InwardStagingSession, SingleInwardInput } from "./inward.schema";
import { InwardService } from "./inward.service";

export type InwardWorkspaceMode = "dashboard" | "bulk" | "single";

const inwardCache = new Map<string, SprintVoucherRecord[]>();

export function useInward(
  selectedBranch: string,
  onRefresh: () => void,
  initialMode: InwardWorkspaceMode = "dashboard"
) {
  const defaultBranch =
    selectedBranch && selectedBranch !== "ALL"
      ? selectedBranch
      : DEALERSHIP_BRANCHES[0].branchId;

  const [mode, setMode] = useState<InwardWorkspaceMode>(initialMode);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);
  const [branchId, setBranchId] = useState(defaultBranch);
  const [plantId, setPlantId] = useState("");
  const [plantAutoDetected, setPlantAutoDetected] = useState(false);
  const [invoiceNo, setInvoiceNo] = useState("");
  const [invoiceDate, setInvoiceDate] = useState(new Date().toISOString().split("T")[0]);
  const [invoiceDocumentUrl, setInvoiceDocumentUrl] = useState("");

  const [rawInwardRecords, setRawInwardRecords] = useState<SprintVoucherRecord[]>(
    () => inwardCache.get(selectedBranch) ?? []
  );
  const inwardRecords = useMemo(
    () => consolidateBulkBatchVouchers(rawInwardRecords),
    [rawInwardRecords]
  );
  const [isLoadingRecords, setIsLoadingRecords] = useState(true);

  const [session, setSession] = useState<InwardStagingSession | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [uploadStage, setUploadStage] = useState<"idle" | "uploading" | "completing" | "uploaded">("idle");
  const [uploadProgress, setUploadProgress] = useState(0);
  const [activeVoucher, setActiveVoucher] = useState<SprintVoucherRecord | null>(null);
  const [generatedBatchVouchers, setGeneratedBatchVouchers] = useState<SprintVoucherRecord[]>([]);
  const pendingDroppedRef = useRef<{ file: File; parsed: InwardStagingSession } | null>(null);
  const isMountedRef = useRef(true);
  const loadSeqRef = useRef(0);
  const hideTimerRef = useRef<number | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      loadSeqRef.current += 1;
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
    };
  }, []);

  const loadInwardRecords = useCallback(
    async (options?: { silent?: boolean }) => {
      const seq = ++loadSeqRef.current;
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
      if (!options?.silent) {
        setIsLoadingRecords(true);
      }
      try {
        const list = await PurchaseVouchersRepo.listVouchers(selectedBranch);
        if (!isMountedRef.current || seq !== loadSeqRef.current) return;
        inwardCache.set(selectedBranch, list);
        setRawInwardRecords(list);
      } finally {
        if (isMountedRef.current && seq === loadSeqRef.current && !options?.silent) {
          hideTimerRef.current = window.setTimeout(() => {
            hideTimerRef.current = null;
            if (isMountedRef.current && seq === loadSeqRef.current) {
              setIsLoadingRecords(false);
            }
          }, 180);
        }
      }
    },
    [selectedBranch]
  );

  useEffect(() => {
    setRawInwardRecords(inwardCache.get(selectedBranch) ?? []);
    void loadInwardRecords();
    return () => {
      loadSeqRef.current += 1;
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
    };
  }, [selectedBranch, loadInwardRecords]);

  const handleFileSelected = async (file: File) => {
    setIsProcessing(true);
    setUploadStage("uploading");
    setUploadProgress(10);
    try {
      // Yield a frame so the functional arrow loader renders before reading the file
      await new Promise((resolve) => setTimeout(resolve, 16));
      const buffer = await file.arrayBuffer();
      setUploadProgress(35);
      await new Promise((resolve) => setTimeout(resolve, 16));

      const sheet = await InwardService.parseDispatchBuffer(buffer, file.name);
      const { chassisList, engineList } = InwardService.extractIdentifierKeysFromSheet(sheet);
      const { chassisSet, engineSet } = await InwardRepo.getExistingIdentifiersForKeys(
        chassisList,
        engineList
      );
      setUploadProgress(65);
      await new Promise((resolve) => setTimeout(resolve, 16));

      const parsed = InwardService.parseSheetToSession(
        sheet,
        file.name,
        invoiceNo,
        invoiceDate,
        chassisSet,
        engineSet
      );
      setUploadProgress(95);

      setUploadStage("uploaded");
      setUploadProgress(100);

      setSession(parsed);
      setActiveVoucher(null);
      if (parsed.detectedInvoiceNo) setInvoiceNo(parsed.detectedInvoiceNo);
      if (parsed.detectedInvoiceDate) setInvoiceDate(parsed.detectedInvoiceDate);
      setPlantId(parsed.detectedPlantId);
      setPlantAutoDetected(Boolean(parsed.detectedPartyName || parsed.detectedPartyCode));

      toast.success(
        `Parsed ${parsed.totalRows} rows from ${file.name} (${parsed.validRows} valid, ${parsed.duplicateRows} duplicates blocked).`
      );
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to parse dispatch file");
    } finally {
      setUploadStage("idle");
      setUploadProgress(0);
      setIsProcessing(false);
    }
  };

  const handleDroppedFile = useCallback(
    async (file: File, report: (percent: number) => void, signal: AbortSignal) => {
      pendingDroppedRef.current = null;
      report(10);
      const buffer = await file.arrayBuffer();
      if (signal.aborted) throw new DOMException("Upload aborted", "AbortError");
      report(35);

      const sheet = await InwardService.parseDispatchBuffer(buffer, file.name);
      if (signal.aborted) throw new DOMException("Upload aborted", "AbortError");
      const { chassisList, engineList } = InwardService.extractIdentifierKeysFromSheet(sheet);
      const { chassisSet, engineSet } = await InwardRepo.getExistingIdentifiersForKeys(
        chassisList,
        engineList
      );
      if (signal.aborted) throw new DOMException("Upload aborted", "AbortError");
      report(70);

      const parsed = InwardService.parseSheetToSession(
        sheet,
        file.name,
        invoiceNo,
        invoiceDate,
        chassisSet,
        engineSet
      );
      if (signal.aborted) throw new DOMException("Upload aborted", "AbortError");
      pendingDroppedRef.current = { file, parsed };
      report(100);
    },
    [invoiceNo, invoiceDate]
  );

  const completeDroppedFile = useCallback((file: File) => {
    const pending = pendingDroppedRef.current;
    if (!pending || pending.file !== file) return;
    pendingDroppedRef.current = null;
    const { parsed } = pending;

    setSession(parsed);
    setActiveVoucher(null);
    if (parsed.detectedInvoiceNo) setInvoiceNo(parsed.detectedInvoiceNo);
    if (parsed.detectedInvoiceDate) setInvoiceDate(parsed.detectedInvoiceDate);
    setPlantId(parsed.detectedPlantId);
    setPlantAutoDetected(Boolean(parsed.detectedPartyName || parsed.detectedPartyCode));

    toast.success(
      `Parsed ${parsed.totalRows} rows from ${file.name} (${parsed.validRows} valid, ${parsed.duplicateRows} duplicates blocked).`
    );
  }, []);

  const handleDropError = useCallback((err: unknown) => {
    pendingDroppedRef.current = null;
    if (err instanceof DOMException && err.name === "AbortError") return;
    toast.error(err instanceof Error ? err.message : "Failed to parse dispatch file");
  }, []);

  const handleLoadSample = async () => {
    setIsProcessing(true);
    try {
      const buffer = InwardService.buildSampleInvoiceCsvBuffer();
      const { chassisList, engineList } = InwardService.extractIdentifierKeys(buffer);
      const { chassisSet, engineSet } = await InwardRepo.getExistingIdentifiersForKeys(
        chassisList,
        engineList
      );
      const parsed = InwardService.parseWorkbook(
        buffer,
        "SAMPLE_PUR_INVOICE_E126012181.csv",
        "E126012181",
        "2026-11-20",
        chassisSet,
        engineSet
      );
      setSession(parsed);
      setActiveVoucher(null);
      setInvoiceNo(parsed.detectedInvoiceNo);
      setInvoiceDate(parsed.detectedInvoiceDate);
      setPlantId(parsed.detectedPlantId);
      setPlantAutoDetected(true);
      toast.success("Loaded sample PUR INVOICE format (BXUD00/010A & BXUC00/010F).");
    } finally {
      setIsProcessing(false);
    }
  };

  const commitBulkImport = async () => {
    if (!session || session.validRows === 0 || isProcessing) return;
    setIsProcessing(true);
    try {
      const currentUser = AuthService.getCurrentUser();
      const byInvoice = InwardService.splitValidUnitsByInvoice(session, invoiceNo, invoiceDate);
      const plant = getSupplierPlantById(plantId);

      const branch = getBranchById(branchId);
      const generated: SprintVoucherRecord[] = [];
      let totalAdded = 0;
      let totalDocs = 0;
      let postedBranchName = "";
      let postedDbId = "tests";

      const invoiceEntries = Array.from(byInvoice.entries());
      const allUnits = invoiceEntries.flatMap(([, list]) => list);
      const uniqueInvoices = invoiceEntries.map(([inv]) => inv).filter(Boolean);
      const primaryInvoiceNo =
        invoiceNo.trim() ||
        (uniqueInvoices.length > 1
          ? `${uniqueInvoices[0]}–${uniqueInvoices[uniqueInvoices.length - 1]}`
          : uniqueInvoices[0] || "YMH-INV");
      const effectiveDate = invoiceDate || allUnits[0]?.invoiceDate;
      const autoVoucherNo = buildSequentialVoucherNumber(
        branch.branchCode,
        effectiveDate,
        rawInwardRecords
      );

      const bundle = buildCommittedInwardPayload({
        units: allUnits,
        branchId,
        plantId,
        entryMode: "BULK_DISPATCH",
        batchId: session.importId,
        voucherNumber: autoVoucherNo,
        supplierInvoiceNo: primaryInvoiceNo,
        invoiceDate: effectiveDate,
        invoiceDocumentUrl: invoiceDocumentUrl.trim() || undefined,
        partyCode: allUnits[0]?.partyCode || plant.defaultPartyCode,
        partyName:
          new Set(allUnits.map((u) => u.partyName).filter(Boolean)).size > 1
            ? `Bulk Batch (${uniqueInvoices.length} Invoices)`
            : allUnits[0]?.partyName || plant.supplierName,
        createdBy: currentUser?.name || "Inventory Staff",
      });

      const res = await InwardRepo.commitInwardBundle(bundle);
      if (!res.synced) {
        toast.error(
          `Firestore (${res.databaseId}) posting failed: ${res.error || "Check browser console"}`
        );
        return;
      }
      generated.push(bundle.voucher);
      totalAdded = res.postedVehicles;
      totalDocs = res.writtenOps;
      postedBranchName = res.branchName;
      postedDbId = res.databaseId;

      setGeneratedBatchVouchers(generated);
      if (generated[0]) setActiveVoucher(generated[0]);
      setSession(null);
      setPlantId("");
      setPlantAutoDetected(false);
      await loadInwardRecords({ silent: true });
      onRefresh();
      toast.success(
        `Auto-generated ${generated.length} Purchase Voucher(s) for ${totalAdded} AVAILABLE bikes in ${postedBranchName} (Firestore ${postedDbId}: ${totalDocs} docs).`
      );
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to commit inward batch");
    } finally {
      setIsProcessing(false);
    }
  };

  const commitSingleInward = async (input: SingleInwardInput): Promise<boolean> => {
    if (isProcessing) return false;
    setIsProcessing(true);
    try {
      const ch = input.chassisNumber.toUpperCase().trim();
      const eng = input.engineNumber.toUpperCase().trim();
      if (!ch || !eng) {
        toast.error("Both Chassis No. and Engine No. are mandatory.");
        return false;
      }

      const { chassisSet, engineSet } = await InwardRepo.getExistingIdentifiersForKeys(
        [ch],
        [eng]
      );
      if (chassisSet.has(ch)) {
        toast.error(`Chassis No. ${ch} already exists in dealership stock!`);
        return false;
      }
      if (engineSet.has(eng)) {
        toast.error(`Engine No. ${eng} already exists in dealership stock!`);
        return false;
      }

      const gross = roundInr(input.grossAmount);
      const gst = roundInr((gross * input.gstPercent) / 100);
      const cess = roundInr(input.cessAmount);
      const net = roundInr(gross + gst + cess);

      const currentUser = AuthService.getCurrentUser();
      const singleBranch = getBranchById(input.branchId);
      const isBuyback = input.purchaseSource === "YBC_BUYBACK";
      let buybackSubDealer: {
        subDealerId: string;
        dealerCode: string;
        dealerName: string;
        currentBalance: number;
      } | null = null;

      if (isBuyback) {
        if (!input.sourceSubDealerId) {
          toast.error("Select the YBC sub-dealer purchased from.");
          return false;
        }
        const safeId = input.sourceSubDealerId.toUpperCase().trim().replace(/[^A-Z0-9_-]/g, "_");
        const dealerDoc = await FirestoreHelper.getById<{
          subDealerId: string;
          dealerCode: string;
          dealerName: string;
          currentBalance?: number;
        }>(COLLECTIONS.SUB_DEALERS, safeId);
        if (!dealerDoc) {
          toast.error("Selected YBC sub-dealer was not found in Firestore.");
          return false;
        }
        buybackSubDealer = {
          subDealerId: dealerDoc.subDealerId,
          dealerCode: dealerDoc.dealerCode,
          dealerName: dealerDoc.dealerName,
          currentBalance: Number(dealerDoc.currentBalance) || 0,
        };
      }

      const autoSingleVoucherNo = buildSequentialVoucherNumber(
        singleBranch.branchCode,
        input.invoiceDate,
        rawInwardRecords
      );
      const bundle = buildCommittedInwardPayload({
        units: [
          {
            chassisNumber: ch,
            engineNumber: eng,
            modelCode: input.modelCode,
            specCode: input.specCode,
            modelName: input.modelName,
            colorCode: input.colorCode,
            colorName: input.colorName,
            grossAmount: gross,
            gstAmount: gst,
            cessAmount: cess,
            netAmount: net,
            keyNumber: input.keyNumber,
            batteryNumber: input.batteryNumber,
            invoiceNo: input.supplierInvoiceNo,
            invoiceDate: input.invoiceDate,
          },
        ],
        branchId: input.branchId,
        plantId: input.plantId,
        entryMode: "SINGLE_ENTRY",
        purchaseSource: isBuyback ? "YBC_BUYBACK" : "OEM",
        buybackSubDealer,
        voucherNumber: autoSingleVoucherNo,
        supplierInvoiceNo: input.supplierInvoiceNo,
        invoiceDate: input.invoiceDate,
        invoiceDocumentUrl: input.invoiceDocumentUrl,
        createdBy: currentUser?.name || "Inventory Staff",
      });

      const res = await InwardRepo.commitInwardBundle(bundle);
      if (!res.synced) {
        toast.error(
          `Firestore (${res.databaseId}) posting failed: ${res.error || "Check browser console"}`
        );
        return false;
      }
      setGeneratedBatchVouchers([bundle.voucher]);
      setActiveVoucher(bundle.voucher);
      await loadInwardRecords({ silent: true });
      onRefresh();
      toast.success(
        isBuyback && buybackSubDealer
          ? `Posted ${ch} as AVAILABLE, created voucher ${res.voucherNumber} & credited ${buybackSubDealer.dealerCode} YBC ledger ([PURCHASED VEHICLE]).`
          : `Posted ${ch} as AVAILABLE, created voucher ${res.voucherNumber} & auto-posted OEM Purchase Ledger entry.`
      );
      return true;
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to save single inward entry");
      return false;
    } finally {
      setIsProcessing(false);
    }
  };

  return {
    mode,
    setMode,
    branchId,
    setBranchId,
    plantId,
    setPlantId: (val: string) => {
      setPlantId(val);
      setPlantAutoDetected(false);
    },
    plantAutoDetected,
    invoiceNo,
    setInvoiceNo,
    invoiceDate,
    setInvoiceDate,
    invoiceDocumentUrl,
    setInvoiceDocumentUrl,
    inwardRecords,
    isLoadingRecords,
    reloadInwardRecords: loadInwardRecords,
    session,
    clearSession: () => {
      setSession(null);
      setPlantId("");
      setPlantAutoDetected(false);
    },
    isProcessing,
    uploadStage,
    uploadProgress,
    activeVoucher,
    generatedBatchVouchers,
    setActiveVoucher,
    clearActiveVoucher: () => {
      setActiveVoucher(null);
      setGeneratedBatchVouchers([]);
    },
    handleFileSelected,
    handleDroppedFile,
    completeDroppedFile,
    handleDropError,
    handleLoadSample,
    commitBulkImport,
    commitSingleInward,
  };
}
