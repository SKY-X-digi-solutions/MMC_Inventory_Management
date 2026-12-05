"use client";

import React from "react";
import {
  Bike,
  FileSpreadsheet,
  Layers,
  LayoutDashboard,
  Sparkles,
  UploadCloud,
} from "lucide-react";
import { DEALERSHIP_BRANCHES } from "@/core/config";
import { CustomDatePicker } from "@/components/ui/CustomDatePicker";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import { BUTTON_VARIANTS, HEADER_TAB_BUTTON, HEADER_TAB_GROUP } from "@/shared/ui/buttonStyles";
import { FileUploadZone } from "@/shared/ui/FileUploadZone";
import { OfficialVoucherPrint } from "@/features/purchase-vouchers";
import { useInward } from "../useInward";
import { BulkStagingPreview } from "./BulkStagingPreview";
import { InwardCombinedDashboard } from "./InwardCombinedDashboard";
import { SingleInwardForm } from "./SingleInwardForm";
import { SupplierPlantSelect } from "./SupplierPlantSelect";

interface InwardWorkspaceProps {
  selectedBranch: string;
  onRefresh: () => void;
}

export const InwardWorkspace: React.FC<InwardWorkspaceProps> = ({
  selectedBranch,
  onRefresh,
}) => {
  const {
    mode,
    setMode,
    branchId,
    setBranchId,
    plantId,
    setPlantId,
    plantAutoDetected,
    invoiceNo,
    setInvoiceNo,
    invoiceDate,
    setInvoiceDate,
    invoiceDocumentUrl,
    setInvoiceDocumentUrl,
    inwardRecords,
    isLoadingRecords,
    session,
    clearSession,
    isProcessing,
    activeVoucher,
    setActiveVoucher,
    clearActiveVoucher,
    generatedBatchVouchers,
    handleFileSelected,
    handleLoadSample,
    commitBulkImport,
    commitSingleInward,
  } = useInward(selectedBranch, onRefresh);

  if (activeVoucher) {
    return (
      <div className="space-y-4">
        {generatedBatchVouchers.length > 1 && (
          <div className="bg-blue-50 border border-blue-200 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-blue-900">
              Auto-Generated {generatedBatchVouchers.length} Purchase Vouchers from Bulk Upload:
            </span>
            <div className="flex flex-wrap gap-1.5">
              {generatedBatchVouchers.map((gv) => (
                <button
                  key={gv.purchaseId}
                  type="button"
                  onClick={() => setActiveVoucher(gv)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                    gv.purchaseId === activeVoucher.purchaseId
                      ? "bg-blue-600 text-white"
                      : "bg-white text-blue-800 border border-blue-200 hover:bg-blue-100"
                  }`}
                >
                  {gv.voucherNumber} ({gv.supplierInvoiceNo})
                </button>
              ))}
            </div>
          </div>
        )}
        <OfficialVoucherPrint voucher={activeVoucher} onBack={clearActiveVoucher} />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col xl:flex-row items-start xl:items-center justify-between gap-2.5 sm:gap-3 bg-white px-3.5 py-2.5 sm:px-5 sm:py-3.5 rounded-xl border border-slate-200 shadow-xs">
        <h1 className="text-[15px] sm:text-xl font-bold leading-snug text-slate-900 tracking-tight min-w-0 w-full xl:w-auto truncate">
          <span className="sm:hidden">Vehicle Inward Dashboard</span>
          <span className="hidden sm:inline">Vehicle Inward Dashboard (Bulk &amp; Single-Unit)</span>
        </h1>

        <div className={HEADER_TAB_GROUP}>
          <button
            type="button"
            onClick={() => setMode("dashboard")}
            aria-label="Inward Dashboard"
            aria-pressed={mode === "dashboard"}
            className={`${HEADER_TAB_BUTTON.base} ${
              mode === "dashboard" ? HEADER_TAB_BUTTON.active : HEADER_TAB_BUTTON.inactive
            }`}
          >
            <LayoutDashboard className="w-3.5 h-3.5 shrink-0" />
            <span className="sm:hidden">Dashboard</span>
            <span className="hidden sm:inline">Inward Dashboard</span>
          </button>
          <button
            type="button"
            onClick={() => setMode("bulk")}
            aria-label="Bulk Inward (.xlsx / .csv)"
            aria-pressed={mode === "bulk"}
            className={`${HEADER_TAB_BUTTON.base} ${
              mode === "bulk" ? HEADER_TAB_BUTTON.active : HEADER_TAB_BUTTON.inactive
            }`}
          >
            <UploadCloud className="w-3.5 h-3.5 shrink-0" />
            <span className="sm:hidden">Bulk</span>
            <span className="hidden sm:inline">Bulk Inward (.xlsx / .csv)</span>
          </button>
          <button
            type="button"
            onClick={() => setMode("single")}
            aria-label="Single-Unit Entry"
            aria-pressed={mode === "single"}
            className={`${HEADER_TAB_BUTTON.base} ${
              mode === "single" ? HEADER_TAB_BUTTON.active : HEADER_TAB_BUTTON.inactive
            }`}
          >
            <Bike className="w-3.5 h-3.5 shrink-0" />
            <span className="sm:hidden">Single-Unit</span>
            <span className="hidden sm:inline">Single-Unit Entry</span>
          </button>
        </div>
      </div>

      {mode === "dashboard" ? (
        <InwardCombinedDashboard
          records={inwardRecords}
          isLoading={isLoadingRecords}
          onViewVoucher={(v) => setActiveVoucher(v)}
        />
      ) : mode === "bulk" ? (
        <>
          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-3.5">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-100 text-sm font-semibold text-slate-800">
              <Layers className="w-4 h-4 text-blue-600" />
              <span>Receiving Branch &amp; Invoice Configuration</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 items-start">
              <CustomDropdown
                label="Receiving Branch"
                value={branchId}
                searchable={false}
                onChange={setBranchId}
                options={DEALERSHIP_BRANCHES.map((b) => ({
                  value: b.branchId,
                  label: `${b.branchName} (${b.branchCode})`,
                }))}
              />
              <SupplierPlantSelect value={plantId} onChange={setPlantId} autoDetected={plantAutoDetected} />
              <div>
                <label className="text-sm font-semibold text-slate-700 block mb-1">Yamaha Invoice No</label>
                <input
                  type="text"
                  value={invoiceNo}
                  onChange={(e) => setInvoiceNo(e.target.value)}
                  placeholder="Auto-filled from sheet or enter"
                  className="w-full h-10 px-3 bg-white border border-slate-300 hover:border-slate-400 rounded-xl text-sm tabular-nums font-medium text-slate-800 placeholder:font-normal placeholder:text-slate-400 shadow-2xs transition-all focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>
              <CustomDatePicker
                id="bulk-invoice-date"
                label="Invoice Date"
                value={invoiceDate}
                onChange={setInvoiceDate}
              />
            </div>

            <div>
              <label className="text-sm font-semibold text-slate-700 block mb-1">
                Invoice PDF / Document Reference URL
              </label>
              <input
                type="text"
                value={invoiceDocumentUrl}
                onChange={(e) => setInvoiceDocumentUrl(e.target.value)}
                placeholder="Optional PDF or document link (saved onto Purchase Voucher for MMC Insurance PDF)"
                className="w-full h-10 px-3 bg-white border border-slate-300 hover:border-slate-400 rounded-xl text-sm font-medium text-slate-800 placeholder:font-normal placeholder:text-slate-400 shadow-2xs transition-all focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              />
            </div>
          </div>

          <div className="bg-white p-4 sm:p-6 rounded-2xl border border-slate-200 shadow-2xs">
            {!session ? (
              <FileUploadZone
                title="Upload Yamaha Factory Dispatch Sheet (PUR INVOICE .xlsx / .csv)"
                onFileSelected={handleFileSelected}
                secondaryAction={
                  <button
                    type="button"
                    onClick={handleLoadSample}
                    disabled={isProcessing}
                    className={`flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-xl ${BUTTON_VARIANTS.secondary}`}
                  >
                    <Sparkles className="w-4 h-4 text-blue-600" />
                    <span>Load Sample PUR INVOICE Format</span>
                  </button>
                }
              />
            ) : (
              <BulkStagingPreview
                session={session}
                branchId={branchId}
                isProcessing={isProcessing}
                onClear={clearSession}
                onCommit={commitBulkImport}
              />
            )}
          </div>
        </>
      ) : (
        <div className="bg-white p-4 sm:p-6 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
          <div className="flex items-center gap-2 text-base sm:text-lg font-semibold text-slate-900 pb-2 border-b border-slate-100">
            <FileSpreadsheet className="w-4 h-4 text-blue-600" />
            <span>Single-Unit Purchase &amp; Receiving Entry</span>
          </div>
          <SingleInwardForm
            branchId={branchId}
            onBranchChange={setBranchId}
            plantId={plantId}
            onPlantChange={setPlantId}
            isProcessing={isProcessing}
            onSubmit={commitSingleInward}
          />
        </div>
      )}
    </div>
  );
};
