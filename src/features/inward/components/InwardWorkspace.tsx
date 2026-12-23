"use client";

import React, { useRef } from "react";
import {
  Bike,
  FileSpreadsheet,
  Layers,
  LayoutDashboard,
  UploadCloud,
} from "lucide-react";
import { getInwardReceivingBranches } from "@/core/config";
import { CustomDatePicker } from "@/components/ui/CustomDatePicker";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import { HEADER_TAB_BUTTON, HEADER_TAB_GROUP } from "@/shared/ui/buttonStyles";
import { ExportDropdown } from "@/shared/ui/ExportDropdown";
import { FileUploadZone } from "@/shared/ui/FileUploadZone";
import { ScopedContentLoader } from "@/shared/ui/ScopedContentLoader";
import { DASHBOARD_PAGE_ICONS, PageHeading } from "@/shared/ui/PageHeading";
import { OfficialVoucherPrint } from "@/features/purchase-vouchers";
import { InwardService } from "../inward.service";
import { InwardWorkspaceMode, useInward } from "../useInward";
import { BulkStagingPreview } from "./BulkStagingPreview";
import { InwardCombinedDashboard } from "./InwardCombinedDashboard";
import { SingleInwardForm } from "./SingleInwardForm";
import { SupplierPlantSelect } from "./SupplierPlantSelect";

interface InwardWorkspaceProps {
  selectedBranch: string;
  onRefresh: () => void;
  initialMode?: InwardWorkspaceMode;
}

export const InwardWorkspace: React.FC<InwardWorkspaceProps> = ({
  selectedBranch,
  onRefresh,
  initialMode = "dashboard",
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
    inwardRecords,
    isLoadingRecords,
    session,
    clearSession,
    isProcessing,
    uploadStage,
    uploadProgress,
    activeVoucher,
    setActiveVoucher,
    clearActiveVoucher,
    generatedBatchVouchers,
    handleFileSelected,
    handleDroppedFile,
    completeDroppedFile,
    handleDropError,
    commitBulkImport,
    commitSingleInward,
  } = useInward(selectedBranch, onRefresh, initialMode);
  const workspaceRef = useRef<HTMLDivElement>(null);

  return (
    <div
      ref={workspaceRef}
      className={`relative ${activeVoucher ? "space-y-4" : "space-y-5"}`}
      aria-busy={isLoadingRecords}
    >
      {activeVoucher ? (
        <div
          className={
            isLoadingRecords
              ? "inward-loading-content space-y-4 pointer-events-none select-none"
              : "space-y-4"
          }
        >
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
      ) : (
        <div
          className={
            isLoadingRecords
              ? "inward-loading-content space-y-5 pointer-events-none select-none"
              : "space-y-5"
          }
        >
      <div className="dashboard-page-header mobile-compact-header flex flex-col lg:flex-row items-start lg:items-center justify-between gap-2 sm:gap-3 bg-white px-3 py-2.5 sm:px-5 sm:py-3.5 rounded-xl border border-slate-200 shadow-xs">
        <PageHeading
          icon={DASHBOARD_PAGE_ICONS["inward-upload"]}
          className="w-full lg:w-auto"
          headingClassName="text-[14px] sm:text-xl font-bold leading-snug text-slate-900 tracking-tight truncate"
        >
          <span className="xl:hidden">Vehicle Inward Dashboard</span>
          <span className="hidden xl:inline">Vehicle Inward Dashboard (Bulk &amp; Single-Unit)</span>
        </PageHeading>

        <div data-dashboard-actions className={`${HEADER_TAB_GROUP} mobile-tab-grid-3`}>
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
            <span className="xl:hidden">Dashboard</span>
            <span className="hidden xl:inline">Inward Dashboard</span>
          </button>
          <button
            type="button"
            onClick={() => setMode("bulk")}
            aria-label="Bulk Inward (.xlsx / .csv / .pdf)"
            aria-pressed={mode === "bulk"}
            className={`${HEADER_TAB_BUTTON.base} ${
              mode === "bulk" ? HEADER_TAB_BUTTON.active : HEADER_TAB_BUTTON.inactive
            }`}
          >
            <UploadCloud className="w-3.5 h-3.5 shrink-0" />
            <span className="xl:hidden">Bulk</span>
            <span className="hidden xl:inline">Bulk Inward (.xlsx / .csv / .pdf)</span>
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
            <span className="xl:hidden">Single-Unit</span>
            <span className="hidden xl:inline">Single-Unit Entry</span>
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

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5 items-start">
              <CustomDropdown
                label="Receiving Branch"
                value={branchId}
                searchable={false}
                onChange={setBranchId}
                options={getInwardReceivingBranches().map((b) => ({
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
                  placeholder="Auto-filled from sheet/PDF or enter"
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
          </div>

          <div className="bg-white p-4 sm:p-6 rounded-2xl border border-slate-200 shadow-2xs">
            {!session ? (
              <FileUploadZone
                title="Upload Yamaha Factory Dispatch Sheet / Invoice (.xlsx / .csv / .pdf)"
                subtitle="Supports Excel dispatch sheets, CSV files, and digital Yamaha / Purchase Voucher PDFs"
                accept=".xlsx,.xls,.csv,.txt,.pdf"
                buttonLabel="Upload Excel / CSV / PDF File"
                isLoading={isProcessing}
                uploadStage={uploadStage}
                progress={uploadProgress}
                loadingTitle="Uploading"
                onFileSelected={handleFileSelected}
                onDropUpload={handleDroppedFile}
                onDropComplete={completeDroppedFile}
                onDropError={handleDropError}
                secondaryAction={
                  <ExportDropdown
                    label="Sample Format"
                    excelLabel="Sample Excel (.xlsx)"
                    pdfLabel="Sample PDF (.pdf)"
                    csvLabel="Sample CSV (.csv)"
                    title="Download sample dispatch sheet in Excel, PDF, or CSV"
                    triggerClassName="px-4 py-2.5 text-sm font-semibold rounded-xl"
                    onExportExcel={() => InwardService.downloadSampleDispatchExcel()}
                    onExportPdf={() => void InwardService.downloadSampleDispatchPdf()}
                    onExportCsv={() => InwardService.downloadSampleDispatchCsv()}
                  />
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
      )}
      <ScopedContentLoader
        containerRef={workspaceRef}
        isLoading={isLoadingRecords}
        label="Loading..."
      />
    </div>
  );
};
