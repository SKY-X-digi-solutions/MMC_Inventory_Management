"use client";

import React from "react";
import { ArrowLeft, Database, Plus } from "lucide-react";
import { BUTTON_VARIANTS } from "@/shared/ui/buttonStyles";
import { usePurchaseVoucherFilters } from "../usePurchaseVoucherFilters";
import { usePurchaseVouchers } from "../usePurchaseVouchers";
import { OfficialVoucherPrint } from "./OfficialVoucherPrint";
import { PurchaseVouchersDashboard } from "./PurchaseVouchersDashboard";
import { SingleVoucherForm } from "./SingleVoucherForm";

interface PurchaseVouchersWorkspaceProps {
  selectedBranch: string;
  onRefresh: () => void;
}

export const PurchaseVouchersWorkspace: React.FC<PurchaseVouchersWorkspaceProps> = ({
  selectedBranch,
  onRefresh,
}) => {
  const {
    allVouchers,
    databaseId,
    isLoading,
    isSaving,
    dbError,
    selectedVoucher,
    setSelectedVoucher,
    isCreating,
    setIsCreating,
    createSingleVoucher,
  } = usePurchaseVouchers(selectedBranch, onRefresh);

  const filterState = usePurchaseVoucherFilters(allVouchers);

  if (selectedVoucher) {
    return (
      <OfficialVoucherPrint
        voucher={selectedVoucher}
        onBack={() => setSelectedVoucher(null)}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3 bg-white px-4 py-3 sm:px-5 sm:py-3.5 rounded-2xl border border-slate-200 shadow-xs">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-bold leading-tight text-slate-900 tracking-tight">
              Purchase Vouchers Dashboard
            </h1>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
              <Database className="w-3 h-3 text-emerald-600" />
              Live Firestore ({databaseId})
            </span>
          </div>
          <p className="text-xs text-slate-500">
            Analytics, model &amp; tax breakdown, filters, and official vouchers for Bulk &amp; Single Purchase entries
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto shrink-0">
          {isCreating ? (
            <button
              type="button"
              onClick={() => setIsCreating(false)}
              className={`flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium rounded-xl cursor-pointer ${BUTTON_VARIANTS.secondary}`}
            >
              <ArrowLeft className="w-4 h-4 text-slate-600" />
              <span>Back to Dashboard</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setIsCreating(true)}
              className={`flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium rounded-xl cursor-pointer ${BUTTON_VARIANTS.primary}`}
            >
              <Plus className="w-4 h-4" />
              <span>Create Single Purchase Voucher</span>
            </button>
          )}
        </div>
      </div>

      {dbError && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
          Firestore error: {dbError}
        </div>
      )}

      {isCreating ? (
        <SingleVoucherForm
          defaultBranchId={selectedBranch}
          isSaving={isSaving}
          onSubmit={createSingleVoucher}
          onCancel={() => setIsCreating(false)}
        />
      ) : (
        <PurchaseVouchersDashboard
          records={allVouchers}
          isLoading={isLoading}
          filterState={filterState}
          onViewVoucher={setSelectedVoucher}
        />
      )}
    </div>
  );
};
