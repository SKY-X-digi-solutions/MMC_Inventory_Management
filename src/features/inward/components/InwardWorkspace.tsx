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
import { BUTTON_VARIANTS } from "@/shared/ui/buttonStyles";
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
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3 bg-white px-4 py-3 sm:px-5 sm:py-3.5 rounded-xl border border-slate-200 shadow-xs">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold leading-tight text-slate-900 tracking-tight min-w-0">
            Vehicle Inward Dashboard (Bulk &amp; Single-Unit)
          </h1>
          <p className="text-xs text-slate-500">
            Unified register &amp; analytics for Bulk Yamaha Invoices (.xlsx/.csv) and Single-Unit Receiving
          </p>
        </div>

        <div className="inline-flex max-w-full overflow-x-auto no-scrollbar p-1 bg-slate-100 rounded-xl border border-slate-200 gap-1 shrink-0 [&>button]:whitespace-nowrap [&>button]:shrink-0">
          <button
            type="button"
            onClick={() => setMode("dashboard")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap cursor-pointer transition-all ${
              mode === "dashboard"
                ? "bg-white text-blue-700 font-semibold shadow-2xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <LayoutDashboard className="w-3.5 h-3.5 shrink-0" />
            <span>Inward Dashboard</span>
          </button>
          <button
            type="button"
            onClick={() => setMode("bulk")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap cursor-pointer transition-all ${
              mode === "bulk"
                ? "bg-white text-blue-700 font-semibold shadow-2xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <UploadCloud className="w-3.5 h-3.5 shrink-0" />
            <span>Bulk Inward (.xlsx / .csv)</span>
          </button>
          <button
            type="button"
            onClick={() => setMode("single")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap cursor-pointer transition-all ${
              mode === "single"
                ? "bg-white text-blue-700 font-semibold shadow-2xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Bike className="w-3.5 h-3.5 shrink-0" />
            <span>Single-Unit Entry</span>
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
                  className="w-full h-10 px-3 bg-white border border-slate-300 rounded-xl text-sm tabular-nums font-medium text-blue-900"
                />
              </div>
              <CustomDatePicker
                id="bulk-invoice-date"
                label="Invoice Date"
                value={invoiceDate}
                onChange={setInvoiceDate}
              />
            </div>

            <input
              type="text"
              value={invoiceDocumentUrl}
              onChange={(e) => setInvoiceDocumentUrl(e.target.value)}
              placeholder="Invoice PDF / Document Reference URL (saved onto Purchase Voucher for MMC Insurance PDF)"
              className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-xl text-sm"
            />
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
