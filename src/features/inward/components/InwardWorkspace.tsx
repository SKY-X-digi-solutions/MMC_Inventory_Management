"use client";

import React from "react";
import { FileSpreadsheet, Layers, Sparkles, UploadCloud, Bike } from "lucide-react";
import { DEALERSHIP_BRANCHES } from "@/core/config";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import { FileUploadZone } from "@/shared/ui/FileUploadZone";
import { OfficialVoucherPrint } from "@/features/purchase-vouchers";
import { useInward } from "../useInward";
import { BulkStagingPreview } from "./BulkStagingPreview";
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
    session,
    clearSession,
    isProcessing,
    activeVoucher,
    clearActiveVoucher,
    handleFileSelected,
    handleLoadSample,
    commitBulkImport,
    commitSingleInward,
  } = useInward(selectedBranch, onRefresh);

  if (activeVoucher) {
    return <OfficialVoucherPrint voucher={activeVoucher} onBack={clearActiveVoucher} />;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-white px-5 py-4 rounded-xl border border-slate-200 shadow-xs">
        <div>
          <h1 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
            Vehicle Inward &amp; Purchase Entry
          </h1>
          <p className="text-xs text-slate-500">
            Bulk Yamaha Invoice Upload (`.xlsx`/`.csv`) &amp; Single-Unit Receiving with Duplicate VIN/Engine Protection
          </p>
        </div>

        <div className="inline-flex p-1 bg-slate-100 rounded-xl border border-slate-200">
          <button
            type="button"
            onClick={() => setMode("bulk")}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all ${
              mode === "bulk" ? "bg-white text-blue-700 shadow-2xs" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <UploadCloud className="w-3.5 h-3.5" />
            <span>Bulk Inward (.xlsx / .csv)</span>
          </button>
          <button
            type="button"
            onClick={() => setMode("single")}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all ${
              mode === "single" ? "bg-white text-blue-700 shadow-2xs" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Bike className="w-3.5 h-3.5" />
            <span>Single-Unit Entry</span>
          </button>
        </div>
      </div>

      {mode === "bulk" ? (
        <>
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-3.5">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-100 text-xs font-bold text-slate-800">
              <Layers className="w-4 h-4 text-blue-600" />
              <span>Receiving Branch &amp; Invoice Configuration</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 items-start">
              <CustomDropdown
                label="Receiving Branch"
                value={branchId}
                onChange={setBranchId}
                options={DEALERSHIP_BRANCHES.map((b) => ({ value: b.branchId, label: `${b.branchName} (${b.branchCode})` }))}
              />
              <SupplierPlantSelect value={plantId} onChange={setPlantId} autoDetected={plantAutoDetected} />
              <div>
                <label className="text-[11px] font-bold text-slate-700 block mb-1">Yamaha Invoice No</label>
                <input
                  type="text"
                  value={invoiceNo}
                  onChange={(e) => setInvoiceNo(e.target.value)}
                  placeholder="Auto-filled from sheet or enter"
                  className="w-full h-9.5 px-3 bg-white border border-slate-300 rounded-xl text-xs font-mono font-bold text-blue-900"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-700 block mb-1">Invoice Date</label>
                <input
                  type="date"
                  value={invoiceDate}
                  onChange={(e) => setInvoiceDate(e.target.value)}
                  className="w-full h-9.5 px-3 bg-white border border-slate-300 rounded-xl text-xs font-semibold"
                />
              </div>
            </div>

            <input
              type="text"
              value={invoiceDocumentUrl}
              onChange={(e) => setInvoiceDocumentUrl(e.target.value)}
              placeholder="Invoice PDF / Document Reference URL (saved onto Purchase Voucher for MMC Insurance PDF)"
              className="w-full h-9 px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs"
            />
          </div>

          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs">
            {!session ? (
              <FileUploadZone
                title="Upload Yamaha Factory Dispatch Sheet (PUR INVOICE .xlsx / .csv)"
                subtitle="Automatically parses Model Code, Spec Code, Color Code, Chassis No., Engine No, Gross, 18% GST, CESS, Net Amount & dispatch plant (Surajpur / Chennai)."
                onFileSelected={handleFileSelected}
                secondaryAction={
                  <button
                    type="button"
                    onClick={handleLoadSample}
                    disabled={isProcessing}
                    className="flex items-center gap-2 px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl border border-slate-300 cursor-pointer"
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
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-800 pb-2 border-b border-slate-100">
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

