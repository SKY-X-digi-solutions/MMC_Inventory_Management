"use client";

import React from "react";
import { ArrowLeft, Plus } from "lucide-react";
import { BUTTON_VARIANTS } from "@/shared/ui/buttonStyles";
import { CircleSegmentLoader } from "@/shared/ui/CircleSegmentLoader";
import { DASHBOARD_PAGE_ICONS, PageHeading } from "@/shared/ui/PageHeading";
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

  return (
    <div className="relative space-y-4" aria-busy={isLoading}>
      <div
        className={
          isLoading
            ? "purchase-voucher-loading-content space-y-4 pointer-events-none select-none"
            : "space-y-4"
        }
      >
      <div className="dashboard-page-header flex flex-row items-center justify-between gap-2 sm:gap-3 max-[639px]:!items-center md:flex-col md:items-stretch lg:flex-row lg:items-center bg-white px-3.5 py-2.5 sm:px-5 sm:py-3.5 rounded-xl border border-slate-200 shadow-xs">
        <PageHeading
          icon={DASHBOARD_PAGE_ICONS["purchase-voucher"]}
          className="flex-1 md:w-full lg:w-auto"
        >
          <span className="sm:hidden">Purchase Vouchers</span>
          <span className="hidden sm:inline">Purchase Vouchers Dashboard</span>
        </PageHeading>

        <div className="flex items-center justify-end gap-2 shrink-0 md:w-full lg:w-auto">
          {isCreating ? (
            <button
              type="button"
              onClick={() => setIsCreating(false)}
              className={`flex items-center justify-center gap-1.5 sm:gap-2 px-3 py-1.5 sm:px-4 sm:py-2 text-xs sm:text-sm font-medium rounded-xl cursor-pointer whitespace-nowrap ${BUTTON_VARIANTS.primary}`}
            >
              <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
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

      {selectedVoucher ? (
        <OfficialVoucherPrint
          voucher={selectedVoucher}
          onBack={() => setSelectedVoucher(null)}
        />
      ) : isCreating ? (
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

      {isLoading && (
        <div
          aria-hidden="true"
          className="absolute inset-0 z-[100] bg-white/35"
        >
          <CircleSegmentLoader fillContainer label="Loading..." />
        </div>
      )}
    </div>
  );
};
