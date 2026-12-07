"use client";

import React from "react";
import { ArrowLeft, Plus } from "lucide-react";
import { BUTTON_VARIANTS } from "@/shared/ui/buttonStyles";
import { usePurchaseVoucherFilters } from "../usePurchaseVoucherFilters";
import { usePurchaseVouchers } from "../usePurchaseVouchers";
import { OfficialVoucherPrint } from "./OfficialVoucherPrint";
import { PurchaseVouchersDashboard } from "./PurchaseVouchersDashboard";
import { SingleVoucherForm } from "./SingleVoucherForm";

interface PurchaseVouchersWorkspaceProps {
  selectedBranch: string;
  onRefresh: () => void;
  initialCreating?: boolean;
}

export const PurchaseVouchersWorkspace: React.FC<PurchaseVouchersWorkspaceProps> = ({
  selectedBranch,
  onRefresh,
  initialCreating = false,
}) => {
  const {
    allVouchers,
    isLoading,
    isSaving,
    dbError,
    selectedVoucher,
    setSelectedVoucher,
    isCreating,
    setIsCreating,
    createSingleVoucher,
  } = usePurchaseVouchers(selectedBranch, onRefresh, initialCreating);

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
      <div className="flex flex-row items-center justify-between gap-2 sm:gap-3 bg-white px-3.5 py-2.5 sm:px-5 sm:py-3.5 rounded-xl border border-slate-200 shadow-xs">
        <div className="min-w-0 flex-1">
          <h1 className="text-[15px] sm:text-xl lg:text-2xl font-bold leading-snug text-slate-900 tracking-tight truncate">
            <span className="sm:hidden">Purchase Vouchers</span>
            <span className="hidden sm:inline">Purchase Vouchers Dashboard</span>
          </h1>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isCreating ? (
            <button
              type="button"
              onClick={() => setIsCreating(false)}
              className={`flex items-center justify-center gap-1.5 sm:gap-2 px-3 py-1.5 sm:px-4 sm:py-2 text-xs sm:text-sm font-medium rounded-xl cursor-pointer whitespace-nowrap ${BUTTON_VARIANTS.secondary}`}
            >
              <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-600 shrink-0" />
              <span className="sm:hidden">Back</span>
              <span className="hidden sm:inline">Back to Dashboard</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setIsCreating(true)}
              aria-label="Create Single Purchase Voucher"
              className={`flex items-center justify-center gap-1.5 sm:gap-2 px-3 py-1.5 sm:px-4 sm:py-2 text-xs sm:text-sm font-medium rounded-xl cursor-pointer whitespace-nowrap ${BUTTON_VARIANTS.primary}`}
            >
              <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span className="sm:hidden">New Voucher</span>
              <span className="hidden sm:inline">Create Single Purchase Voucher</span>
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
